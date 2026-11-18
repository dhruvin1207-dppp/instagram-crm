import mongoose from 'mongoose';
import { Contact, IContact } from '../../models/Contact.js';
import { Conversation } from '../../models/Conversation.js';
import { Message } from '../../models/Message.js';
import { NotFoundError } from '../../utils/errors.js';
import { socketService } from '../../config/socket.js';

export class ContactService {
  async getContacts(options: {
    workspaceId: string;
    instagramAccountId?: string;
    tag?: string;
    search?: string;
    status?: string;
    assignedTo?: string;
    followUpStatus?: string;
    page?: number;
    limit?: number;
  }) {
    const {
      workspaceId,
      instagramAccountId,
      tag,
      search,
      status,
      assignedTo,
      followUpStatus,
      page = 1,
      limit = 25,
    } = options;

    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };

    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      query.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
    }

    if (tag) {
      query.tags = tag;
    }

    if (status) {
      query.status = status;
    }

    if (assignedTo) {
      if (assignedTo === 'unassigned') {
        query.assignedTo = { $in: [null, undefined] };
      } else if (mongoose.Types.ObjectId.isValid(assignedTo)) {
        query.assignedTo = new mongoose.Types.ObjectId(assignedTo);
      }
    }

    if (followUpStatus) {
      if (followUpStatus === 'pending') {
        query.followUpStatus = 'pending';
      } else if (followUpStatus === 'completed') {
        query.followUpStatus = 'completed';
      } else if (followUpStatus === 'overdue') {
        query.$or = [
          { followUpStatus: 'overdue' },
          { followUpStatus: 'pending', followUpDate: { $lt: new Date() } },
        ];
      }
    }

    if (search && search.trim()) {
      const searchRegex = { $regex: search.trim(), $options: 'i' };
      const searchConditions = [{ username: searchRegex }, { fullName: searchRegex }];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchConditions }];
        delete query.$or;
      } else {
        query.$or = searchConditions;
      }
    }

    const skip = (page - 1) * limit;

    const [contacts, total] = await Promise.all([
      Contact.find(query)
        .populate('instagramAccountId', 'accountName username')
        .populate('assignedTo', 'name email avatarUrl')
        .populate('notes.authorId', 'name avatarUrl')
        .sort({ lastInteractionAt: -1 })
        .skip(skip)
        .limit(limit),
      Contact.countDocuments(query),
    ]);

    // Automatically resolve missing profile pictures for real Instagram handles
    for (const c of contacts) {
      if (!c.profilePictureUrl && c.username && !c.username.startsWith('user_')) {
        const cleanUser = c.username.replace(/^@+/, '').trim();
        c.profilePictureUrl = `https://unavatar.io/instagram/${cleanUser}`;
        Contact.updateOne(
          { _id: c._id, profilePictureUrl: { $in: [null, undefined, ''] } },
          { $set: { profilePictureUrl: c.profilePictureUrl } }
        ).exec().catch(() => {});
      }
    }

    return { contacts, total, page, limit };
  }

  async getContactById(workspaceId: string, contactId: string) {
    const contact = await Contact.findOne({
      _id: contactId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    })
      .populate('instagramAccountId', 'accountName username profilePictureUrl')
      .populate('notes.authorId', 'name avatarUrl');

    if (!contact) throw new NotFoundError('Contact not found');

    if (!contact.profilePictureUrl && contact.username && !contact.username.startsWith('user_')) {
      const cleanUser = contact.username.replace(/^@+/, '').trim();
      contact.profilePictureUrl = `https://unavatar.io/instagram/${cleanUser}`;
      Contact.updateOne(
        { _id: contact._id, profilePictureUrl: { $in: [null, undefined, ''] } },
        { $set: { profilePictureUrl: contact.profilePictureUrl } }
      ).exec().catch(() => {});
    }

    // Retrieve recent conversation history
    const conversation = await Conversation.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      contactId: contact._id,
    });

    let recentMessages: any[] = [];
    if (conversation) {
      recentMessages = await Message.find({ conversationId: conversation._id })
        .sort({ sentAt: -1 })
        .limit(10);
    }

    return {
      contact,
      conversation,
      recentMessages: recentMessages.reverse(),
    };
  }

  async updateContact(
    workspaceId: string,
    contactId: string,
    updates: {
      tags?: string[];
      status?: string;
      fullName?: string;
      profilePictureUrl?: string;
      assignedTo?: string | null;
      followUpDate?: Date | string | null;
      followUpNotes?: string;
      followUpStatus?: 'pending' | 'completed' | 'overdue' | null;
      followUpCompletedAt?: Date | string | null;
    }
  ) {
    const contact = await Contact.findOne({
      _id: contactId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!contact) throw new NotFoundError('Contact not found');

    if (updates.tags) contact.tags = updates.tags;
    if (updates.status) (contact as any).status = updates.status;
    if (updates.fullName !== undefined) contact.fullName = updates.fullName;
    if (updates.profilePictureUrl !== undefined) contact.profilePictureUrl = updates.profilePictureUrl;

    const convSyncUpdates: any = {};

    if (updates.assignedTo !== undefined) {
      contact.assignedTo = updates.assignedTo
        ? new mongoose.Types.ObjectId(updates.assignedTo)
        : undefined;
      convSyncUpdates.assignedTo = contact.assignedTo;
    }

    if (updates.followUpDate !== undefined) {
      contact.followUpDate = updates.followUpDate ? new Date(updates.followUpDate) : undefined;
      convSyncUpdates.followUpDate = contact.followUpDate;
    }

    if (updates.followUpNotes !== undefined) {
      contact.followUpNotes = updates.followUpNotes?.trim();
      convSyncUpdates.followUpNotes = contact.followUpNotes;
    }

    if (updates.followUpStatus !== undefined) {
      contact.followUpStatus = updates.followUpStatus || undefined;
      convSyncUpdates.followUpStatus = contact.followUpStatus;
    }

    if (updates.followUpCompletedAt !== undefined) {
      contact.followUpCompletedAt = updates.followUpCompletedAt ? new Date(updates.followUpCompletedAt) : undefined;
      convSyncUpdates.followUpCompletedAt = contact.followUpCompletedAt;
    }

    await contact.save();

    // If assignment or follow-up changed, sync to Conversation
    if (Object.keys(convSyncUpdates).length > 0) {
      await Conversation.updateMany(
        { workspaceId: new mongoose.Types.ObjectId(workspaceId), contactId: contact._id },
        { $set: convSyncUpdates }
      );
    }

    const populatedContact = await Contact.findById(contact._id)
      .populate('instagramAccountId', 'accountName username')
      .populate('assignedTo', 'name email avatarUrl')
      .populate('notes.authorId', 'name avatarUrl');

    socketService.emitToWorkspace(workspaceId, 'contact:updated', populatedContact || contact);
    return populatedContact || contact;
  }

  async addTagsToContact(workspaceId: string, contactId: string, tags: string[]): Promise<IContact> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const validTags = tags.map((t) => t.trim()).filter(Boolean);
    if (validTags.length === 0) {
      const c = await Contact.findOne({ _id: contactId, workspaceId: wsId });
      if (!c) throw new NotFoundError('Contact not found');
      return c;
    }

    const contact = await Contact.findOneAndUpdate(
      { _id: contactId, workspaceId: wsId },
      { $addToSet: { tags: { $each: validTags } } },
      { new: true }
    );
    if (!contact) throw new NotFoundError('Contact not found');
    socketService.emitToWorkspace(workspaceId, 'contact:updated', contact);
    return contact;
  }

  async removeTagsFromContact(workspaceId: string, contactId: string, tags: string[]): Promise<IContact> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const validTags = tags.map((t) => t.trim()).filter(Boolean);
    if (validTags.length === 0) {
      const c = await Contact.findOne({ _id: contactId, workspaceId: wsId });
      if (!c) throw new NotFoundError('Contact not found');
      return c;
    }

    const contact = await Contact.findOneAndUpdate(
      { _id: contactId, workspaceId: wsId },
      { $pull: { tags: { $in: validTags } } },
      { new: true }
    );
    if (!contact) throw new NotFoundError('Contact not found');
    socketService.emitToWorkspace(workspaceId, 'contact:updated', contact);
    return contact;
  }

  async updateContactFields(
    workspaceId: string,
    contactId: string,
    fields: Record<string, any>
  ): Promise<IContact> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const contact = await Contact.findOne({ _id: contactId, workspaceId: wsId });
    if (!contact) throw new NotFoundError('Contact not found');

    contact.customFields = contact.customFields || {};
    for (const [key, val] of Object.entries(fields)) {
      if (val === null || val === undefined) {
        delete contact.customFields[key];
      } else {
        contact.customFields[key] = val;
      }

      // Sync common contact properties if field name matches
      const lower = key.toLowerCase();
      if (lower === 'phone' || lower === 'phone number') {
        contact.phone = val != null ? String(val) : undefined;
      } else if (lower === 'email') {
        contact.email = val != null ? String(val) : undefined;
      } else if (lower === 'first name' || lower === 'firstname') {
        contact.firstName = val != null ? String(val) : undefined;
      } else if (lower === 'last name' || lower === 'lastname') {
        contact.lastName = val != null ? String(val) : undefined;
      } else if (lower === 'full name' || lower === 'fullname' || lower === 'customer name') {
        contact.fullName = val != null ? String(val) : undefined;
      }
    }

    contact.markModified('customFields');
    await contact.save();
    return contact;
  }

  async deleteContact(workspaceId: string, contactId: string) {
    const contact = await Contact.findOne({
      _id: contactId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!contact) throw new NotFoundError('Contact not found');

    // Also clean up associated conversation and messages for compliance
    const conversation = await Conversation.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      contactId: contact._id,
    });

    if (conversation) {
      await Message.deleteMany({ conversationId: conversation._id });
      await conversation.deleteOne();
    }

    await contact.deleteOne();
    return { success: true };
  }

  async exportContactsCsv(workspaceId: string, instagramAccountId?: string): Promise<string> {
    const query: any = { workspaceId: new mongoose.Types.ObjectId(workspaceId) };
    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      query.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
    }

    const contacts = await Contact.find(query)
      .populate('instagramAccountId', 'username')
      .sort({ lastInteractionAt: -1 })
      .limit(5000);

    const headers = [
      'Username',
      'Full Name',
      'IGSID',
      'Connected Account',
      'Tags',
      'Interactions Count',
      'Last Interaction Date',
      'Status',
    ];

    const rows = contacts.map((c) => {
      const igAcc = (c.instagramAccountId as any)?.username || 'N/A';
      const tagsStr = `"${(c.tags || []).join(', ')}"`;
      const dateStr = c.lastInteractionAt ? new Date(c.lastInteractionAt).toISOString() : '';
      return [
        `"${c.username}"`,
        `"${c.fullName || ''}"`,
        `"${c.instagramScopedId}"`,
        `"${igAcc}"`,
        tagsStr,
        c.conversationCount || 0,
        `"${dateStr}"`,
        `"${c.status || 'active'}"`,
      ].join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  }

  async getMessagingWindowStats(workspaceId: string) {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [recentCount, outsideCount] = await Promise.all([
      Contact.countDocuments({
        workspaceId: wsId,
        lastInteractionAt: { $gte: twentyFourHoursAgo },
      }),
      Contact.countDocuments({
        workspaceId: wsId,
        $or: [
          { lastInteractionAt: { $lt: twentyFourHoursAgo } },
          { lastInteractionAt: { $exists: false } },
        ],
      }),
    ]);
    return {
      recentCount,
      outsideCount,
    };
  }
}

export const contactService = new ContactService();

