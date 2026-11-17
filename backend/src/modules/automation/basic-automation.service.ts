import mongoose from 'mongoose';
import {
  BasicAutomation,
  IBasicAutomation,
  BasicAutomationType,
  IConversationStarterQuestion,
} from '../../models/BasicAutomation.js';
import { Automation, IAutomation } from '../../models/Automation.js';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { Message } from '../../models/Message.js';
import { Conversation } from '../../models/Conversation.js';
import { Contact, IContact } from '../../models/Contact.js';
import { instagramAccountService } from '../instagram-accounts/instagram-account.service.js';
import { MetaApiService } from '../../services/meta-api.service.js';
import { automationService } from './automation.service.js';
import { socketService } from '../../config/socket.js';
import { redisService } from '../../services/redis.service.js';
import { logger } from '../../utils/logger.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

export const DEFAULT_TEMPLATES: Array<{
  type: BasicAutomationType;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'draft' | 'unavailable';
  enabled: boolean;
  configuration: any;
}> = [
  {
    type: 'default_reply',
    name: 'Default Reply',
    description: 'Send instant replies to incoming Direct Messages',
    status: 'paused',
    enabled: false,
    configuration: {
      replyMode: 'message',
      messageText: 'Hi {{first_name}}! Thanks for contacting us. How can we help you?',
      attachments: [],
      quickReplies: [],
    },
  },
  {
    type: 'new_followers',
    name: 'Say hi to new followers',
    description: 'A one-time welcome DM sent through Meta’s official API to new Instagram followers the moment they hit follow (BETA)',
    status: 'unavailable',
    enabled: false,
    configuration: {
      welcomeMessageText: 'Hey {{first_name}}! Thanks for following our page! Let us know if you have any questions.',
      isMetaApiSupported: false,
      metaApiNotice:
        'Unavailable for now. Meta Instagram API does not support follower-triggered DMs outside the 24-hour messaging window. Learn more',
    },
  },
  {
    type: 'conversation_starters',
    name: 'Conversation Starters',
    description:
      'Help customers start conversations with your Instagram business account using predefined FAQ buttons.',
    status: 'draft',
    enabled: false,
    configuration: {
      questions: [
        {
          id: 'cs_1',
          question: 'What are your prices?',
          replyMode: 'message',
          replyText: 'Please check all our current prices and packages on our website: https://example.com/pricing',
          clicks: 0,
        },
        {
          id: 'cs_2',
          question: 'What are your working hours?',
          replyMode: 'message',
          replyText: 'We are open Monday to Friday, 9:00 AM – 6:00 PM EST. We look forward to serving you!',
          clicks: 0,
        },
        {
          id: 'cs_3',
          question: 'Do you provide delivery?',
          replyMode: 'message',
          replyText: 'Yes, we provide nationwide delivery! Orders over $50 qualify for free express shipping.',
          clicks: 0,
        },
      ],
    },
  },
  {
    type: 'story_mention',
    name: 'Story Mention Reply',
    description:
      'Automatically respond when followers mention your Instagram account in their Story to engage and chat with customers at scale.',
    status: 'draft',
    enabled: false,
    configuration: {
      replyMode: 'message',
      thankYouText: 'Hey {{first_name}}! Thanks for mentioning us in your Story. We really appreciate your support! ❤️',
      attachments: [],
    },
  },
  {
    type: 'main_menu',
    name: 'Main Menu',
    description:
      'Assist followers in locating information quickly through a menu of options in Direct Messages anytime.',
    status: 'draft',
    enabled: false,
    configuration: {
      menuTitle: 'Main Menu',
      menuItems: [
        {
          id: 'mm_1',
          title: 'About Us',
          type: 'message',
          replyText: 'We are an Instagram-first business dedicated to providing top quality solutions and support.',
          clicks: 0,
        },
        {
          id: 'mm_2',
          title: 'Our Products',
          type: 'message',
          replyText: 'Discover our newest product catalog online at: https://example.com/products',
          clicks: 0,
        },
        {
          id: 'mm_3',
          title: 'Contact Support',
          type: 'message',
          replyText: 'A member of our team will respond to your inquiry shortly during business hours.',
          clicks: 0,
        },
      ],
    },
  },
];

