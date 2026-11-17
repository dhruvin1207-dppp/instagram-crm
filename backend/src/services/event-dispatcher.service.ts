import mongoose from 'mongoose';
import { Contact } from '../models/Contact.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { Comment } from '../models/Comment.js';
import { EngagementEvent } from '../models/EngagementEvent.js';
import { Automation } from '../models/Automation.js';
import { CustomField } from '../models/CustomField.js';
import { InstagramAdResponse } from '../models/InstagramAdResponse.js';
import { instagramAdAttributionService } from '../modules/instagram-ads/instagram-ad-attribution.service.js';
import { socketService } from '../config/socket.js';
import { logger } from '../utils/logger.js';
import { automationService } from '../modules/automation/automation.service.js';
import { basicAutomationService } from '../modules/automation/basic-automation.service.js';
import { instagramAccountService } from '../modules/instagram-accounts/instagram-account.service.js';
import { MetaApiService } from './meta-api.service.js';
import { redisService } from './redis.service.js';

export interface DispatchEventParams {
  workspaceId: string;
  instagramAccountId: string;
  officialAccountId: string;
  eventType: string;
  payload: any;
  eventDocId: string;
}

export class EventDispatcherService {
  async dispatch(params: DispatchEventParams) {
    const { workspaceId, instagramAccountId, officialAccountId, payload, eventDocId } = params;
    const entries = payload.entry || [];

    for (const entry of entries) {
      // 1. Check for Direct Messaging & Standby events (entry.messaging or entry.standby)
      const messagingList = [
        ...(Array.isArray(entry.messaging) ? entry.messaging : []),
        ...(Array.isArray(entry.standby) ? entry.standby : []),
      ];

      if (messagingList.length > 0) {
        for (const msgEvent of messagingList) {
          // Check for Meta Referral events (from ig.me/m/... link click)
          const referral =
            msgEvent.referral || msgEvent.postback?.referral || msgEvent.message?.referral;
          if (referral) {
            await this.handleReferralEvent({
              workspaceId,
              instagramAccountId,
              officialAccountId,
              msgEvent,
              referral,
              eventDocId,
            });
          }

          // Check for Meta read receipt events
          if (msgEvent.read) {
            await this.handleReadEvent({
              workspaceId,
              instagramAccountId,
              officialAccountId,
              msgEvent,
              eventDocId,
            });
            continue;
          }

          if (msgEvent.message || msgEvent.postback) {
            await this.handleMessagingEvent({
              workspaceId,
              instagramAccountId,
              officialAccountId,
              msgEvent,
              eventDocId,
            });
          }
        }
      }

      // 2. Check for Feed changes (Comments, Mentions)
      if (entry.changes && Array.isArray(entry.changes)) {
        for (const change of entry.changes) {
          await this.handleChangeEvent({
            workspaceId,
            instagramAccountId,
            officialAccountId,
            change,
            eventDocId,
          });
        }
      }
    }
  }

