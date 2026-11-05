import mongoose from 'mongoose';
import { Conversation, IConversation, ConversationStatus } from '../../models/Conversation.js';
import { Message } from '../../models/Message.js';
import { Contact } from '../../models/Contact.js';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { MetaApiService } from '../../services/meta-api.service.js';
import { decrypt } from '../../utils/crypto.js';
import { socketService } from '../../config/socket.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

export interface GetConversationsOptions {
  workspaceId: string;
  instagramAccountId?: string;
  status?: string;
  assignedTo?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export class ConversationService {
  async getConversations(options: GetConversationsOptions) {
    const {
      workspaceId,
      instagramAccountId,
      status,
      assignedTo,
      search,
      page = 1,
      limit = 20,
    } = options;

    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };

    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      query.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
    }

    if (status && status !== 'all') {
      if (status === 'unread') {
        query.$or = [{ unreadCount: { $gt: 0 } }, { status: 'unread' }];
      } else if (status === 'unassigned') {
        query.assignedTo = { $exists: false };
      } else if (status === 'resolved' || status === 'closed') {
        query.status = { $in: ['resolved', 'closed'] };
      } else {
        query.status = status;
      }
    }

    if (assignedTo && mongoose.Types.ObjectId.isValid(assignedTo)) {
      query.assignedTo = new mongoose.Types.ObjectId(assignedTo);
    }

    // If search is provided, find contacts matching username or fullName
    if (search && search.trim()) {
      const matchingContacts = await Contact.find({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        $or: [
          { username: { $regex: search.trim(), $options: 'i' } },
          { fullName: { $regex: search.trim(), $options: 'i' } },
        ],
      }).select('_id');

      const contactIds = matchingContacts.map((c) => c._id);
      query.$or = [
        { contactId: { $in: contactIds } },
        { lastMessagePreview: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [conversations, total] = await Promise.all([
      Conversation.find(query)
        .populate('contactId', 'username fullName profilePictureUrl isVerified tags notes lastInteractionAt')
        .populate('instagramAccountId', 'accountName username profilePictureUrl connectionStatus')
        .populate('assignedTo', 'name email avatarUrl')
        .sort({ lastMessageAt: -1 })
        .skip(skip)
        .limit(limit),
      Conversation.countDocuments(query),
    ]);

    // Automatically resolve missing profile pictures for conversation contacts
    for (const conv of conversations) {
      const c = conv.contactId as any;
      if (c && !c.profilePictureUrl && c.username && !c.username.startsWith('user_')) {
        const cleanUser = c.username.replace(/^@+/, '').trim();
        c.profilePictureUrl = `https://unavatar.io/instagram/${cleanUser}`;
        Contact.updateOne(
          { _id: c._id, profilePictureUrl: { $in: [null, undefined, ''] } },
          { $set: { profilePictureUrl: c.profilePictureUrl } }
        ).exec().catch(() => {});
      }
    }

    return {
      conversations,
      total,
      page,
      limit,
    };
  }

  async getConversationById(workspaceId: string, conversationId: string) {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    })
      .populate('contactId')
      .populate('instagramAccountId', 'accountName username profilePictureUrl connectionStatus')
      .populate('assignedTo', 'name email avatarUrl');

    if (!conversation) throw new NotFoundError('Conversation not found');

    const c = conversation.contactId as any;
    if (c && !c.profilePictureUrl && c.username && !c.username.startsWith('user_')) {
      const cleanUser = c.username.replace(/^@+/, '').trim();
      c.profilePictureUrl = `https://unavatar.io/instagram/${cleanUser}`;
      Contact.updateOne(
        { _id: c._id, profilePictureUrl: { $in: [null, undefined, ''] } },
        { $set: { profilePictureUrl: c.profilePictureUrl } }
      ).exec().catch(() => {});
    }

    return conversation;
  }

  async updateConversation(
    workspaceId: string,
    conversationId: string,
    updates: {
      status?: ConversationStatus;
      assignedTo?: string | null;
      tags?: string[];
      isStarred?: boolean;
      unreadCount?: number;
    }
  ) {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!conversation) throw new NotFoundError('Conversation not found');

    if (updates.status) conversation.status = updates.status;
    if (updates.tags) conversation.tags = updates.tags;
    if (updates.isStarred !== undefined) conversation.isStarred = updates.isStarred;
    if (updates.unreadCount !== undefined) conversation.unreadCount = updates.unreadCount;