export class BasicAutomationService {
  /**
   * Seeds missing default templates for a workspace/user and returns the complete list
   */
  async seedAndGetAll(workspaceId: string, userId: string, instagramAccountId?: string): Promise<IBasicAutomation[]> {
    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };
    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      query.$or = [
        { instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId) },
        { instagramAccountId: { $exists: false } },
        { instagramAccountId: null },
      ];
    }

    const existing = await BasicAutomation.find(query);
    const existingTypes = new Set(existing.map((item) => item.type));

    const toCreate: any[] = [];
    for (const tmpl of DEFAULT_TEMPLATES) {
      if (!existingTypes.has(tmpl.type)) {
        toCreate.push({
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          userId: new mongoose.Types.ObjectId(userId),
          instagramAccountId: instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)
            ? new mongoose.Types.ObjectId(instagramAccountId)
            : undefined,
          type: tmpl.type,
          name: tmpl.name,
          status: tmpl.status,
          enabled: tmpl.enabled,
          configuration: tmpl.configuration,
          stats: { runs: 0, clicks: 0 },
        });
      }
    }

    if (toCreate.length > 0) {
      try {
        await BasicAutomation.insertMany(toCreate);
      } catch (e: any) {
        logger.warn(`[BasicAutomationService] Seed insert caught (possible race condition): ${e.message}`);
      }
    }

    return BasicAutomation.find(query).sort({ createdAt: 1 });
  }

  /**
   * Gets a single Basic Automation by ID
   */
  async getById(workspaceId: string, id: string): Promise<IBasicAutomation> {
    const item = await BasicAutomation.findOne({
      _id: new mongoose.Types.ObjectId(id),
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });
    if (!item) {
      throw new NotFoundError('Basic Automation not found');
    }
    return item;
  }

  /**
   * Gets a Basic Automation by Type
   */
  async getByType(
    workspaceId: string,
    type: BasicAutomationType,
    instagramAccountId?: string
  ): Promise<IBasicAutomation | null> {
    const wId = new mongoose.Types.ObjectId(workspaceId);
    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      const specific = await BasicAutomation.findOne({
        workspaceId: wId,
        type,
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      });
      if (specific) return specific;
    }
    return BasicAutomation.findOne({
      workspaceId: wId,
      type,
    });
  }

  /**
   * Updates configuration & settings
   */
  async update(workspaceId: string, id: string, data: Partial<IBasicAutomation>): Promise<IBasicAutomation> {
    const item = await this.getById(workspaceId, id);

    if (data.configuration) {
      // Validate conversation starters question count
      if (item.type === 'conversation_starters' && data.configuration.questions) {
        if (!Array.isArray(data.configuration.questions)) {
          throw new BadRequestError('Questions must be an array');
        }
        if (data.configuration.questions.length > 4) {
          throw new BadRequestError('A maximum of 4 Conversation Starter questions are allowed');
        }
        for (const q of data.configuration.questions) {
          if (!q.question || !q.question.trim()) {
            throw new BadRequestError('All questions must have valid text');
          }
          if (q.question.length > 80) {
            throw new BadRequestError(`Question "${q.question}" exceeds the 80 character limit`);
          }
        }
      }

      item.configuration = { ...item.configuration, ...data.configuration };
      item.markModified('configuration');
    }

    if (data.name !== undefined) item.name = data.name;
    if (data.enabled !== undefined) {
      item.enabled = Boolean(data.enabled);
      if (item.type !== 'new_followers') {
        item.status = item.enabled ? 'active' : 'paused';
      }
    }
    if (data.status !== undefined) item.status = data.status;
    if (data.workflowId !== undefined) item.workflowId = data.workflowId;

    await item.save();

    // Automatically synchronize with Meta API for Main Menu and Conversation Starters
    let metaSyncResult: any = undefined;
    if (item.type === 'main_menu' || item.type === 'conversation_starters') {
      metaSyncResult = await this.syncWithMeta(workspaceId, item);
      (item as any)._doc = { ...(item as any)._doc, metaSyncResult };
      (item as any).metaSyncResult = metaSyncResult;
    }

    return item;
  }

  /**
   * Toggles enabled / paused state
   */
  async toggle(workspaceId: string, id: string, enabled: boolean): Promise<IBasicAutomation> {
    const item = await this.getById(workspaceId, id);

    if (item.type === 'new_followers' && enabled) {
      throw new BadRequestError(
        'Say Hi to New Followers is currently unavailable as the Meta Instagram API does not support follower-triggered DMs outside the 24-hour window.'
      );
    }

    item.enabled = enabled;
    item.status = enabled ? 'active' : 'paused';
    await item.save();

    logger.info(`[BasicAutomation] Toggled ${item.type} to enabled=${enabled}, status=${item.status}`);

    // Synchronize toggle with Meta API (activate or deactivate persistent menu / ice breakers)
    let metaSyncResult: any = undefined;
    if (item.type === 'main_menu' || item.type === 'conversation_starters') {
      metaSyncResult = await this.syncWithMeta(workspaceId, item);
      (item as any)._doc = { ...(item as any)._doc, metaSyncResult };
      (item as any).metaSyncResult = metaSyncResult;
    }

    return item;
  }

  /**
   * Synchronizes Main Menu (Persistent Menu) or Conversation Starters (Ice Breakers) with Meta API
   */
  async syncWithMeta(workspaceId: string, item: IBasicAutomation): Promise<{ synced: boolean; message: string }> {
    const wId = new mongoose.Types.ObjectId(workspaceId);

    // Resolve connected Instagram Account
    let account = item.instagramAccountId
      ? await InstagramAccount.findById(item.instagramAccountId)
      : null;

    if (!account) {
      account = await InstagramAccount.findOne({
        workspaceId: wId,
        isDefault: true,
      });
    }
    if (!account) {
      account = await InstagramAccount.findOne({
        workspaceId: wId,
        connectionStatus: 'connected',
      });
    }
    if (!account) {
      account = await InstagramAccount.findOne({ workspaceId: wId });
    }

    if (!account || !account.instagramAccountId) {
      return { synced: false, message: 'No connected Instagram Account found for synchronization' };
    }

    const officialAccountId = account.instagramAccountId || account.facebookPageId;
    if (!officialAccountId) {
      return { synced: false, message: 'Instagram Account is missing official account ID' };
    }

    const token = await instagramAccountService.getDecryptedToken(account._id.toString());
    const metaService = new MetaApiService(token);

    // 1. Sync Main Menu (Persistent Menu)
    if (item.type === 'main_menu') {
      if (!item.enabled || item.status === 'paused') {
        const delRes = await metaService.deletePersistentMenu(officialAccountId);
        return {
          synced: delRes.success,
          message: delRes.success
            ? 'Main Menu deactivated and removed from Instagram Direct'
            : `Notice removing menu: ${delRes.error}`,
        };
      }

      const menuItems = item.configuration?.menuItems || [];
      if (menuItems.length === 0) {
        return { synced: false, message: 'No menu items configured to sync' };
      }

      const formattedItems = menuItems.map((m: any) => ({
        id: m.id,
        title: m.title,
        type: m.type,
        payload: `MAIN_MENU_${m.id}`,
        webUrl: m.webUrl,
        url: m.webUrl,
      }));

      const res = await metaService.setPersistentMenu(officialAccountId, formattedItems);
      logger.info(
        `[BasicAutomation] Synced Persistent Menu to Meta for account ${officialAccountId}: res=${JSON.stringify(res)}`
      );
      return {
        synced: res.success,
        message: res.success
          ? 'Successfully synchronized Main Menu with Instagram Direct'
          : `Saved locally; Meta Persistent Menu notice: ${res.error || 'Check account permissions'}`,
      };
    }

    // 2. Sync Conversation Starters (Ice Breakers)
    if (item.type === 'conversation_starters') {
      if (!item.enabled || item.status === 'paused') {
        const delRes = await metaService.deleteIceBreakers(officialAccountId);
        return {
          synced: delRes.success,
          message: delRes.success
            ? 'Conversation Starters deactivated and removed from Instagram Profile'
            : `Notice removing ice breakers: ${delRes.error}`,
        };
      }

      const questions = item.configuration?.questions || [];
      if (questions.length === 0) {
        return { synced: false, message: 'No questions configured to sync' };
      }

      const iceBreakers = questions.map((q: any) => ({
        question: q.question,
        payload: `ICE_BREAKER_${q.id}`,
      }));

      const res = await metaService.setIceBreakers(officialAccountId, iceBreakers);
      logger.info(
        `[BasicAutomation] Synced Ice Breakers to Meta for account ${officialAccountId}: res=${JSON.stringify(res)}`
      );
      return {
        synced: res.success,
        message: res.success
          ? 'Successfully synchronized Conversation Starters with Instagram'
          : `Saved locally; Meta Profile notice: ${res.error || 'Check account permissions'}`,
      };
    }

    return { synced: true, message: 'Saved successfully' };
  }

  /**
   * Publishes the basic automation and synchronizes with Meta API when applicable
   */
  async publish(workspaceId: string, id: string, updatedConfig?: any): Promise<{ item: IBasicAutomation; metaSyncResult?: any }> {
    const item = await this.getById(workspaceId, id);

    if (item.type === 'new_followers') {
      throw new BadRequestError(
        'Say Hi to New Followers cannot be published as Meta Instagram API does not support follower-triggered DMs.'
      );
    }

    if (updatedConfig) {
      item.configuration = { ...item.configuration, ...updatedConfig };
      item.markModified('configuration');
    }

    item.enabled = true;
    item.status = 'active';
    item.publishedAt = new Date();
    await item.save();

    const metaSyncResult = await this.syncWithMeta(workspaceId, item);
    (item as any)._doc = { ...(item as any)._doc, metaSyncResult };
    (item as any).metaSyncResult = metaSyncResult;

    logger.info(`[BasicAutomation] Published ${item.type} (${item._id})`);
    return { item, metaSyncResult };
  }

  /**
   * Tracks click count on a conversation starter question or main menu item
   */
  async trackQuestionClick(workspaceId: string, questionIdOrPayload: string): Promise<boolean> {
    try {
      const cleanId = questionIdOrPayload.replace(/^ICE_BREAKER_|^MAIN_MENU_/, '');
      const cs = await BasicAutomation.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        type: 'conversation_starters',
      });

      if (cs && cs.configuration?.questions) {
        let matched = false;
        for (const q of cs.configuration.questions) {
          if (q.id === cleanId || q.question.toLowerCase().trim() === questionIdOrPayload.toLowerCase().trim()) {
            q.clicks = (q.clicks || 0) + 1;
            matched = true;
            break;
          }
        }
        if (matched) {
          cs.stats.clicks = (cs.stats.clicks || 0) + 1;
          cs.markModified('configuration');
          await cs.save();
          return true;
        }
      }

      // Check main_menu items as well
      const mm = await BasicAutomation.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        type: 'main_menu',
      });
      if (mm && mm.configuration?.menuItems) {
        let matched = false;
        for (const item of mm.configuration.menuItems) {
          if (item.id === cleanId || item.title.toLowerCase().trim() === questionIdOrPayload.toLowerCase().trim()) {
            item.clicks = (item.clicks || 0) + 1;
            matched = true;
            break;
          }
        }
        if (matched) {
          mm.stats.clicks = (mm.stats.clicks || 0) + 1;
          mm.markModified('configuration');
          await mm.save();
          return true;
        }
      }
      return false;
    } catch (err: any) {
      logger.warn(`[BasicAutomation] trackQuestionClick error: ${err.message}`);
      return false;
    }
  }

  /**
   * Returns list of automations formatted for the "Pick Automation" modal
   */
  async getPickList(
    workspaceId: string,
    filters: { search?: string; triggerFilter?: string; statusFilter?: string }
  ) {
    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      isTrash: { $ne: true },
    };

    if (filters.statusFilter && filters.statusFilter !== 'all') {
      query.status = filters.statusFilter;
    }

    if (filters.search && filters.search.trim()) {
      query.name = { $regex: filters.search.trim(), $options: 'i' };
    }

    const automations = await Automation.find(query).sort({ updatedAt: -1 }).lean();

    return automations
      .filter((auto) => {
        if (!filters.triggerFilter || filters.triggerFilter === 'all') return true;
        const trigger = (auto.triggerType || '').toLowerCase();
        if (filters.triggerFilter === 'instagram_comment') {
          return trigger.includes('comment');
        }
        if (filters.triggerFilter === 'instagram_dm') {
          return trigger.includes('message') || trigger.includes('dm');
        }
        if (filters.triggerFilter === 'story_mention') {
          return trigger.includes('story');
        }
        return true;
      })
      .map((auto) => {
        // Find first text preview from nodes
        let firstMessagePreview = '';
        if (auto.nodes && Array.isArray(auto.nodes)) {
          const msgNode = auto.nodes.find(
            (n: any) =>
              n.type === 'messageNode' ||
              n.type === 'instagramMessageNode' ||
              n.type === 'textNode' ||
              n.data?.text ||
              n.data?.message
          );
          if (msgNode) {
            firstMessagePreview = msgNode.data?.text || msgNode.data?.message || msgNode.data?.caption || '';
          }
        }

        const isPublished = auto.status === 'active';
        return {
          id: auto._id.toString(),
          name: auto.name,
          status: auto.status,
          triggerType: auto.triggerType,
          runs: auto.stats?.runs || auto.executionCount || 0,
          ctr: auto.stats?.ctr || 0,
          updatedAt: auto.updatedAt,
          nodesCount: auto.nodes?.length || 0,
          firstMessagePreview,
          isCompatible: isPublished,
          compatibilityNote: isPublished
            ? 'Compatible and published'
            : 'Must be active / published to be selected',
        };
      });
  }

  /**
   * Helper: replaces contact variables like {{first_name}}, {{username}}
   */
  replaceContactVariables(text: string, contact?: Partial<IContact>): string {
    if (!text) return '';
    let result = text;
    const firstName = contact?.firstName || (contact?.fullName ? contact.fullName.split(' ')[0] : 'there');
    const lastName = contact?.lastName || '';
    const fullName = contact?.fullName || firstName;
    const username = contact?.username ? `@${contact.username.replace(/^@+/, '')}` : 'friend';

    result = result.replace(/\{\{\s*first_name\s*\}\}/gi, firstName);
    result = result.replace(/\{\{\s*last_name\s*\}\}/gi, lastName);
    result = result.replace(/\{\{\s*full_name\s*\}\}/gi, fullName);
    result = result.replace(/\{\{\s*username\s*\}\}/gi, username);
    return result;
  }

  /**
   * Executes a Basic Automation for an incoming DM / Story Mention / Click event
   */
  async executeBasicAutomation(params: {
    basicAuto: IBasicAutomation;
    workspaceId: string;
    instagramAccountId: string;
    contact: IContact;
    conversation: any;
    sourceEventId?: string;
    overrideReplyText?: string;
    overrideAutomationId?: mongoose.Types.ObjectId;
  }): Promise<boolean> {
    const {
      basicAuto,
      workspaceId,
      instagramAccountId,
      contact,
      conversation,
      sourceEventId,
      overrideReplyText,
      overrideAutomationId,
    } = params;

    logger.info(`[BasicAutomation] Executing ${basicAuto.type} (${basicAuto._id}) for contact ${contact.username}`);

    try {
      // 1. If connected to an Automation workflow
      const targetAutomationId = overrideAutomationId || basicAuto.configuration.automationId;
      const replyMode = basicAuto.configuration.replyMode;

      if ((replyMode === 'automation' || overrideAutomationId) && targetAutomationId) {
        const linkedAutomation = await Automation.findOne({
          _id: new mongoose.Types.ObjectId(targetAutomationId),
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
        });

        if (linkedAutomation) {
          logger.info(`[BasicAutomation] Triggering connected automation "${linkedAutomation.name}"`);
          await automationService.executeAutomation(
            linkedAutomation,
            instagramAccountId,
            {
              contactId: contact._id.toString(),
              contactUsername: contact.username,
              contactIgsid: contact.instagramScopedId,
              conversationId: conversation._id.toString(),
              text: conversation.lastMessagePreview,
            },
            sourceEventId
          );

          basicAuto.stats.runs = (basicAuto.stats.runs || 0) + 1;
          basicAuto.stats.lastExecutedAt = new Date();
          await basicAuto.save();
          return true;
        }
      }

      // 2. Direct Message Reply Mode
      let rawText = overrideReplyText;
      if (!rawText) {
        if (basicAuto.type === 'default_reply') {
          rawText = basicAuto.configuration.messageText;
        } else if (basicAuto.type === 'story_mention') {
          rawText = basicAuto.configuration.thankYouText;
        } else if (basicAuto.type === 'conversation_starters') {
          rawText = basicAuto.configuration.questions?.[0]?.replyText;
        } else if (basicAuto.type === 'main_menu') {
          rawText = basicAuto.configuration.menuItems?.[0]?.replyText;
        }
      }

      const replyText = this.replaceContactVariables(
        rawText || 'Thanks for reaching out! We will be in touch shortly.',
        contact
      );

      // Send message via Meta API if account exists
      let sentMid: string | undefined;
      let sendError: string | undefined;
      try {
        const account = await InstagramAccount.findById(instagramAccountId);
        if (!account) {
          throw new Error(`Connected Instagram account ${instagramAccountId} not found`);
        }

        const officialAccountId = account.instagramAccountId || account.facebookPageId;
        if (!officialAccountId) {
          throw new Error(`Connected Instagram account ${account.username} is missing Meta instagramAccountId`);
        }

        const token = await instagramAccountService.getDecryptedToken(instagramAccountId);
        const metaService = new MetaApiService(token);
        const recipientIgsid = contact.instagramScopedId;

        const dmRes = await metaService.sendDirectMessage(
          officialAccountId,
          recipientIgsid,
          replyText
        );
        sentMid = dmRes?.message_id;
        logger.info(
          `[BasicAutomation] Successfully sent Meta DM to ${contact.username} (${recipientIgsid}) via account ${officialAccountId}, message_id=${sentMid}`
        );
      } catch (dmErr: any) {
        sendError = dmErr.message;
        logger.error(`[BasicAutomation] Direct Meta DM failed: ${dmErr.message}`, { error: dmErr });
      }

      // Record message in database
      const newMsg = await Message.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        conversationId: conversation._id,
        contactId: contact._id,
        senderType: 'user',
        instagramMessageId: sentMid || `basic_${Date.now()}`,
        messageType: 'text',
        text: replyText,
        deliveryStatus: sentMid ? 'delivered' : 'failed',
        failureReason: sendError,
        isEcho: false,
        sentAt: new Date(),
      });

      // Update conversation
      conversation.lastMessagePreview = replyText;
      conversation.lastMessageAt = new Date();
      conversation.lastMessageSender = 'user';
      await conversation.save();

      // Flush Redis inbox cache so it's fresh
      redisService.flushInboxCache(workspaceId, conversation._id.toString()).catch(() => {});

      // Emit sockets
      socketService.emitToWorkspace(workspaceId, 'message:new', newMsg);
      socketService.emitToConversation(conversation._id.toString(), 'message:new', newMsg);
      socketService.emitToWorkspace(workspaceId, 'conversation:updated', {
        workspaceId,
        conversationId: conversation._id.toString(),
        conversation,
      });

      // Update stats
      basicAuto.stats.runs = (basicAuto.stats.runs || 0) + 1;
      basicAuto.stats.lastExecutedAt = new Date();
      await basicAuto.save();

      return Boolean(sentMid);
    } catch (err: any) {
      logger.error(`[BasicAutomation] Execution failed for ${basicAuto.type}: ${err.message}`);
      return false;
    }
  }
}

export const basicAutomationService = new BasicAutomationService();
