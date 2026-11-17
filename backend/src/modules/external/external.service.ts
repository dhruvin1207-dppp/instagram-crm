import mongoose from 'mongoose';
import { Contact, IContact } from '../../models/Contact.js';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';
import { socketService } from '../../config/socket.js';
import { logger } from '../../utils/logger.js';

export interface CustomerPayload {
  userName?: string;
  username?: string;
  name?: string;
  userId?: string;
  id?: string;
  instagramScopedId?: string;
  phoneNumber?: string;
  phone?: string;
  email?: string;
  fullName?: string;
  tags?: string[];
  notes?: string;
  customFields?: Record<string, any>;
  status?: 'active' | 'archived' | 'blocked';
}

export class ExternalService {
  /**
   * POST: Create or Update Customer Details
   * Third-party apps share userName, userId, and phoneNumber
   */
  async saveCustomer(workspaceId: string, payload: CustomerPayload) {
    const rawUsername = payload.userName || payload.username || payload.name;
    const rawUserId = payload.userId || payload.id || payload.instagramScopedId;
    const rawPhone = payload.phoneNumber || payload.phone;

    const username = rawUsername ? String(rawUsername).replace(/^@+/, '').trim().toLowerCase() : '';
    const userId = rawUserId ? String(rawUserId).trim() : '';
    const phone = rawPhone ? String(rawPhone).trim() : '';
    const email = payload.email ? String(payload.email).trim().toLowerCase() : undefined;
    const fullName = payload.fullName?.trim() || (rawUsername ? String(rawUsername).trim() : undefined);

    if (!userId && !username && !phone) {
      throw new BadRequestError(
        'At least one identifier (userId, userName, or phoneNumber) is required to save customer details.'
      );
    }

    const wsObjectId = new mongoose.Types.ObjectId(workspaceId);

    // 1. Check if contact already exists in this workspace
    const searchConditions: any[] = [];
    if (userId) {
      searchConditions.push({ instagramScopedId: userId });
      if (mongoose.Types.ObjectId.isValid(userId)) {
        searchConditions.push({ _id: new mongoose.Types.ObjectId(userId) });
      }
    }
    if (username) {
      searchConditions.push({ username });
    }
    if (phone) {
      searchConditions.push({ phone });
    }

    let contact: IContact | null = null;
    if (searchConditions.length > 0) {
      contact = await Contact.findOne({
        workspaceId: wsObjectId,
        $or: searchConditions,
      });
    }

    if (contact) {
      // 2. Update existing customer
      if (username) contact.username = username;
      if (phone) contact.phone = phone;
      if (email) contact.email = email;
      if (fullName && !contact.fullName) contact.fullName = fullName;
      if (payload.status) contact.status = payload.status;
      if (payload.tags && Array.isArray(payload.tags)) {
        contact.tags = Array.from(new Set([...(contact.tags || []), ...payload.tags.map((t) => String(t).trim())]));
      }
      if (payload.customFields && typeof payload.customFields === 'object') {
        contact.customFields = { ...(contact.customFields || {}), ...payload.customFields };
      }
      if (payload.notes && typeof payload.notes === 'string') {
        contact.notes.push({
          content: payload.notes.trim(),
          authorId: wsObjectId, // Workspace system attribution
          createdAt: new Date(),
        });
      }
      contact.lastInteractionAt = new Date();
      await contact.save();

      logger.info(`[External API] Updated existing customer ${contact.username} (${contact._id})`);
    } else {
      // 3. Resolve an Instagram Account ID for the new contact
      let account = await InstagramAccount.findOne({
        workspaceId: wsObjectId,
        connectionStatus: 'connected',
      });
      if (!account) {
        account = await InstagramAccount.findOne({ workspaceId: wsObjectId });
      }

      const instagramAccountId = account?._id || new mongoose.Types.ObjectId();
      const generatedUserId = userId || `ext_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const generatedUsername = username || `user_${Date.now().toString().slice(-6)}`;

      const newContactData: any = {
        workspaceId: wsObjectId,
        instagramAccountId,
        instagramScopedId: generatedUserId,
        username: generatedUsername,
        fullName: fullName || generatedUsername,
        phone: phone || undefined,
        email: email || undefined,
        status: payload.status || 'active',
        tags: Array.isArray(payload.tags) ? payload.tags.map((t) => String(t).trim()) : ['External Customer'],
        notes: [],
        customFields: payload.customFields || {},
        lastInteractionAt: new Date(),
      };

      if (payload.notes && typeof payload.notes === 'string') {
        newContactData.notes.push({
          content: payload.notes.trim(),
          authorId: wsObjectId,
          createdAt: new Date(),
        });
      }

      contact = await Contact.create(newContactData);
      logger.info(`[External API] Created new customer ${contact.username} (${contact._id})`);
    }

    // Real-time broadcast to CRM dashboard and live inbox
    socketService.emitToWorkspace(workspaceId, 'contact:updated', contact);

    return {
      id: contact._id.toString(),
      userId: contact.instagramScopedId,
      userName: contact.username,
      fullName: contact.fullName || contact.username,
      phoneNumber: contact.phone || '',
      email: contact.email || '',
      tags: contact.tags || [],
      status: contact.status,
      conversationCount: contact.conversationCount || 0,
      lastInteractionAt: contact.lastInteractionAt,
      customFields: contact.customFields || {},
      createdAt: contact.createdAt,
      updatedAt: contact.updatedAt,
    };
  }

  /**
   * GET: Retrieve Single Customer (if userId provided) or List of Customers (if userId omitted)
   */
  async getCustomers(
    workspaceId: string,
    query: {
      userId?: string;
      username?: string;
      phone?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const wsObjectId = new mongoose.Types.ObjectId(workspaceId);
    const targetUserId = query.userId || query.username || query.phone;

    // A) If userId is specified, fetch the specific customer details
    if (targetUserId && targetUserId.trim()) {
      const trimmed = targetUserId.trim();
      const searchOr: any[] = [
        { instagramScopedId: trimmed },
        { username: trimmed.replace(/^@+/, '').toLowerCase() },
        { phone: trimmed },
      ];

      if (mongoose.Types.ObjectId.isValid(trimmed)) {
        searchOr.push({ _id: new mongoose.Types.ObjectId(trimmed) });
      }

      const contact = await Contact.findOne({
        workspaceId: wsObjectId,
        $or: searchOr,
      });

      if (!contact) {
        throw new NotFoundError(`Customer with userId '${targetUserId}' not found in this workspace.`);
      }

      return {
        isSingle: true,
        customer: {
          id: contact._id.toString(),
          userId: contact.instagramScopedId,
          userName: contact.username,
          fullName: contact.fullName || contact.username,
          phoneNumber: contact.phone || '',
          email: contact.email || '',
          tags: contact.tags || [],
          status: contact.status,
          profilePictureUrl: contact.profilePictureUrl || '',
          conversationCount: contact.conversationCount || 0,
          notesCount: contact.notes?.length || 0,
          customFields: contact.customFields || {},
          lastInteractionAt: contact.lastInteractionAt,
          createdAt: contact.createdAt,
          updatedAt: contact.updatedAt,
        },
      };
    }

    // B) If userId is omitted, fetch paginated list of customers
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 50));
    const skip = (page - 1) * limit;

    const filter: any = { workspaceId: wsObjectId };

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      filter.$or = [
        { username: { $regex: s, $options: 'i' } },
        { fullName: { $regex: s, $options: 'i' } },
        { phone: { $regex: s, $options: 'i' } },
        { email: { $regex: s, $options: 'i' } },
        { instagramScopedId: { $regex: s, $options: 'i' } },
      ];
    }

    const [contacts, total] = await Promise.all([
      Contact.find(filter)
        .sort({ lastInteractionAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Contact.countDocuments(filter),
    ]);

    const formattedCustomers = contacts.map((c: any) => ({
      id: c._id.toString(),
      userId: c.instagramScopedId,
      userName: c.username,
      fullName: c.fullName || c.username,
      phoneNumber: c.phone || '',
      email: c.email || '',
      tags: c.tags || [],
      status: c.status,
      profilePictureUrl: c.profilePictureUrl || '',
      conversationCount: c.conversationCount || 0,
      customFields: c.customFields || {},
      lastInteractionAt: c.lastInteractionAt,
      createdAt: c.createdAt,
    }));

    return {
      isSingle: false,
      customers: formattedCustomers,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}

export const externalService = new ExternalService();

