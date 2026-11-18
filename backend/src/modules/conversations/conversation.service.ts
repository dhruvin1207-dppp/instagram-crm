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
import { redisService } from '../../services/redis.service.js';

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

    // Cache-Aside with Redis (Transparent MongoDB Atlas fallback if Redis is down)
    const cacheKey = `inbox:convs:${workspaceId}:${instagramAccountId || 'all'}:${status || 'all'}:${assignedTo || 'all'}:${page}:${limit}:${search ? search.trim() : ''}`;
    const cached = await redisService.get<{ conversations: any[]; total: number; page: number; limit: number }>(cacheKey);
    if (cached) {
      logger.debug(`[Inbox Cache] Cache HIT for conversations: ${cacheKey}`);
      return cached;
    }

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
        query.assignedTo = { $in: [null, undefined] };
      } else if (status === 'follow_up' || status === 'followup') {
        query.followUpStatus = 'pending';
      } else if (status === 'resolved' || status === 'closed') {
        query.status = { $in: ['resolved', 'closed'] };
      } else {
        query.status = status;
      }
    }

    if (assignedTo) {
      if (assignedTo === 'unassigned') {
        query.assignedTo = { $in: [null, undefined] };
      } else if (mongoose.Types.ObjectId.isValid(assignedTo)) {
        query.assignedTo = new mongoose.Types.ObjectId(assignedTo);
      }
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

    const result = {
      conversations,
      total,
      page,
      limit,
    };

    // Asynchronously cache result in Redis (TTL: 180s = 3 minutes)
    redisService.set(cacheKey, result, 180).catch(() => {});

    return result;
  }

  async getConversationById(workspaceId: string, conversationId: string) {
    const cacheKey = `inbox:conv:${workspaceId}:${conversationId}`;
    const cached = await redisService.get<any>(cacheKey);
    if (cached) {
      logger.debug(`[Inbox Cache] Cache HIT for conversation ${conversationId}`);
      return cached;
    }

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

    // Asynchronously cache in Redis (TTL: 300s = 5 minutes)
    redisService.set(cacheKey, conversation, 300).catch(() => {});

    return conversation;
  }

  async updateConversation(
    workspaceId: string,
    conversationId: string,
    updates: {
      status?: ConversationStatus;
      assignedTo?: string | null;
      followUpDate?: Date | string | null;
      followUpNotes?: string;
      followUpStatus?: 'pending' | 'completed' | 'overdue' | null;
      followUpCompletedAt?: Date | string | null;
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

    const contactSyncUpdates: any = {};

    if (updates.assignedTo !== undefined) {
      conversation.assignedTo = updates.assignedTo
        ? new mongoose.Types.ObjectId(updates.assignedTo)
        : undefined;
      contactSyncUpdates.assignedTo = conversation.assignedTo;
    }

    if (updates.followUpDate !== undefined) {
      conversation.followUpDate = updates.followUpDate ? new Date(updates.followUpDate) : undefined;
      contactSyncUpdates.followUpDate = conversation.followUpDate;
    }

    if (updates.followUpNotes !== undefined) {
      conversation.followUpNotes = updates.followUpNotes?.trim();
      contactSyncUpdates.followUpNotes = conversation.followUpNotes;
    }

    if (updates.followUpStatus !== undefined) {
      conversation.followUpStatus = updates.followUpStatus || undefined;
      contactSyncUpdates.followUpStatus = conversation.followUpStatus;
    }

    if (updates.followUpCompletedAt !== undefined) {
      conversation.followUpCompletedAt = updates.followUpCompletedAt ? new Date(updates.followUpCompletedAt) : undefined;
      contactSyncUpdates.followUpCompletedAt = conversation.followUpCompletedAt;
    }

    await conversation.save();

    // Sync to Contact if contactId is set
    if (conversation.contactId && Object.keys(contactSyncUpdates).length > 0) {
      await Contact.updateOne(
        { _id: conversation.contactId, workspaceId: new mongoose.Types.ObjectId(workspaceId) },
        { $set: contactSyncUpdates }
      );
    }

    // Invalidate Redis cache so updated status/assignedTo immediately reflects
    redisService.flushInboxCache(workspaceId, conversationId).catch(() => {});

    // Populate conversation for rich socket event and return
    const populated = await Conversation.findById(conversation._id)
      .populate('contactId', 'username fullName profilePictureUrl isVerified tags notes lastInteractionAt assignedTo followUpDate followUpNotes followUpStatus')
      .populate('instagramAccountId', 'accountName username profilePictureUrl connectionStatus')
      .populate('assignedTo', 'name email avatarUrl');

    // Socket update
    socketService.emitToWorkspace(workspaceId, 'conversation:updated', populated || conversation);

    return populated || conversation;
  }

  async getMessages(workspaceId: string, conversationId: string, page = 1, limit = 50) {
    const cacheKey = `inbox:msgs:${workspaceId}:${conversationId}:${page}:${limit}`;
    const cached = await redisService.get<{ messages: any[]; total: number; page: number; limit: number }>(cacheKey);
    if (cached) {
      logger.debug(`[Inbox Cache] Cache HIT for messages in conversation ${conversationId}`);
      Conversation.findOneAndUpdate(
        { _id: new mongoose.Types.ObjectId(conversationId), status: 'unread' },
        { $set: { unreadCount: 0, status: 'open' } },
        { new: true }
      ).then((updated) => {
        if (updated) {
          redisService.flushInboxCache(workspaceId, conversationId).catch(() => {});
          socketService.emitToWorkspace(workspaceId, 'conversation:updated', updated);
        }
      }).catch(() => {});
      return cached;
    }

    const skip = (page - 1) * limit;

    const [messagesDesc, total] = await Promise.all([
      Message.find({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        conversationId: new mongoose.Types.ObjectId(conversationId),
      })
        .populate('senderUserId', 'name avatarUrl')
        .sort({ sentAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Message.countDocuments({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        conversationId: new mongoose.Types.ObjectId(conversationId),
      }),
    ]);

    // Reverse to chronological order (oldest to newest) for proper thread rendering
    const messages = messagesDesc.reverse();

    // Mark conversation unreadCount as 0 and status as 'open' when viewed
    const activeConv = await Conversation.findOne({
      _id: new mongoose.Types.ObjectId(conversationId),
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });
    if (activeConv && (activeConv.unreadCount > 0 || activeConv.status === 'unread')) {
      activeConv.unreadCount = 0;
      if (activeConv.status === 'unread') {
        activeConv.status = 'open';
      }
      await activeConv.save();
      redisService.flushInboxCache(workspaceId, conversationId).catch(() => {});
      socketService.emitToWorkspace(workspaceId, 'conversation:updated', activeConv);
    }

    const result = { messages, total, page, limit };

    // Asynchronously cache in Redis (TTL: 60s for message threads to ensure fast freshness)
    redisService.set(cacheKey, result, 60).catch(() => {});

    return result;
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

    // Invalidate Redis inbox cache so new message is immediately visible
    redisService.flushInboxCache(workspaceId, conversation._id.toString()).catch(() => {});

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

  async clearConversationMessages(workspaceId: string, conversationId: string) {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!conversation) throw new NotFoundError('Conversation not found');

    // 1. Delete all messages for this conversation
    const deleteResult = await Message.deleteMany({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      conversationId: conversation._id,
    });

    // 2. Reset conversation lastMessage preview and unread count
    conversation.lastMessagePreview = '';
    conversation.unreadCount = 0;
    await conversation.save();

    // 3. Invalidate Redis cache
    redisService.flushInboxCache(workspaceId, conversation._id.toString()).catch(() => {});

    // 4. Real-time broadcast
    socketService.emitToWorkspace(workspaceId, 'conversation:messages-cleared', {
      conversationId: conversation._id.toString(),
    });
    socketService.emitToConversation(conversation._id.toString(), 'conversation:messages-cleared', {
      conversationId: conversation._id.toString(),
    });
    socketService.emitToWorkspace(workspaceId, 'conversation:updated', conversation);

    return {
      success: true,
      deletedCount: deleteResult.deletedCount,
      conversation,
    };
  }

  async deleteConversation(workspaceId: string, conversationId: string) {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!conversation) throw new NotFoundError('Conversation not found');

    // 1. Delete all messages for this conversation
    await Message.deleteMany({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      conversationId: conversation._id,
    });

    // 2. Delete the conversation record
    await Conversation.deleteOne({
      _id: conversation._id,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    // 3. Invalidate Redis cache
    redisService.flushInboxCache(workspaceId, conversation._id.toString()).catch(() => {});

    // 4. Real-time broadcast
    socketService.emitToWorkspace(workspaceId, 'conversation:deleted', {
      conversationId: conversation._id.toString(),
    });

    return {
      success: true,
      message: 'Conversation and all messages deleted successfully',
      conversationId,
    };
  }
}

export const conversationService = new ConversationService();