    if (updates.assignedTo !== undefined) {
      conversation.assignedTo = updates.assignedTo
        ? new mongoose.Types.ObjectId(updates.assignedTo)
        : undefined;
    }

    await conversation.save();

    // Socket update
    socketService.emitToWorkspace(workspaceId, 'conversation:updated', conversation);

    return conversation;
  }

  async getMessages(workspaceId: string, conversationId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;

    const [messages, total] = await Promise.all([
      Message.find({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        conversationId: new mongoose.Types.ObjectId(conversationId),
      })
        .populate('senderUserId', 'name avatarUrl')
        .sort({ sentAt: 1 })
        .skip(skip)
        .limit(limit),
      Message.countDocuments({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        conversationId: new mongoose.Types.ObjectId(conversationId),
      }),
    ]);

    // Mark conversation unreadCount as 0 when viewed
    await Conversation.findByIdAndUpdate(conversationId, { unreadCount: 0 });

    return { messages, total, page, limit };
  }

  async sendMessage(
    workspaceId: string,
    conversationId: string,
    senderUserId: string,
    text: string,
    attachments: any[] = []
  ) {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!conversation) throw new NotFoundError('Conversation not found');

    const account = await InstagramAccount.findById(conversation.instagramAccountId);
    if (!account) throw new NotFoundError('Connected Instagram account not found');

    // Decrypt access token for authorized send
    let plainToken: string;
    try {
      plainToken = decrypt(account.encryptedAccessToken);
    } catch {
      throw new BadRequestError('Failed to decrypt Instagram access token');
    }

    let metaMid: string | undefined;

    // Check if live Meta call or mock test mode
    if (plainToken.startsWith('mock_') || plainToken === 'test_access_token_mock') {
      metaMid = `mock_mid_${Date.now()}`;
    } else {
      try {
        const metaApi = new MetaApiService(plainToken);
        const metaResponse = await metaApi.sendDirectMessage(
          account.instagramAccountId,
          conversation.participantIgsid,
          text
        );
        metaMid = metaResponse.message_id;
      } catch (err: any) {
        logger.error(`Failed to send message via Meta API: ${err.message}`);
        // Record failed message so user can see it failed and retry
        await Message.create({
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          instagramAccountId: account._id,
          conversationId: conversation._id,
          contactId: conversation.contactId,
          senderType: 'user',
          senderUserId: new mongoose.Types.ObjectId(senderUserId),
          messageType: 'text',
          text,
          deliveryStatus: 'failed',
          failureReason: err.message,
          sentAt: new Date(),
        });
        throw new BadRequestError(`Meta failed to send reply: ${err.message}`);
      }
    }

    // Persist outgoing message
    const messageDoc = await Message.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      instagramAccountId: account._id,
      conversationId: conversation._id,
      contactId: conversation.contactId,
      senderType: 'user',
      senderUserId: new mongoose.Types.ObjectId(senderUserId),
      instagramMessageId: metaMid,
      messageType: attachments.length ? 'image' : 'text',
      text,
      attachments,
      deliveryStatus: 'sent',
      sentAt: new Date(),
    });

    // Update conversation metadata
    conversation.lastMessagePreview = text || '[Attachment]';
    conversation.lastMessageAt = new Date();
    conversation.lastMessageSender = 'user';
    conversation.unreadCount = 0;
    await conversation.save();

    // Populate sender info for frontend
    await messageDoc.populate('senderUserId', 'name avatarUrl');

    // Real-time broadcast
    socketService.emitToWorkspace(workspaceId, 'message:sent', {
      conversationId: conversation._id.toString(),
      message: messageDoc,
    });
    socketService.emitToConversation(conversation._id.toString(), 'message:new', messageDoc);

    return messageDoc;
  }

  async addContactNote(workspaceId: string, contactId: string, authorId: string, content: string) {
    const contact = await Contact.findOne({
      _id: contactId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!contact) throw new NotFoundError('Contact not found');

    contact.notes.push({
      content,
      authorId: new mongoose.Types.ObjectId(authorId),
      createdAt: new Date(),
    });

    await contact.save();
    return contact;
  }
}

export const conversationService = new ConversationService();