  private async handleMessagingEvent({
    workspaceId,
    instagramAccountId,
    officialAccountId,
    msgEvent,
    eventDocId,
  }: {
    workspaceId: string;
    instagramAccountId: string;
    officialAccountId: string;
    msgEvent: any;
    eventDocId: string;
  }) {
    const senderIgsid = msgEvent.sender?.id;
    const recipientId = msgEvent.recipient?.id;
    const messageData =
      msgEvent.message ||
      (msgEvent.postback
        ? {
            text: msgEvent.postback.title || '',
            mid: msgEvent.postback.mid,
            postback: msgEvent.postback,
          }
        : null);
    const isEcho = Boolean(messageData?.is_echo);

    if (!senderIgsid || !messageData) return;

    // Contact is either sender (incoming) or recipient (echo from official account)
    const contactIgsid = isEcho ? recipientId : senderIgsid;
    const text = messageData.text || '';
    const attachments = messageData.attachments || [];

    // Resolve real username & profile picture from Meta if available
    let realUsername: string | undefined;
    let realProfilePic: string | undefined;
    try {
      const token = await instagramAccountService.getDecryptedToken(instagramAccountId);
      const metaService = new MetaApiService(token);
      const participantProfile = await metaService.getParticipantProfile(contactIgsid, officialAccountId);
      realUsername = participantProfile.username;
      realProfilePic = participantProfile.profilePic;

      if (!realUsername) {
        const usernameMap = await metaService.getParticipantUsernames(officialAccountId);
        realUsername = usernameMap.get(contactIgsid);
      }

      if (!realProfilePic && realUsername && !realUsername.startsWith('user_')) {
        realProfilePic = `https://unavatar.io/instagram/${realUsername.replace(/^@+/, '').trim()}`;
      }
    } catch (e: any) {
      logger.debug(`Could not resolve real user info for ${contactIgsid}: ${e.message}`);
      if (realUsername && !realUsername.startsWith('user_')) {
        realProfilePic = `https://unavatar.io/instagram/${realUsername.replace(/^@+/, '').trim()}`;
      }
    }

    // Find or create Contact
    let contact = await Contact.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      $or: [
        {
          instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
          instagramScopedId: contactIgsid,
        },
        {
          instagramScopedId: contactIgsid,
        },
      ],
    });

    const fallbackPic = realUsername && !realUsername.startsWith('user_')
      ? `https://unavatar.io/instagram/${realUsername.replace(/^@+/, '').trim()}`
      : undefined;

    if (!contact) {
      try {
        contact = await Contact.create({
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
          instagramScopedId: contactIgsid,
          username: realUsername || `user_${contactIgsid.slice(-6)}`,
          fullName: realUsername || undefined,
          profilePictureUrl: realProfilePic || fallbackPic,
          lastInteractionAt: new Date(),
          conversationCount: 1,
          tags: ['New Contact'],
        });
      } catch (err: any) {
        if (err.code === 11000) {
          contact = await Contact.findOne({
            workspaceId: new mongoose.Types.ObjectId(workspaceId),
            $or: [
              {
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                instagramScopedId: contactIgsid,
              },
              {
                instagramScopedId: contactIgsid,
              },
            ],
          });
          if (!contact) throw err;
        } else {
          throw err;
        }
      }
    } else {
      if (contact.instagramAccountId?.toString() !== instagramAccountId) {
        contact.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
      }
      if (realUsername && (contact.username.startsWith('user_') || !contact.fullName)) {
        contact.username = realUsername;
        contact.fullName = realUsername;
      }
      if (!contact.profilePictureUrl) {
        const cUser = (contact.username || '').replace(/^@+/, '').trim();
        contact.profilePictureUrl =
          realProfilePic ||
          fallbackPic ||
          (cUser && !cUser.startsWith('user_') ? `https://unavatar.io/instagram/${cUser}` : undefined);
      }
      contact.lastInteractionAt = new Date();
      contact.conversationCount = (contact.conversationCount || 0) + 1;
      await contact.save();
    }

    // Find or create Conversation
    let conversation = await Conversation.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      participantIgsid: contactIgsid,
    });

    // --- DEDUPLICATION SHIELD ---
    // Check 1: Exact MID deduplication
    if (messageData.mid) {
      const existingByMid = await Message.findOne({ instagramMessageId: messageData.mid });
      if (existingByMid) {
        logger.info(`Duplicate webhook ignored: message with mid ${messageData.mid} already exists`);
        return;
      }
    }

    // Check 2: Recent identical message deduplication
    // (Prevents Meta's dual legacy/new webhooks from duplicating, and prevents echoes of CRM-sent messages)
    if (conversation && text) {
      const recentDup = await Message.findOne({
        conversationId: conversation._id,
        senderType: isEcho ? 'user' : 'contact',
        text: text,
        createdAt: { $gte: new Date(Date.now() - 30000) },
      });

      if (recentDup) {
        logger.info(`Duplicate webhook delivery ignored: identical "${text}" received within 30s`);
        if (isEcho && recentDup.deliveryStatus !== 'delivered') {
          recentDup.deliveryStatus = 'delivered';
          await recentDup.save();
        }
        return;
      }
    }

    const replyWindowExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24-hr standard messaging window

    // Format attachments safely (handling templates, images, files)
    const formattedAttachments = attachments.map((att: any) => {
      const attType = String(att.type || 'file').toLowerCase();
      const rawUrl = att.payload?.url || att.url || '';
      let title = att.title || att.payload?.title;
      if (!title && attType === 'template') {
        title = att.payload?.generic?.elements?.[0]?.title || 'Interactive Template';
      }
      return {
        type: attType,
        url: rawUrl,
        title,
        payload: att.payload || undefined,
      };
    });

    const primaryType = formattedAttachments.length ? formattedAttachments[0].type : 'text';
    const fallbackText = formattedAttachments.length && formattedAttachments[0].type === 'template'
      ? (formattedAttachments[0].title || '[Template Message]')
      : (formattedAttachments.length ? '[Attachment]' : '');
    const resolvedText = (text && text.trim()) ? text : fallbackText;

    if (!conversation) {
      conversation = await Conversation.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        contactId: contact._id,
        participantIgsid: contactIgsid,
        status: isEcho ? 'open' : 'unread',
        lastMessagePreview: resolvedText || 'New message',
        lastMessageAt: new Date(),
        lastMessageSender: isEcho ? 'user' : 'contact',
        unreadCount: isEcho ? 0 : 1,
        replyWindowExpiresAt,
      });
    } else {
      conversation.contactId = contact._id;
      conversation.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
      conversation.lastMessagePreview = resolvedText || 'New message';
      conversation.lastMessageAt = new Date();
      conversation.lastMessageSender = isEcho ? 'user' : 'contact';
      if (!isEcho) {
        conversation.unreadCount += 1;
        if (conversation.status === 'resolved') {
          conversation.status = 'unread';
        }
      }
      conversation.replyWindowExpiresAt = replyWindowExpiresAt;
      await conversation.save();
    }

    // Create Message record
    const messageDoc = await Message.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      conversationId: conversation._id,
      contactId: contact._id,
      senderType: isEcho ? 'user' : 'contact',
      instagramMessageId: messageData.mid,
      messageType: primaryType,
      text: resolvedText,
      attachments: formattedAttachments,
      deliveryStatus: 'delivered',
      isEcho,
      sentAt: new Date(msgEvent.timestamp || Date.now()),
    });

    // Invalidate Redis inbox cache so new message appears in real-time
    redisService.flushInboxCache(workspaceId, conversation._id.toString()).catch(() => {});

    // Auto-mark prior user messages as 'read' when contact replies
    if (!isEcho) {
      try {
        const priorUserMsgsQuery = {
          conversationId: conversation._id,
          senderType: 'user',
          deliveryStatus: { $ne: 'read' },
          sentAt: { $lte: new Date(msgEvent.timestamp || Date.now()) },
        };
        const updatedPrior = await Message.updateMany(priorUserMsgsQuery, {
          $set: { deliveryStatus: 'read' },
        });
        if (updatedPrior.modifiedCount > 0) {
          logger.info(`[EventDispatcher] Auto-marked ${updatedPrior.modifiedCount} prior user message(s) as 'read' on contact reply`);
          socketService.emitToConversation(conversation._id.toString(), 'message:read', {
            conversationId: conversation._id.toString(),
            readAt: new Date(),
          });
          socketService.emitToWorkspace(workspaceId, 'message:read', {
            conversationId: conversation._id.toString(),
            readAt: new Date(),
          });
        }
      } catch (err: any) {
        logger.debug(`[EventDispatcher] Failed to auto-mark prior messages read: ${err.message}`);
      }
    }

    // Real-time notification via Socket.IO
    socketService.emitToWorkspace(workspaceId, 'message:received', {
      workspaceId,
      conversationId: conversation._id.toString(),
      message: messageDoc,
      contact,
    });

    socketService.emitToWorkspace(workspaceId, 'conversation:updated', {
      workspaceId,
      conversationId: conversation._id.toString(),
      conversation,
    });

    socketService.emitToConversation(conversation._id.toString(), 'message:new', messageDoc);

    // Automation dispatcher trigger (only for incoming messages)
    if (!isEcho) {
      // Check for Instagram Ad DM or Story interaction referral
      const referral =
        msgEvent.referral || msgEvent.message?.referral || msgEvent.postback?.referral;
      const isStoryInteraction = Boolean(
        msgEvent.message?.story_share || msgEvent.message?.reply_to?.story
      );

      if (referral || isStoryInteraction) {
        try {
          const adAttribution = isStoryInteraction
            ? await instagramAdAttributionService.resolveStoryAttribution(
                workspaceId,
                instagramAccountId,
                {
                  storyId:
                    msgEvent.message?.story_share?.id ||
                    msgEvent.message?.reply_to?.story?.id,
                  referral,
                }
              )
            : await instagramAdAttributionService.resolveDMAttribution(
                workspaceId,
                instagramAccountId,
                referral
              );

          const interactionType = isStoryInteraction ? 'ad_story_interaction' : 'ad_dm';

          const adResponse = await InstagramAdResponse.findOneAndUpdate(
            {
              workspaceId: new mongoose.Types.ObjectId(workspaceId),
              customerInstagramId: contactIgsid,
              interactionType,
            },
            {
              $set: {
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                contactId: contact._id,
                conversationId: conversation._id,
                channel: 'instagram',
                interactionType,
                source: adAttribution.source,
                attributionStatus: adAttribution.attributionStatus,
                customerInstagramId: contactIgsid,
                username: contact.username,
                customerName: contact.fullName,
                profilePictureUrl: contact.profilePictureUrl,
                messageId: messageData.mid,
                storyId:
                  msgEvent.message?.story_share?.id ||
                  msgEvent.message?.reply_to?.story?.id,
                adId: adAttribution.adId,
                adName: adAttribution.adName,
                campaignId: adAttribution.campaignId,
                campaignName: adAttribution.campaignName,
                adSetId: adAttribution.adSetId,
                adSetName: adAttribution.adSetName,
                creativeId: adAttribution.creativeId,
                creativeThumbnailUrl: adAttribution.creativeThumbnailUrl,
                adDestination: adAttribution.adDestination,
                lastInteractionAt: new Date(),
              },
              $setOnInsert: {
                firstMessage: text,
                leadStatus: 'new',
                isRead: false,
              },
            },
            { upsert: true, new: true }
          );

          socketService.emitToWorkspace(workspaceId, 'new_instagram_ad_response', adResponse);
          logger.info(
            `[EventDispatcher] Saved ${interactionType} for ${contact.username} (adId: ${adAttribution.adId || 'unknown'}, status: ${adAttribution.attributionStatus})`
          );
        } catch (adErr: any) {
          logger.warn(`Could not process ad referral for messaging event: ${adErr.message}`);
        }
      }

      // 1. Check if an active Data Collection is waiting for this contact's input
      const quickReplyPayload = messageData.quick_reply?.payload || msgEvent.postback?.payload;
      const wasDataCollectionReply = await automationService.handleIncomingMessageForDataCollection({
        workspaceId,
        instagramAccountId,
        contactIgsid,
        text,
        attachments: messageData.attachments || [],
        quickReplyPayload,
        contact,
        conversation,
        officialAccountId,
        sourceEventId: eventDocId,
      });

      if (wasDataCollectionReply) {
        logger.info(`[EventDispatcher] Incoming message from ${contactIgsid} handled by active Data Collection.`);
        return;
      }

      // 2. Check if this is an interactive button click (Card button, Carousel button, or Quick Reply)
      if (quickReplyPayload) {
        const wasButtonClicked = await automationService.handleButtonClick({
          workspaceId,
          instagramAccountId,
          contactIgsid,
          payload: quickReplyPayload,
          buttonTitle: msgEvent.postback?.title || text,
          contact,
          conversation,
          officialAccountId,
          sourceEventId: eventDocId,
        });

        if (wasButtonClicked) {
          logger.info(`[EventDispatcher] Button click (${quickReplyPayload}) handled by automation workflow.`);
          return;
        }
      }

      // 3. Check for Conversation Starters (Ice Breakers) or Main Menu interaction
      const isIceBreaker = quickReplyPayload?.startsWith('ICE_BREAKER_');
      const isMainMenu = quickReplyPayload?.startsWith('MAIN_MENU_');

      const csAutomation = await basicAutomationService.getByType(workspaceId, 'conversation_starters', instagramAccountId);
      if (csAutomation && csAutomation.enabled && csAutomation.status === 'active') {
        const questions = csAutomation.configuration?.questions || [];
        const matchingQ = questions.find(
          (q: any) =>
            (isIceBreaker && quickReplyPayload === `ICE_BREAKER_${q.id}`) ||
            (text && q.question && q.question.trim().toLowerCase() === text.trim().toLowerCase())
        );

        if (matchingQ) {
          logger.info(`[EventDispatcher] Matched Conversation Starter question: "${matchingQ.question}"`);
          await basicAutomationService.trackQuestionClick(workspaceId, matchingQ.id);
          await basicAutomationService.executeBasicAutomation({
            basicAuto: csAutomation,
            workspaceId,
            instagramAccountId,
            contact,
            conversation,
            sourceEventId: eventDocId,
            overrideReplyText: matchingQ.replyText,
            overrideAutomationId: matchingQ.automationId,
          });
          return;
        }
      }

      const mmAutomation = await basicAutomationService.getByType(workspaceId, 'main_menu', instagramAccountId);
      if (mmAutomation && mmAutomation.enabled && mmAutomation.status === 'active') {
        const items = mmAutomation.configuration?.menuItems || [];
        const matchingItem = items.find(
          (m: any) =>
            (isMainMenu && quickReplyPayload === `MAIN_MENU_${m.id}`) ||
            (text && m.title && m.title.trim().toLowerCase() === text.trim().toLowerCase())
        );

        if (matchingItem) {
          logger.info(`[EventDispatcher] Matched Main Menu item: "${matchingItem.title}"`);
          await basicAutomationService.trackQuestionClick(workspaceId, matchingItem.id);
          if (matchingItem.replyText || matchingItem.automationId) {
            await basicAutomationService.executeBasicAutomation({
              basicAuto: mmAutomation,
              workspaceId,
              instagramAccountId,
              contact,
              conversation,
              sourceEventId: eventDocId,
              overrideReplyText: matchingItem.replyText,
              overrideAutomationId: matchingItem.automationId,
            });
          }
          return;
        }
      }

      // 4. Story Mention Handling
      if (isStoryInteraction) {
        const storyTriggerRes = await automationService.dispatchTrigger({
          workspaceId,
          instagramAccountId,
          triggerType: 'story_reply',
          eventData: {
            text,
            contactId: contact._id.toString(),
            contactUsername: contact.username,
            contactIgsid,
            conversationId: conversation._id.toString(),
          },
          sourceEventId: eventDocId,
        });

        if (storyTriggerRes && storyTriggerRes.matchedCount > 0) {
          return;
        }

        // Check if Story Mention Reply Basic Automation is active
        const smAutomation = await basicAutomationService.getByType(workspaceId, 'story_mention', instagramAccountId);
        if (smAutomation && smAutomation.enabled && smAutomation.status === 'active') {
          logger.info(`[EventDispatcher] Triggering Story Mention Reply for ${contact.username}`);
          await basicAutomationService.executeBasicAutomation({
            basicAuto: smAutomation,
            workspaceId,
            instagramAccountId,
            contact,
            conversation,
            sourceEventId: eventDocId,
          });
          return;
        }
      }

      // 5. Standard incoming message dispatch
      const triggerRes = await automationService.dispatchTrigger({
        workspaceId,
        instagramAccountId,
        triggerType: 'new_message',
        eventData: {
          text,
          contactId: contact._id.toString(),
          contactUsername: contact.username,
          contactIgsid,
          conversationId: conversation._id.toString(),
        },
        sourceEventId: eventDocId,
      });

      // 6. Default Reply fallback when no workflow matched
      if (!triggerRes || triggerRes.matchedCount === 0) {
        const defAutomation = await basicAutomationService.getByType(workspaceId, 'default_reply', instagramAccountId);
        if (defAutomation && defAutomation.enabled && defAutomation.status === 'active') {
          // Debounce: prevent duplicate bot replies if Meta webhooks deliver in rapid succession (< 10 seconds)
          // Only count successfully sent messages, not failed ones
          const debounceWindowMs = 10 * 1000; // 10 seconds debounce
          const recentBotReply = await Message.findOne({
            conversationId: conversation._id,
            senderType: 'user',
            deliveryStatus: { $in: ['sent', 'delivered', 'read'] },
            instagramMessageId: { $not: /^basic_/ },
            sentAt: { $gte: new Date(Date.now() - debounceWindowMs) },
          });

          if (!recentBotReply) {
            logger.info(`[EventDispatcher] No workflow matched. Triggering Default Reply for ${contact.username}`);
            await basicAutomationService.executeBasicAutomation({
              basicAuto: defAutomation,
              workspaceId,
              instagramAccountId,
              contact,
              conversation,
              sourceEventId: eventDocId,
            });
          } else {
            logger.info(`[EventDispatcher] Default reply debounced for ${contact.username} (recently replied within 10s).`);
          }
        }
      }
    }
  }

  private async handleReferralEvent({
    workspaceId,
    instagramAccountId,
    officialAccountId,
    msgEvent,
    referral,
    eventDocId,
  }: {
    workspaceId: string;
    instagramAccountId: string;
    officialAccountId: string;
    msgEvent: any;
    referral: any;
    eventDocId: string;
  }) {
    const senderIgsid = msgEvent.sender?.id;
    if (!senderIgsid) return;

    const refParam = referral.ref || '';
    if (!refParam) return;

    logger.info(
      `[EventDispatcher] Incoming referral event from IGSID ${senderIgsid} with ref="${refParam}" on account ${instagramAccountId}`
    );

    // Resolve real username from Meta if newly created or still placeholder
    let realUsername: string | undefined;
    try {
      const token = await instagramAccountService.getDecryptedToken(instagramAccountId);
      const metaService = new MetaApiService(token);
      const usernameMap = await metaService.getParticipantUsernames(officialAccountId);
      realUsername = usernameMap.get(senderIgsid);
    } catch (e: any) {
      logger.debug(`Could not resolve real username for ${senderIgsid}: ${e.message}`);
    }

    // Find or create Contact
    let contact = await Contact.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      instagramScopedId: senderIgsid,
    });

    if (!contact) {
      contact = await Contact.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        instagramScopedId: senderIgsid,
        username: realUsername || `user_${senderIgsid.slice(-6)}`,
        fullName: realUsername || undefined,
        lastInteractionAt: new Date(),
        conversationCount: 1,
        tags: ['New Contact', 'Referral Link'],
        customFields: {},
      });
    } else {
      if (realUsername && (contact.username.startsWith('user_') || !contact.fullName)) {
        contact.username = realUsername;
        contact.fullName = realUsername;
      }
      contact.lastInteractionAt = new Date();
      if (!contact.tags.includes('Referral Link')) {
        contact.tags.push('Referral Link');
      }
      await contact.save();
    }

    // Find or create Conversation
    let conversation = await Conversation.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      participantIgsid: senderIgsid,
    });

    const replyWindowExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    if (!conversation) {
      conversation = await Conversation.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        contactId: contact._id,
        participantIgsid: senderIgsid,
        status: 'open',
        lastMessagePreview: `User joined through referral link (${refParam})`,
        lastMessageAt: new Date(),
        lastMessageSender: 'contact',
        unreadCount: 1,
        replyWindowExpiresAt,
      });
    } else {
      conversation.lastMessageAt = new Date();
      conversation.replyWindowExpiresAt = replyWindowExpiresAt;
      await conversation.save();
    }

    // Find matching automations with triggerType 'instagram_referral_url' or 'instagram_ref_url'
    const matchingAutomations = await Automation.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      status: 'active',
      $or: [
        {
          triggerType: {
            $in: [
              'instagram_referral_url',
              'instagram_ref_url',
              'User clicks a referral link',
            ],
          },
        },
        {
          'triggerConfiguration.triggerId': {
            $in: ['instagram_referral_url', 'instagram_ref_url'],
          },
        },
        {
          'triggerConfiguration.trigger.type': {
            $in: ['instagram_referral_url', 'instagram_ref_url'],
          },
        },
        {
          'nodes.data.triggers.type': {
            $in: ['instagram_referral_url', 'instagram_ref_url'],
          },
        },
        {
          'nodes.data.trigger.type': {
            $in: ['instagram_referral_url', 'instagram_ref_url'],
          },
        },
      ],
      $and: [
        {
          $or: [
            { instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId) },
            { instagramAccountId: { $exists: false } },
            { instagramAccountId: null },
          ],
        },
      ],
    });

    for (const auto of matchingAutomations) {
      // Find the specific referral trigger in the automation nodes
      const triggerNode = auto.nodes?.find((n) => n.type === 'triggerNode');
      const nodeData = triggerNode?.data || {};
      const triggersList =
        nodeData.triggers || (nodeData.trigger ? [nodeData.trigger] : []);
      const refTrigger =
        triggersList.find(
          (t: any) =>
            t.type === 'instagram_referral_url' ||
            t.type === 'instagram_ref_url' ||
            t.name?.toLowerCase().includes('referral') ||
            t.name?.toLowerCase().includes('ref')
        ) || nodeData.triggerConfig;

      const configuredRefCode =
        refTrigger?.referral_code ||
        nodeData.triggerConfig?.referral_code ||
        auto.triggerConfiguration?.referral_code;

      // Check if refParam matches configured referral code (case-insensitive)
      if (
        configuredRefCode &&
        configuredRefCode.trim().toLowerCase() === refParam.trim().toLowerCase()
      ) {
        logger.info(
          `[EventDispatcher] Referral "${refParam}" MATCHED automation "${auto.name}" (${auto._id})!`
        );

        // Save data to custom user field if configured
        const customUserFieldId =
          refTrigger?.custom_user_field_id ||
          nodeData.triggerConfig?.custom_user_field_id ||
          auto.triggerConfiguration?.custom_user_field_id;

        if (customUserFieldId) {
          try {
            const fieldDoc = await CustomField.findById(customUserFieldId);
            if (fieldDoc) {
              contact.customFields = contact.customFields || {};
              contact.customFields[fieldDoc.name] = refParam;
              contact.markModified('customFields');
              await contact.save();
              logger.info(
                `[EventDispatcher] Saved referral code "${refParam}" to contact's custom field "${fieldDoc.name}"`
              );
            }
          } catch (cfErr: any) {
            logger.warn(`Could not save custom user field: ${cfErr.message}`);
          }
        }

        // Trigger automation execution
        await automationService.dispatchTrigger({
          workspaceId,
          instagramAccountId,
          triggerType: 'instagram_referral_url',
          eventData: {
            refCode: refParam,
            referral,
            contactId: contact._id.toString(),
            contactUsername: contact.username,
            contactIgsid: senderIgsid,
            conversationId: conversation._id.toString(),
          },
          sourceEventId: eventDocId,
        });
      }
    }
  }

  private async handleChangeEvent({
    workspaceId,
    instagramAccountId,
    officialAccountId,
    change,
    eventDocId,
  }: {
    workspaceId: string;
    instagramAccountId: string;
    officialAccountId: string;
    change: any;
    eventDocId: string;
  }) {
    const field = change.field;
    const value = change.value;

    if (field === 'comments') {
      const commentId = value.id;
      const text = value.text || '';
      const mediaId = value.media?.id || 'unknown';
      const fromUser = value.from || { id: 'unknown', username: 'instagram_user' };
      const contactIgsid = fromUser.id;
      const contactUsername = fromUser.username;
      const parentId = value.parent_id;
      const isReply = Boolean(parentId);

      // Prevent bot loop: Ignore any comment posted by the business account itself (public replies)
      if (
        fromUser.id === officialAccountId ||
        fromUser.id === '17841437974108087' ||
        fromUser.username === 'griwa_automation'
      ) {
        logger.info(
          `[EventDispatcher] Ignoring self-comment from @${fromUser.username} (${fromUser.id}) to prevent loop.`
        );
        return;
      }

      // Upsert Comment
      const commentDoc = await Comment.findOneAndUpdate(
        { workspaceId: new mongoose.Types.ObjectId(workspaceId), instagramCommentId: commentId },
        {
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
          instagramCommentId: commentId,
          mediaId,
          text,
          from: fromUser,
          postedAt: new Date(),
        },
        { upsert: true, new: true }
      );

      // Create EngagementEvent record
      await EngagementEvent.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        eventType: 'comment',
        actor: {
          igsid: fromUser.id,
          username: fromUser.username,
        },
        contentPreview: text,
        targetId: mediaId,
        occurredAt: new Date(),
      });

      // Find or create Contact for commenter
      let contact = null;
      if (contactIgsid && contactIgsid !== 'unknown') {
        contact = await Contact.findOne({
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
          instagramScopedId: contactIgsid,
        });

        if (!contact) {
          contact = await Contact.create({
            workspaceId: new mongoose.Types.ObjectId(workspaceId),
            instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
            instagramScopedId: contactIgsid,
            username: contactUsername || `user_${contactIgsid.slice(-6)}`,
            fullName: contactUsername || undefined,
            lastInteractionAt: new Date(),
            conversationCount: 0,
            tags: ['Commenter'],
          });
        }
      }

      // Socket notification
      socketService.emitToWorkspace(workspaceId, 'engagement:comment', commentDoc);

      // Resolve Ads Attribution for comment
      try {
        const adAttribution = await instagramAdAttributionService.resolveCommentAttribution(
          workspaceId,
          instagramAccountId,
          mediaId
        );

        const adResponse = await InstagramAdResponse.findOneAndUpdate(
          {
            workspaceId: new mongoose.Types.ObjectId(workspaceId),
            commentId,
          },
          {
            $set: {
              workspaceId: new mongoose.Types.ObjectId(workspaceId),
              instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
              contactId: contact?._id,
              channel: 'instagram',
              interactionType: 'ad_comment',
              source: adAttribution.source,
              attributionStatus: adAttribution.attributionStatus,
              customerInstagramId: contactIgsid,
              username: contactUsername,
              customerName: contact?.fullName,
              commentId,
              mediaId,
              originalComment: text,
              adId: adAttribution.adId,
              adName: adAttribution.adName,
              campaignId: adAttribution.campaignId,
              campaignName: adAttribution.campaignName,
              adSetId: adAttribution.adSetId,
              adSetName: adAttribution.adSetName,
              creativeId: adAttribution.creativeId,
              creativeThumbnailUrl: adAttribution.creativeThumbnailUrl,
              adDestination: adAttribution.adDestination || 'Instagram Post / Reel',
              lastInteractionAt: new Date(),
            },
            $setOnInsert: {
              leadStatus: 'new',
              isRead: false,
            },
          },
          { upsert: true, new: true }
        );

        commentDoc.adResponseId = adResponse._id;
        await commentDoc.save();

        socketService.emitToWorkspace(workspaceId, 'new_instagram_ad_response', adResponse);
        logger.info(
          `[EventDispatcher] Saved ad comment for @${contactUsername} (media: ${mediaId}, status: ${adAttribution.attributionStatus})`
        );
      } catch (adCommentErr: any) {
        logger.warn(`Could not process ad attribution for comment ${commentId}: ${adCommentErr.message}`);
      }

      // Trigger Automations (only for non-self comments)
      await automationService.dispatchTrigger({
        workspaceId,
        instagramAccountId,
        triggerType: 'new_comment',
        eventData: {
          commentId,
          text,
          mediaId,
          mediaProductType: value.media?.media_product_type,
          fromUser,
          contactId: contact?._id?.toString(),
          contactIgsid,
          contactUsername,
          parentId,
          isReply,
        },
        sourceEventId: eventDocId,
      });
    } else if (field === 'mentions') {
      const mediaId = value.media_id;
      const commentId = value.comment_id;

      await EngagementEvent.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        eventType: 'mention',
        actor: {
          igsid: value.sender_id || 'unknown',
          username: value.sender_name || 'Instagram User',
        },
        contentPreview: `Mentioned in post ${mediaId || commentId}`,
        targetId: mediaId || commentId,
        occurredAt: new Date(),
      });

      socketService.emitToWorkspace(workspaceId, 'engagement:mention', value);
    }
  }

  private async handleReadEvent({
    workspaceId,
    instagramAccountId,
    officialAccountId,
    msgEvent,
    eventDocId,
  }: {
    workspaceId: string;
    instagramAccountId: string;
    officialAccountId?: string;
    msgEvent: any;
    eventDocId: string;
  }) {
    const senderId = msgEvent.sender?.id;
    const recipientId = msgEvent.recipient?.id;
    const possibleIgsids = [senderId, recipientId].filter(
      (id) => Boolean(id) && id !== officialAccountId
    );
    const contactIgsid =
      possibleIgsids[0] || (senderId !== officialAccountId ? senderId : recipientId);
    if (!contactIgsid) return;

    const readData = msgEvent.read;
    const watermarkMs = readData?.watermark || (msgEvent.timestamp ? Number(msgEvent.timestamp) : Date.now());
    const readTimestamp = new Date(watermarkMs);

    logger.info(
      `[EventDispatcher] Processing read receipt for contact ${contactIgsid} at ${readTimestamp.toISOString()}`
    );

    // Find conversation by contact IGSID
    const conversation = await Conversation.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      $or: [
        { participantIgsid: contactIgsid },
        { participantIgsid: { $in: [senderId, recipientId].filter(Boolean) } },
      ],
    });

    if (!conversation) {
      logger.warn(`[EventDispatcher] No conversation found for read event from ${contactIgsid}`);
      return;
    }

    // Build query for messages to mark as read
    // On Instagram, when a user views a chat thread, all prior messages in that thread are marked read.
    // We add a 5-minute clock skew buffer to handle server time differences between Meta and local machine.
    const maxReadTime = new Date(Math.max(watermarkMs, Date.now()) + 5 * 60 * 1000);

    const orConditions: any[] = [
      { sentAt: { $lte: maxReadTime } },
      { createdAt: { $lte: maxReadTime } },
      { sentAt: { $exists: false } },
    ];
    if (readData?.mid) {
      orConditions.push({ instagramMessageId: readData.mid });
    }

    const query: any = {
      conversationId: conversation._id,
      senderType: 'user',
      deliveryStatus: { $ne: 'read' },
      $or: orConditions,
    };

    const updateRes = await Message.updateMany(query, {
      $set: { deliveryStatus: 'read' },
    });

    logger.info(
      `[EventDispatcher] Marked ${updateRes.modifiedCount} message(s) as 'read' in conversation ${conversation._id}`
    );

    // Invalidate Redis inbox cache so refreshed and polled messages immediately reflect 'read'
    await redisService.flushInboxCache(workspaceId, conversation._id.toString());

    // Emit real-time notification to the active conversation room and workspace
    const payload = {
      conversationId: conversation._id.toString(),
      mid: readData?.mid,
      watermark: watermarkMs,
      readAt: readTimestamp,
    };

    socketService.emitToConversation(conversation._id.toString(), 'message:read', payload);
    socketService.emitToWorkspace(workspaceId, 'message:read', payload);
  }
}

export const eventDispatcher = new EventDispatcherService();

