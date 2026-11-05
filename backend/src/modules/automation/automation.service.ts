import fs from 'fs';
import path from 'path';
import axios from 'axios';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { Automation, IAutomation, AutomationTriggerType } from '../../models/Automation.js';
import { AutomationFolder } from '../../models/AutomationFolder.js';
import { AutomationExecution } from '../../models/AutomationExecution.js';
import { Contact } from '../../models/Contact.js';
import { Conversation } from '../../models/Conversation.js';
import { Message } from '../../models/Message.js';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { CustomField } from '../../models/CustomField.js';
import { Tag } from '../../models/Tag.js';
import { Notification } from '../../models/Notification.js';
import { WorkspaceMember } from '../../models/WorkspaceMember.js';
import { User } from '../../models/User.js';
import { customFieldService } from '../custom-fields/custom-field.service.js';
import { contactService } from '../contacts/contact.service.js';
import { MetaApiService } from '../../services/meta-api.service.js';
import { dynamicRequestService } from '../../services/dynamic-request.service.js';
import { delaySchedulerService } from '../../services/delay-scheduler.service.js';
import { mediaStorageService } from '../../services/media-storage.service.js';
import { decrypt } from '../../utils/crypto.js';
import { socketService } from '../../config/socket.js';
import { botFieldService } from '../bot-fields/bot-field.service.js';
import { automationPauseService } from './automation-pause.service.js';
import { conversionEventService } from '../../services/conversion-event.service.js';
import { googleSheetsService } from '../../services/google-sheets.service.js';
import { BadRequestError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { NotFoundError } from '../../utils/errors.js';
import parsePhoneNumberFromString from 'libphonenumber-js';

export function parseAndValidateDate(inputStr: string): { isValid: boolean; normalizedDate?: string } {
  const trimmed = (inputStr || '').trim();
  if (!trimmed) return { isValid: false };

  let day: number | undefined;
  let month: number | undefined;
  let year: number | undefined;

  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\.-](\d{1,2})[\/\.-](\d{4})$/);
  const ymdMatch = trimmed.match(/^(\d{4})[\/\.-](\d{1,2})[\/\.-](\d{1,2})$/);

  if (dmyMatch) {
    day = parseInt(dmyMatch[1], 10);
    month = parseInt(dmyMatch[2], 10);
    year = parseInt(dmyMatch[3], 10);
  } else if (ymdMatch) {
    year = parseInt(ymdMatch[1], 10);
    month = parseInt(ymdMatch[2], 10);
    day = parseInt(ymdMatch[3], 10);
  } else {
    return { isValid: false };
  }

  if (year < 1900 || year > 2100) return { isValid: false };
  if (month < 1 || month > 12) return { isValid: false };

  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const daysInMonths = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  const maxDay = daysInMonths[month - 1];
  if (day < 1 || day > maxDay) return { isValid: false };

  const pad = (n: number) => String(n).padStart(2, '0');
  const normalizedDate = `${year}-${pad(month)}-${pad(day)}`;
  return { isValid: true, normalizedDate };
}

export function parseAndValidateDateTime(inputStr: string): { isValid: boolean; normalizedDateTime?: string } {
  const trimmed = (inputStr || '').trim();
  if (!trimmed) return { isValid: false };

  const match = trimmed.match(/^(\d{1,4}[\/\.-]\d{1,2}[\/\.-]\d{1,4})[ T](\d{1,2}:\d{2}(?::\d{2})?)(?:\s*(AM|PM))?$/i);
  if (!match) return { isValid: false };

  const datePart = match[1];
  const timePart = match[2];
  const ampm = match[3]?.toUpperCase();

  const dateValidation = parseAndValidateDate(datePart);
  if (!dateValidation.isValid || !dateValidation.normalizedDate) {
    return { isValid: false };
  }

  const timeSub = timePart.split(':');
  let hours = parseInt(timeSub[0], 10);
  const minutes = parseInt(timeSub[1], 10);
  const seconds = timeSub[2] ? parseInt(timeSub[2], 10) : 0;

  if (minutes < 0 || minutes > 59) return { isValid: false };
  if (seconds < 0 || seconds > 59) return { isValid: false };

  if (ampm) {
    if (hours < 1 || hours > 12) return { isValid: false };
    if (ampm === 'PM' && hours < 12) {
      hours += 12;
    } else if (ampm === 'AM' && hours === 12) {
      hours = 0;
    }
  } else {
    if (hours < 0 || hours > 23) return { isValid: false };
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const normalizedDateTime = `${dateValidation.normalizedDate}T${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return { isValid: true, normalizedDateTime };
}

export function parseAndValidateUrl(inputStr: string): { isValid: boolean; normalizedUrl?: string } {
  const trimmed = (inputStr || '').trim();
  if (!trimmed) return { isValid: false };

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return { isValid: false };
  }

  let candidate = trimmed;
  if (!candidate.startsWith('http://') && !candidate.startsWith('https://')) {
    if (/\s/.test(candidate)) return { isValid: false };
    if (!candidate.includes('.')) return { isValid: false };
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { isValid: false };
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return { isValid: false };
    }
    return { isValid: true, normalizedUrl: parsed.href };
  } catch {
    return { isValid: false };
  }
}

export interface DispatchTriggerParams {
  workspaceId: string;
  instagramAccountId: string;
  triggerType: AutomationTriggerType;
  eventData: {
    text?: string;
    contactId?: string;
    contactUsername?: string;
    contactIgsid?: string;
    conversationId?: string;
    commentId?: string;
    mediaId?: string;
    [key: string]: any;
  };
  sourceEventId?: string;
}

export class AutomationService {
  private static activeCommentLocks = new Set<string>();

  constructor() {
    delaySchedulerService.registerResumeHandler(this.resumeDelayedExecution.bind(this));
  }

  async getFolders(workspaceId: string) {
    return AutomationFolder.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    }).sort({ createdAt: 1 });
  }

  async createFolder(workspaceId: string, userId: string, name: string) {
    return AutomationFolder.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      createdBy: new mongoose.Types.ObjectId(userId),
      name: name.trim(),
    });
  }

  async deleteFolder(workspaceId: string, folderId: string) {
    // Unassign automations from this folder
    await Automation.updateMany(
      { workspaceId: new mongoose.Types.ObjectId(workspaceId), folderId: new mongoose.Types.ObjectId(folderId) },
      { $unset: { folderId: '' } }
    );
    await AutomationFolder.deleteOne({
      _id: folderId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });
    return { success: true };
  }

  async getAutomations(
    workspaceId: string,
    filters: {
      status?: string;
      folderId?: string;
      triggerType?: string;
      search?: string;
      isTrash?: boolean | string;
    } = {}
  ) {
    const query: any = { workspaceId: new mongoose.Types.ObjectId(workspaceId) };

    const isTrash = filters.isTrash === true || filters.isTrash === 'true';
    query.isTrash = isTrash;

    if (filters.status && filters.status !== 'all') {
      query.status = filters.status;
    }

    if (filters.triggerType && filters.triggerType !== 'all') {
      query.triggerType = filters.triggerType;
    }

    if (filters.folderId) {
      if (filters.folderId === 'unassigned') {
        query.folderId = { $exists: false };
      } else {
        query.folderId = new mongoose.Types.ObjectId(filters.folderId);
      }
    }

    if (filters.search && filters.search.trim()) {
      const regex = new RegExp(filters.search.trim(), 'i');
      query.$or = [{ name: regex }, { description: regex }];
    }

    return Automation.find(query)
      .populate('instagramAccountId', 'accountName username')
      .populate('folderId', 'name color')
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 });
  }

  async getAutomationById(workspaceId: string, id: string) {
    const automation = await Automation.findOne({
      _id: id,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    })
      .populate('instagramAccountId', 'accountName username')
      .populate('folderId', 'name color')
      .populate('createdBy', 'name email');

    if (!automation) throw new NotFoundError('Automation not found');
    return automation;
  }

  async createAutomation(workspaceId: string, userId: string, data: any) {
    const automation = await Automation.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      instagramAccountId: data.instagramAccountId
        ? new mongoose.Types.ObjectId(data.instagramAccountId)
        : undefined,
      folderId: data.folderId ? new mongoose.Types.ObjectId(data.folderId) : undefined,
      name: data.name || 'Untitled Automation',
      description: data.description,
      triggerType: data.triggerType || 'new_comment',
      triggerConfiguration: data.triggerConfiguration || {},
      actions: data.actions || [],
      nodes: data.nodes || [],
      edges: data.edges || [],
      stats: data.stats || { runs: 0, ctr: 0 },
      isTrash: false,
      status: data.status || 'draft',
      createdBy: new mongoose.Types.ObjectId(userId),
    });

    return automation;
  }

  async updateAutomation(workspaceId: string, id: string, updates: any) {
    const automation = await Automation.findOne({
      _id: id,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!automation) throw new NotFoundError('Automation not found');

    if (updates.name !== undefined) automation.name = updates.name;
    if (updates.description !== undefined) automation.description = updates.description;
    if (updates.triggerType !== undefined) automation.triggerType = updates.triggerType;
    if (updates.triggerConfiguration !== undefined) automation.triggerConfiguration = updates.triggerConfiguration;
    if (updates.actions !== undefined) automation.actions = updates.actions;
    if (updates.nodes !== undefined) automation.nodes = updates.nodes;
    if (updates.edges !== undefined) automation.edges = updates.edges;
    if (updates.status !== undefined) automation.status = updates.status;
    if (updates.isTrash !== undefined) automation.isTrash = updates.isTrash;

    if (updates.folderId !== undefined) {
      automation.folderId = updates.folderId
        ? new mongoose.Types.ObjectId(updates.folderId)
        : undefined;
    }

    if (updates.instagramAccountId !== undefined) {
      automation.instagramAccountId = updates.instagramAccountId
        ? new mongoose.Types.ObjectId(updates.instagramAccountId)
        : undefined;
    }

    await automation.save();
    return automation;
  }

  async duplicateAutomation(workspaceId: string, userId: string, id: string) {
    const original = await Automation.findOne({
      _id: id,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!original) throw new NotFoundError('Automation not found');

    const copy = await Automation.create({
      workspaceId: original.workspaceId,
      instagramAccountId: original.instagramAccountId,
      folderId: original.folderId,
      name: `${original.name} (copy)`,
      description: original.description,
      triggerType: original.triggerType,
      triggerConfiguration: original.triggerConfiguration,
      actions: original.actions,
      nodes: original.nodes,
      edges: original.edges,
      stats: { runs: 0, ctr: 0 },
      status: 'draft',
      isTrash: false,
      createdBy: new mongoose.Types.ObjectId(userId),
    });

    return copy;
  }

  async toggleStatus(workspaceId: string, id: string) {
    const automation = await Automation.findOne({
      _id: id,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!automation) throw new NotFoundError('Automation not found');

    automation.status = automation.status === 'active' ? 'paused' : 'active';
    await automation.save();
    return automation;
  }

  async deleteAutomation(workspaceId: string, id: string, permanent = false) {
    const automation = await Automation.findOne({
      _id: id,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!automation) throw new NotFoundError('Automation not found');

    if (permanent || automation.isTrash) {
      await AutomationExecution.deleteMany({ automationId: automation._id });
      await automation.deleteOne();
      return { success: true, permanent: true };
    } else {
      // Soft-delete to Trash
      automation.isTrash = true;
      automation.status = 'paused';
      await automation.save();
      return { success: true, permanent: false };
    }
  }

  async restoreAutomation(workspaceId: string, id: string) {
    const automation = await Automation.findOne({
      _id: id,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!automation) throw new NotFoundError('Automation not found');

    automation.isTrash = false;
    await automation.save();
    return automation;
  }

  async getExecutions(workspaceId: string, automationId: string, limit = 20) {
    return AutomationExecution.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      automationId: new mongoose.Types.ObjectId(automationId),
    })
      .sort({ startedAt: -1 })
      .limit(limit);
  }

  /**
   * Evaluates active automations matching an incoming event and executes actions
   */
  async dispatchTrigger(params: DispatchTriggerParams) {
    const { workspaceId, instagramAccountId, triggerType, eventData, sourceEventId } = params;

    const triggerTypeMatches =
      triggerType === 'new_ad_dm'
        ? ['new_ad_dm', 'New Instagram Ad DM Received', 'new_message']
        : triggerType === 'new_ad_comment'
          ? ['new_ad_comment', 'New Instagram Ad Comment Received', 'new_comment']
          : triggerType === 'ad_lead_status_changed'
            ? ['ad_lead_status_changed', 'Ad Lead Status Changed']
            : triggerType === 'ad_lead_converted'
              ? ['ad_lead_converted', 'Ad Lead Converted']
              : triggerType === 'instagram_referral_url' || triggerType === 'instagram_ref_url'
                ? [
                    'instagram_referral_url',
                    'instagram_ref_url',
                    'User clicks a referral link',
                  ]
                : triggerType === 'new_comment'
                  ? [
                      'new_comment',
                      'instagram_post_or_reel_comment',
                      'keyword_match',
                      'User comments on your Post or Reel',
                      'User comments on a post or reel',
                    ]
                  : triggerType === 'story_reply'
                    ? [
                        'story_reply',
                        'instagram_story_reply',
                        'story_mention',
                        'User replies to your Story',
                        'keyword_match',
                      ]
                    : [
                        'new_message',
                        'instagram_message',
                        'keyword_match',
                        'User sends a message',
                      ];

    // Find active automations for this workspace
    const automations = await Automation.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      status: 'active',
      $or: [
        { triggerType: { $in: triggerTypeMatches } },
        { 'triggerConfiguration.triggerId': { $in: triggerTypeMatches } },
        { 'triggerConfiguration.trigger.type': { $in: triggerTypeMatches } },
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

    logger.info(
      `[Automation] dispatchTrigger (${triggerType}): Found ${automations.length} active automations to evaluate`
    );

    for (const auto of automations) {
      try {
        const matches = this.checkTriggerMatch(auto, triggerType, eventData);
        if (!matches) {
          logger.info(`[Automation] "${auto.name}" did not match event conditions.`);
          continue;
        }

        logger.info(`[Automation] "${auto.name}" MATCHED! Executing actions...`);
        await this.executeAutomation(auto, instagramAccountId, eventData, sourceEventId);
      } catch (err: any) {
        logger.error(`Error in automation ${auto._id}: ${err.message}`);
      }
    }
  }

  private checkTriggerMatch(
    automation: IAutomation,
    triggerType: AutomationTriggerType,
    eventData: any
  ): boolean {
    const config = automation.triggerConfiguration || {};
    const triggerNode = automation.nodes?.find((n) => n.type === 'triggerNode');
    const nodeData = triggerNode?.data || {};
    const nodeConfig = nodeData.triggerConfig || {};
    const triggerDetails = nodeData.trigger || config.trigger || {};

    const isCommentTrigger =
      automation.triggerType === 'instagram_post_or_reel_comment' ||
      automation.triggerType === 'new_comment' ||
      automation.triggerType === 'User comments on your Post or Reel' ||
      automation.triggerType === 'User comments on a post or reel' ||
      config.triggerId === 'instagram_post_or_reel_comment' ||
      triggerDetails.type === 'instagram_post_or_reel_comment';

    if (isCommentTrigger) {
      // Step 0: Ignore comment replies (only trigger on root post/reel comments)
      if (eventData.isReply) {
        logger.info(
          `[Automation] Skipping comment ${eventData.commentId} because it is a reply under a comment thread.`
        );
        return false;
      }

      // Step 1: Post or Reel media match
      const step1 = config.step_1 || nodeConfig.step_1 || {};
      const selectionType =
        step1.selection_type ||
        config.selection_type ||
        triggerDetails.selection_type ||
        'ALL_POSTS_AND_REELS';

      const configuredMediaId =
        step1.media_id ||
        step1.media?.media_id ||
        config.media?.media_id ||
        config.media_id ||
        nodeConfig.media?.media_id;

      if (selectionType === 'SPECIFIC_POST_OR_REEL' && configuredMediaId) {
        if (eventData.mediaId && eventData.mediaId !== configuredMediaId) {
          logger.info(
            `[Automation] Media ID mismatch: comment media ${eventData.mediaId} !== configured media ${configuredMediaId}`
          );
          return false;
        }
      }

      // Step 2: Comment Keyword Conditions
      const step2 = config.step_2 || nodeConfig.step_2 || {};
      const conditionType =
        step2.condition_type || config.condition_type || 'ANY_COMMENT';
      const includeKeywords: string[] = (
        step2.include_keywords ||
        config.include_keywords ||
        config.keywords ||
        []
      ).filter(Boolean);
      const excludeKeywords: string[] = (
        step2.exclude_keywords ||
        config.exclude_keywords ||
        []
      ).filter(Boolean);

      const commentText = (eventData.text || '').toLowerCase().trim();

      // Comments exclude these keywords: reject if comment contains any excluded word
      if (excludeKeywords.length > 0) {
        const hasExcluded = excludeKeywords.some((k) =>
          commentText.includes(k.toLowerCase().trim())
        );
        if (hasExcluded) {
          logger.info(`[Automation] Comment "${eventData.text}" matched excluded keyword.`);
          return false;
        }
      }

      // Comments include these keywords: requires at least one matching word
      if (conditionType === 'SPECIFIC_KEYWORDS') {
        if (includeKeywords.length > 0) {
          const hasIncluded = includeKeywords.some((k) =>
            commentText.includes(k.toLowerCase().trim())
          );
          if (!hasIncluded) {
            logger.info(
              `[Automation] Comment "${eventData.text}" does not match required include keywords.`
            );
            return false;
          }
        }
      }

      return true;
    }

    // Referral Link trigger
    const isReferralTrigger =
      automation.triggerType === 'instagram_referral_url' ||
      automation.triggerType === 'instagram_ref_url' ||
      automation.triggerType === 'User clicks a referral link' ||
      config.triggerId === 'instagram_referral_url' ||
      config.triggerId === 'instagram_ref_url' ||
      triggerDetails.type === 'instagram_referral_url' ||
      triggerDetails.type === 'instagram_ref_url';

    if (isReferralTrigger) {
      const configuredRef =
        config.referral_code ||
        nodeConfig.referral_code ||
        triggerDetails.referral_code ||
        config.custom_url ||
        nodeConfig.custom_url;

      if (!configuredRef) {
        return true;
      }

      const incomingRef = (eventData.refCode || '').trim().toLowerCase();
      const targetRef = String(configuredRef).trim().toLowerCase();
      const matches = incomingRef === targetRef;
      if (!matches) {
        logger.info(
          `[Automation] Referral code mismatch: incoming "${incomingRef}" !== configured "${targetRef}"`
        );
      }
      return matches;
    }

    // Story Reply trigger
    const isStoryTrigger =
      automation.triggerType === 'instagram_story_reply' ||
      automation.triggerType === 'story_reply' ||
      config.triggerId === 'instagram_story_reply' ||
      triggerDetails.type === 'instagram_story_reply';

    if (isStoryTrigger) {
      return true;
    }

    // Legacy keyword match fallback
    if (automation.triggerType === 'keyword_match' || config.keywords?.length) {
      const text = (eventData.text || '').toLowerCase();
      const keywords: string[] = config.keywords || [];
      if (keywords.length === 0) return true;

      const matchType = config.matchType || 'contains';
      if (matchType === 'exact') {
        return keywords.some((k) => text === k.toLowerCase().trim());
      }
      return keywords.some((k) => text.includes(k.toLowerCase().trim()));
    }

    return true;
  }

  private async executeAutomation(
    automation: IAutomation,
    instagramAccountId: string,
    eventData: any,
    sourceEventId?: string
  ) {
    // Deduplication Shield for Comments (Prevent multiple replies to the exact same comment)
    if (eventData.commentId) {
      const lockKey = `${automation._id.toString()}_${eventData.commentId}`;
      if (AutomationService.activeCommentLocks.has(lockKey)) {
        logger.info(
          `[Automation] Lock active for comment ${eventData.commentId}. Skipping duplicate execution.`
        );
        return;
      }
      AutomationService.activeCommentLocks.add(lockKey);
      setTimeout(() => {
        AutomationService.activeCommentLocks.delete(lockKey);
      }, 10 * 60 * 1000);

      // Check database to see if comment was already replied to
      const alreadyExecuted = await AutomationExecution.findOne({
        automationId: automation._id,
        $or: [
          { 'actionsExecuted.output.commentId': eventData.commentId },
          { triggerEventSummary: new RegExp(eventData.commentId) },
        ],
        executionStatus: { $in: ['completed', 'pending'] },
      });

      if (alreadyExecuted) {
        logger.info(
          `[Automation] Comment ${eventData.commentId} already processed by "${automation.name}". Skipping duplicate execution.`
        );
        return;
      }
    }

    const startTime = Date.now();
    const execution = new AutomationExecution({
      workspaceId: automation.workspaceId,
      automationId: automation._id,
      instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      contactId: eventData.contactId ? new mongoose.Types.ObjectId(eventData.contactId) : undefined,
      contactIgsid: eventData.contactIgsid,
      sourceEventId,
      executionStatus: 'running',
      startedAt: new Date(),
      triggerEventSummary: `Triggered by ${automation.triggerType} (comment: ${eventData.commentId || 'none'}): "${eventData.text || 'event'}"`,
      actionsExecuted: [],
      executionChain: [automation._id.toString()],
    });

    try {
      const account = await InstagramAccount.findById(instagramAccountId);
      if (!account) {
        throw new Error(`Connected Instagram account ${instagramAccountId} not found`);
      }

      const plainToken = decrypt(account.encryptedAccessToken);
      const isMock = plainToken.startsWith('mock_');
      const metaApiService = isMock ? null : new MetaApiService(plainToken);

      const config = automation.triggerConfiguration || {};
      const triggerNode = automation.nodes?.find((n) => n.type === 'triggerNode');
      const nodeData = triggerNode?.data || {};
      const nodeConfig = nodeData.triggerConfig || {};
      const step3 = config.step_3 || nodeConfig.step_3 || {};

      // --- 1. Step 3: Public Comment Reply (if configured and triggered by comment) ---
      const publicReplyEnabled =
        step3.public_reply_enabled ??
        config.public_reply_enabled ??
        false;
      const publicReplies: string[] =
        step3.replies ||
        config.replies ||
        [];

      if (publicReplyEnabled && publicReplies.length > 0 && eventData.commentId) {
        try {
          const chosenReply =
            publicReplies[Math.floor(Math.random() * publicReplies.length)];
          logger.info(
            `[Automation] Posting public comment reply to comment ${eventData.commentId}: "${chosenReply}"`
          );

          if (metaApiService) {
            const replyRes = await metaApiService.replyToComment(eventData.commentId, chosenReply);
            execution.actionsExecuted.push({
              actionType: 'reply_comment',
              status: 'success',
              output: { commentId: eventData.commentId, reply: chosenReply, metaReplyId: replyRes.id },
            });
          } else {
            execution.actionsExecuted.push({
              actionType: 'reply_comment',
              status: 'success',
              output: { commentId: eventData.commentId, reply: chosenReply, mock: true },
            });
          }
        } catch (replyErr: any) {
          logger.error(`[Automation] Public comment reply failed: ${replyErr.message}`);
          execution.actionsExecuted.push({
            actionType: 'reply_comment',
            status: 'failed',
            error: replyErr.message,
          });
        }
      }

      // --- 2. Canvas Node Flow Execution (React Flow visual nodes & edges) ---
      if (automation.nodes && automation.nodes.length > 0) {
        const flowResult = await this.executeCanvasFlow({
          automation,
          account,
          metaApiService,
          eventData,
          execution,
        });

        if (flowResult?.paused) {
          logger.info(`[Automation] "${automation.name}" execution paused waiting for contact input.`);
          return;
        }
      }

      // --- 3. Legacy Actions Execution (if any defined in actions array) ---
      if (Array.isArray(automation.actions) && automation.actions.length > 0) {
        for (const action of automation.actions) {
          const actionResult = await this.performAction(
            action,
            automation.workspaceId.toString(),
            instagramAccountId,
            eventData
          );
          execution.actionsExecuted.push(actionResult);
        }
      }

      execution.executionStatus = 'completed';
      execution.completedAt = new Date();
      execution.durationMs = Date.now() - startTime;
      await execution.save();

      // Increment stats
      automation.executionCount = (automation.executionCount || 0) + 1;
      if (!automation.stats) {
        automation.stats = { runs: 0, ctr: 0 };
      }
      automation.stats.runs = (automation.stats.runs || 0) + 1;
      automation.lastExecutedAt = new Date();
      await automation.save();

      logger.info(
        `[Automation] Successfully completed execution of "${automation.name}" (Run #${automation.stats.runs})`
      );
    } catch (err: any) {
      logger.error(`[Automation] Execution failed for "${automation.name}": ${err.message}`);
      execution.executionStatus = 'failed';
      execution.completedAt = new Date();
      execution.durationMs = Date.now() - startTime;
      execution.sanitizedError = err.message;
      await execution.save();
    }
  }

  /**
   * Traverses and executes the React Flow visual canvas nodes and connections
   */
  private async executeCanvasFlow({
    automation,
    account,
    metaApiService,
    eventData,
    execution,
  }: {
    automation: IAutomation;
    account: any;
    metaApiService: MetaApiService | null;
    eventData: any;
    execution: any;
  }): Promise<{ paused?: boolean; stopped?: boolean }> {
    const nodes = automation.nodes || [];
    const edges = automation.edges || [];

    // Find starting trigger node
    const triggerNode =
      nodes.find((n: any) => n.type === 'triggerNode') ||
      nodes.find((n: any) => n.id === 'node_trigger_start') ||
      nodes[0];

    if (!triggerNode) return { paused: false };

    // Follow outgoing edges from trigger node
    const outgoingEdges = edges.filter((e: any) => e.source === triggerNode.id);
    const targetNodeIds = outgoingEdges.map((e: any) => e.target);

    // If edges exist, traverse target nodes; if no edges exist yet but an instagramNode is present, fallback to it
    let nodesToExecute = nodes.filter((n: any) => targetNodeIds.includes(n.id));
    if (nodesToExecute.length === 0) {
      const fallbackIgNode = nodes.find((n: any) => n.type === 'instagramNode');
      if (fallbackIgNode) nodesToExecute = [fallbackIgNode];
    }

    for (const node of nodesToExecute) {
      const nodeRes = await this.executeNode({
        node,
        automation,
        account,
        metaApiService,
        eventData,
        execution,
      });

      if (nodeRes?.paused) {
        return { paused: true };
      }

      if ((nodeRes as any)?.contactDeleted || (nodeRes as any)?.stopped) {
        logger.info('[Automation] Contact was deleted during action execution; halting downstream workflow.');
        return { paused: false, stopped: true };
      }

      if ((nodeRes as any)?.branched) {
        continue;
      }

      // Follow next downstream nodes connected to this node via default Next Step (output)
      const nextEdges = edges.filter(
        (e: any) => e.source === node.id && (!e.sourceHandle || e.sourceHandle === 'output')
      );
      for (const nextEdge of nextEdges) {
        const nextNode = nodes.find((n: any) => n.id === nextEdge.target);
        if (nextNode && nextNode.id !== node.id) {
          const subRes = await this.executeNode({
            node: nextNode,
            automation,
            account,
            metaApiService,
            eventData,
            execution,
          });
          if (subRes?.paused) {
            return { paused: true };
          }
          if ((subRes as any)?.contactDeleted || (subRes as any)?.stopped) {
            logger.info('[Automation] Contact was deleted in child node; halting downstream workflow.');
            return { paused: false, stopped: true };
          }
          if ((subRes as any)?.branched) {
            continue;
          }
        }
      }
    }

    return { paused: false };
  }

  /**
   * Resumes an automation execution that was paused by a Delay block
   */
  async resumeDelayedExecution(executionId: string): Promise<void> {
    try {
      const execution = await AutomationExecution.findById(executionId);
      if (!execution) {
        logger.warn(`[Automation] Delayed execution ${executionId} not found`);
        return;
      }

      if (['completed', 'skipped', 'failed'].includes(execution.executionStatus)) {
        return;
      }

      const pausedData = execution.pausedStepData;
      if (!pausedData || pausedData.type !== 'delay') {
        logger.warn(`[Automation] Execution ${executionId} pausedStepData is not a delay`);
        return;
      }

      const automation = await Automation.findById(execution.automationId);
      if (!automation) {
        logger.warn(`[Automation] Automation ${execution.automationId} not found for delay resume`);
        return;
      }

      const account = await InstagramAccount.findById(execution.instagramAccountId);
      let metaApiService: MetaApiService | null = null;
      if (account && account.encryptedAccessToken) {
        try {
          const plainToken = decrypt(account.encryptedAccessToken);
          if (!plainToken.startsWith('mock_')) {
            metaApiService = new MetaApiService(plainToken);
          }
        } catch (e: any) {
          logger.warn(`[Automation] Error decrypting token in resumeDelayedExecution: ${e.message}`);
        }
      }

      const nodes = (automation.nodes || (automation as any).workflowData?.nodes || []) as any[];
      const edges = (automation.edges || (automation as any).workflowData?.edges || []) as any[];

      const node = nodes.find((n: any) => n.id === execution.pausedNodeId);
      if (!node) {
        logger.warn(`[Automation] Node ${execution.pausedNodeId} not found in automation`);
        return;
      }

      const nextBlockIndex = (pausedData.blockIndex || 0) + 1;
      const eventData = pausedData.eventData || {
        contactIgsid: execution.contactIgsid,
        variables: execution.collectedData || {},
      };

      logger.info(
        `[Automation] Resuming node ${node.id} from block index ${nextBlockIndex} for execution ${executionId}`
      );

      const res = await this.executeNode({
        node,
        automation,
        account,
        metaApiService,
        eventData,
        execution,
        startBlockIndex: nextBlockIndex,
      });

      if (res?.paused) {
        return;
      }

      if ((res as any)?.branched) {
        return;
      }

      // Follow subsequent edges from this node to the next connected node
      const nextEdges = edges.filter(
        (e: any) => e.source === node.id && (!e.sourceHandle || e.sourceHandle === 'output')
      );

      for (const nextEdge of nextEdges) {
        const nextNode = nodes.find((n: any) => n.id === nextEdge.target);
        if (nextNode && nextNode.id !== node.id) {
          const subRes = await this.executeNode({
            node: nextNode,
            automation,
            account,
            metaApiService,
            eventData,
            execution,
          });
          if (subRes?.paused) {
            return;
          }
        }
      }

      execution.executionStatus = 'completed';
      execution.completedAt = new Date();
      execution.durationMs = Date.now() - execution.startedAt.getTime();
      await execution.save();
      logger.info(`[Automation] Delayed execution ${executionId} completed successfully`);
    } catch (err: any) {
      logger.error(`[Automation] Failed to resume delayed execution ${executionId}: ${err.message}`);
      await AutomationExecution.findByIdAndUpdate(executionId, {
        executionStatus: 'failed',
        sanitizedError: err.message,
      });
    }
  }

  /**
   * Executes a child automation initiated by a Start Automation node
   */
  async executeChildAutomation({
    childAutomation,
    parentExecution,
    parentNodeId,
    instagramAccountId,
    eventData,
    executionChain,
    executionMode,
  }: {
    childAutomation: IAutomation;
    parentExecution: any;
    parentNodeId: string;
    instagramAccountId: string;
    eventData: any;
    executionChain: string[];
    executionMode: 'wait' | 'independent';
  }): Promise<void> {
    const startTime = Date.now();
    const workspaceId = childAutomation.workspaceId.toString();

    // Create execution record for child automation
    const childExecution = new AutomationExecution({
      workspaceId: childAutomation.workspaceId,
      automationId: childAutomation._id,
      instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      contactId: parentExecution.contactId,
      contactIgsid: parentExecution.contactIgsid || eventData.contactIgsid,
      parentExecutionId: parentExecution._id,
      parentAutomationId: parentExecution.automationId,
      parentNodeId,
      executionMode,
      executionChain,
      executionStatus: 'running',
      startedAt: new Date(),
      triggerEventSummary: `Triggered by Start Automation node in "${parentExecution.triggerEventSummary || 'Parent Automation'}"`,
      actionsExecuted: [],
      collectedData: {
        ...(parentExecution.collectedData || {}),
        ...(eventData.variables || {}),
      },
    });

    await childExecution.save();

    // Link child execution ID back to parent
    parentExecution.childExecutionId = childExecution._id;
    await parentExecution.save();

    try {
      const account = await InstagramAccount.findById(instagramAccountId);
      if (!account) {
        throw new Error(`Connected Instagram account ${instagramAccountId} not found`);
      }

      let metaApiService: MetaApiService | null = null;
      try {
        const plainToken = decrypt(account.encryptedAccessToken);
        if (!plainToken.startsWith('mock_')) {
          metaApiService = new MetaApiService(plainToken);
        }
      } catch (err: any) {
        logger.warn(`[Automation] Token decrypt in executeChildAutomation: ${err.message}`);
      }

      // Execute Child Canvas Flow
      if (childAutomation.nodes && childAutomation.nodes.length > 0) {
        const flowResult = await this.executeCanvasFlow({
          automation: childAutomation,
          account,
          metaApiService,
          eventData,
          execution: childExecution,
        });

        if (flowResult?.paused) {
          logger.info(`[Automation] Child "${childAutomation.name}" execution paused waiting for contact input.`);
          return;
        }
      }

      // Execute legacy actions if any
      if (Array.isArray(childAutomation.actions) && childAutomation.actions.length > 0) {
        for (const action of childAutomation.actions) {
          const actionResult = await this.performAction(
            action,
            workspaceId,
            instagramAccountId,
            eventData
          );
          childExecution.actionsExecuted.push(actionResult);
        }
      }

      childExecution.executionStatus = 'completed';
      childExecution.completedAt = new Date();
      childExecution.durationMs = Date.now() - startTime;
      await childExecution.save();

      // Increment stats for child automation
      childAutomation.executionCount = (childAutomation.executionCount || 0) + 1;
      if (!childAutomation.stats) {
        childAutomation.stats = { runs: 0, ctr: 0 };
      }
      childAutomation.stats.runs = (childAutomation.stats.runs || 0) + 1;
      childAutomation.lastExecutedAt = new Date();
      await childAutomation.save();

      logger.info(
        `[Automation] Child automation "${childAutomation.name}" completed successfully.`
      );

      // If parent was waiting for this child automation, resume parent execution!
      if (executionMode === 'wait' && parentExecution._id) {
        const freshParent = await AutomationExecution.findById(parentExecution._id);
        if (freshParent && freshParent.executionStatus === 'waiting_for_child') {
          logger.info(
            `[Automation] Child finished. Resuming parent automation execution ${freshParent._id} from node ${parentNodeId} Next Step handle...`
          );
          freshParent.executionStatus = 'running';
          await freshParent.save();

          await this.resumeExecutionFromHandle({
            execution: freshParent,
            nodeId: parentNodeId,
            sourceHandle: 'output',
            instagramAccountId,
            eventData: {
              ...eventData,
              variables: {
                ...(eventData.variables || {}),
                ...(childExecution.collectedData || {}),
              },
            },
          });

          freshParent.executionStatus = 'completed';
          freshParent.completedAt = new Date();
          freshParent.durationMs = Date.now() - freshParent.startedAt.getTime();
          await freshParent.save();
          logger.info(
            `[Automation] Parent automation execution ${freshParent._id} successfully resumed and completed!`
          );
        }
      }
    } catch (err: any) {
      logger.error(`[Automation] Child execution failed for "${childAutomation.name}": ${err.message}`);
      childExecution.executionStatus = 'failed';
      childExecution.completedAt = new Date();
      childExecution.durationMs = Date.now() - startTime;
      childExecution.sanitizedError = err.message;
      await childExecution.save();

      // If parent was waiting and child failed, record failure on parent
      if (executionMode === 'wait' && parentExecution._id) {
        const freshParent = await AutomationExecution.findById(parentExecution._id);
        if (freshParent && freshParent.executionStatus === 'waiting_for_child') {
          freshParent.executionStatus = 'failed';
          freshParent.completedAt = new Date();
          freshParent.sanitizedError = `Child automation "${childAutomation.name}" failed: ${err.message}`;
          await freshParent.save();
        }
      }
    }
  }

  /**
   * Analyzes an automation's dependency tree, detecting cycles, missing, or unpublished child automations
   */
  async getAutomationDependencies(workspaceId: string, automationId: string) {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    let circularDetected = false;
    let cyclePath: string[] = [];

    const buildTree = async (currentId: string, currentPath: string[]): Promise<any> => {
      if (recursionStack.has(currentId)) {
        circularDetected = true;
        cyclePath = [...currentPath, currentId];
        return {
          id: currentId,
          isCycle: true,
          error: `Circular dependency detected in path: ${cyclePath.join(' -> ')}`,
        };
      }

      recursionStack.add(currentId);
      visited.add(currentId);

      const auto = await Automation.findOne({
        _id: currentId,
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        isTrash: { $ne: true },
      });

      if (!auto) {
        recursionStack.delete(currentId);
        return { id: currentId, missing: true };
      }

      const nodes = auto.nodes || [];
      const childNodes = nodes.filter(
        (n: any) =>
          (n.type === 'start_automation' || n.type === 'startAutomationNode') &&
          (n.data?.selectedAutomationId || n.data?.linkedAutomationId)
      );

      const children = [];
      for (const node of childNodes) {
        const childId = (node.data.selectedAutomationId || node.data.linkedAutomationId).toString();
        const childResult = await buildTree(childId, [...currentPath, currentId]);
        children.push({
          nodeId: node.id,
          executionMode: node.data?.executionMode || 'wait',
          automation: childResult,
        });
      }

      recursionStack.delete(currentId);

      return {
        id: auto._id.toString(),
        name: auto.name,
        status: auto.status,
        triggerType: auto.triggerType,
        isPublished: auto.status === 'active',
        children,
      };
    };

    const tree = await buildTree(automationId, []);

    // Flatten dependencies list
    const dependencies: any[] = [];
    const missing: string[] = [];
    const unpublished: any[] = [];

    const flatten = (node: any) => {
      if (!node) return;
      if (node.missing) {
        missing.push(node.id);
        return;
      }
      if (node.id !== automationId) {
        dependencies.push({
          id: node.id,
          name: node.name,
          status: node.status,
          triggerType: node.triggerType,
          isPublished: node.isPublished,
        });
        if (!node.isPublished) {
          unpublished.push({ id: node.id, name: node.name, status: node.status });
        }
      }
      if (Array.isArray(node.children)) {
        for (const c of node.children) {
          flatten(c.automation);
        }
      }
    };

    flatten(tree);

    return {
      tree,
      dependencies,
      hasCircularDependency: circularDetected,
      cyclePath,
      missingDependencies: missing,
      unpublishedDependencies: unpublished,
    };
  }

  /**
   * Executes an automation manually or on behalf of a contact
   */
  async executeManual(
    workspaceId: string,
    automationId: string,
    payload: {
      contactIgsid?: string;
      contactId?: string;
      variables?: Record<string, any>;
      parentExecutionId?: string;
      executionMode?: 'wait' | 'independent';
    } = {}
  ) {
    const automation = await Automation.findOne({
      _id: automationId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      isTrash: { $ne: true },
    });

    if (!automation) throw new NotFoundError('Automation not found');

    // Find contact if provided or fallback to first contact in workspace
    let contact = null;
    if (payload.contactId) {
      contact = await Contact.findOne({
        _id: payload.contactId,
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      });
    } else if (payload.contactIgsid) {
      contact = await Contact.findOne({
        instagramScopedId: payload.contactIgsid,
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      });
    }

    if (!contact) {
      contact = await Contact.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      }).sort({ updatedAt: -1 });
    }

    const contactIgsid = contact?.instagramScopedId || payload.contactIgsid || 'test_user_manual';
    const instagramAccountId =
      automation.instagramAccountId?.toString() ||
      contact?.instagramAccountId?.toString() ||
      (await InstagramAccount.findOne({ workspaceId: new mongoose.Types.ObjectId(workspaceId) }))?._id.toString();

    if (!instagramAccountId) {
      throw new BadRequestError('No connected Instagram account found to execute automation');
    }

    const eventData = {
      contactIgsid,
      contactId: contact?._id?.toString(),
      username: contact?.username || 'instagram_user',
      name: contact?.fullName || contact?.username || 'Instagram User',
      variables: payload.variables || {},
    };

    return this.executeAutomation(automation, instagramAccountId, eventData);
  }

  /**
   * Fetches an execution by ID with populated references
   */
  async getExecutionById(workspaceId: string, executionId: string) {
    const execution = await AutomationExecution.findOne({
      _id: executionId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    })
      .populate('automationId', 'name status triggerType')
      .populate('parentAutomationId', 'name status')
      .populate('childAutomationId', 'name status')
      .populate('parentExecutionId')
      .populate('childExecutionId')
      .populate('contactId', 'username fullName profilePictureUrl email phone');

    if (!execution) throw new NotFoundError('Execution record not found');
    return execution;
  }

  /**
   * Centralized helper to record media messages (image, video, audio, file) into CRM records
   */
  private async recordCrmMediaMessage(params: {
    workspaceId: string;
    instagramAccountId: string;
    recipientIgsid: string;
    username?: string;
    messageType: 'image' | 'video' | 'audio' | 'file' | 'text';
    text: string;
    attachment: {
      type: string;
      url: string;
      title?: string;
      duration?: number;
      size?: number;
    };
    mid?: string;
    success: boolean;
  }): Promise<void> {
    const {
      workspaceId,
      instagramAccountId,
      recipientIgsid,
      username,
      messageType,
      text,
      attachment,
      mid,
      success,
    } = params;

    if (!recipientIgsid || recipientIgsid === 'unknown') return;

    try {
      let contact = await Contact.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        instagramScopedId: recipientIgsid,
      });

      if (!contact) {
        contact = await Contact.create({
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
          instagramScopedId: recipientIgsid,
          username: username || `user_${recipientIgsid.slice(-6)}`,
          fullName: username || undefined,
          lastInteractionAt: new Date(),
          conversationCount: 1,
          tags: ['Instagram Lead', 'Automation Responder'],
        });
      }

      let conversation = await Conversation.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        participantIgsid: recipientIgsid,
      });

      const replyWindowExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const previewText = `[${messageType.toUpperCase()}] ${attachment.title || text || ''}`;

      if (!conversation) {
        conversation = await Conversation.create({
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
          contactId: contact._id,
          participantIgsid: recipientIgsid,
          status: 'open',
          lastMessagePreview: previewText,
          lastMessageAt: new Date(),
          lastMessageSender: 'user',
          unreadCount: 0,
          replyWindowExpiresAt,
        });
      } else {
        conversation.lastMessagePreview = previewText;
        conversation.lastMessageAt = new Date();
        conversation.lastMessageSender = 'user';
        conversation.replyWindowExpiresAt = replyWindowExpiresAt;
        await conversation.save();
      }

      const messageDoc = await Message.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        conversationId: conversation._id,
        contactId: contact._id,
        senderType: 'user',
        instagramMessageId: mid,
        messageType,
        text,
        attachments: attachment.url ? [attachment] : [],
        deliveryStatus: success ? 'delivered' : 'failed',
        sentAt: new Date(),
      });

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
    } catch (crmErr: any) {
      logger.error(`[Automation] Error updating CRM records for ${messageType} DM: ${crmErr.message}`);
    }
  }

  private async executeNode({
    node,
    automation,
    account,
    metaApiService,
    eventData,
    execution,
    startBlockIndex,
  }: {
    node: any;
    automation: IAutomation;
    account: any;
    metaApiService: MetaApiService | null;
    eventData: any;
    execution: any;
    startBlockIndex?: number;
  }): Promise<{ paused?: boolean; stopped?: boolean }> {
    const workspaceId = automation.workspaceId.toString();
    const instagramAccountId = account._id.toString();

    // 1. Instagram Send Message Node
    if (node.type === 'instagramNode') {
      const nodeData = node.data || {};
      let blocks: any[] = nodeData.contentBlocks || [];
      if (blocks.length === 0 && nodeData.messageText) {
        blocks = [
          {
            id: `block_default_${node.id}`,
            type: 'text',
            position: 0,
            text: nodeData.messageText,
            buttons: nodeData.buttons || [],
          },
        ];
      }

      const recipientIgsid = eventData.contactIgsid;
      const startIndex = typeof startBlockIndex === 'number' ? startBlockIndex : 0;

      for (let i = startIndex; i < blocks.length; i++) {
        const block = blocks[i];
        if (!block) continue;

        // A. Dynamic Request Block
        if (block.type === 'dynamic' || block.type === 'dynamic_request') {
          const dynConfig = block.dynamicRequest || block.config || {};
          if (dynConfig.url && String(dynConfig.url).trim() !== '') {
            logger.info(
              `[Automation] Executing Dynamic Request block ${i} for node ${node.id}: ${dynConfig.method || 'POST'} ${dynConfig.url}`
            );

            let contactDoc: any = null;
            if (recipientIgsid && recipientIgsid !== 'unknown') {
              contactDoc = await Contact.findOne({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                instagramScopedId: recipientIgsid,
              });
            }

            const contextVariables = dynamicRequestService.buildContactContext(contactDoc, {
              ...(eventData.variables || {}),
              ...(execution.collectedData || {}),
              recipient: recipientIgsid,
            });

            const reqRes = await dynamicRequestService.executeRequest({
              workspaceId,
              automationId: automation._id.toString(),
              nodeId: node.id,
              contactId: contactDoc?._id?.toString(),
              method: dynConfig.method || 'POST',
              url: dynConfig.url,
              headers: dynConfig.headers || [],
              bodyMode: dynConfig.bodyMode || 'fields',
              bodyFields: dynConfig.bodyFields || [],
              rawBody: dynConfig.rawBody || '',
              includeFullContactData: Boolean(dynConfig.includeFullContactData),
              queryParams: dynConfig.queryParams || [],
              responseMappings: dynConfig.responseMappings || [],
              timeout: dynConfig.timeout ? Number(dynConfig.timeout) : 30000,
              isTest: false,
              contextVariables,
            });

            execution.actionsExecuted.push({
              actionType: 'dynamic_request',
              status: reqRes.success ? 'success' : 'failed',
              output: {
                method: dynConfig.method,
                url: dynConfig.url,
                statusCode: reqRes.statusCode,
                executionTimeMs: reqRes.executionTimeMs,
                error: reqRes.error,
              },
            });

            if (reqRes.success) {
              if (reqRes.mappedVariables && Object.keys(reqRes.mappedVariables).length > 0) {
                if (!eventData.variables) eventData.variables = {};
                if (!execution.collectedData) execution.collectedData = {};
                Object.assign(eventData.variables, reqRes.mappedVariables);
                Object.assign(execution.collectedData, reqRes.mappedVariables);
              }
              if (contactDoc && reqRes.updatedCustomFields && Object.keys(reqRes.updatedCustomFields).length > 0) {
                if (!contactDoc.customFields) contactDoc.customFields = {};
                Object.assign(contactDoc.customFields, reqRes.updatedCustomFields);
                await contactDoc.save();
              }
            } else {
              logger.warn(`[Automation] Dynamic Request failed for node ${node.id}: ${reqRes.error || reqRes.statusText}`);
              const edges = (automation.edges || (automation as any).workflowData?.edges || []) as any[];
              const nodes = (automation.nodes || (automation as any).workflowData?.nodes || []) as any[];
              const fallbackEdges = edges.filter(
                (e: any) => e.source === node.id && (e.sourceHandle === 'output_fallback' || e.sourceHandle === 'fallback')
              );

              if (fallbackEdges.length > 0) {
                logger.info(`[Automation] Triggering fallback step from node ${node.id} to ${fallbackEdges.length} node(s)`);
                for (const fbEdge of fallbackEdges) {
                  const fbNode = nodes.find((n: any) => n.id === fbEdge.target);
                  if (fbNode && fbNode.id !== node.id) {
                    await this.executeNode({
                      node: fbNode,
                      automation,
                      account,
                      metaApiService,
                      eventData,
                      execution,
                    });
                  }
                }
                return { paused: false, branched: true } as any;
              }
            }
          }
        }

        // B. Delay Content Block (Pause execution and schedule resume)
        else if (block.type === 'delay') {
          const delayUnit = block.config?.delayUnit || block.delayUnit || 'seconds';
          const delayVal = Number(block.config?.delayValue || block.delayValue || block.delaySeconds || 3);
          let delaySeconds = delayVal;
          if (delayUnit === 'minutes') delaySeconds = delayVal * 60;
          else if (delayUnit === 'hours') delaySeconds = delayVal * 3600;
          if (delaySeconds <= 0) delaySeconds = 3;

          logger.info(
            `[Automation] Executing Delay block at position ${i} for node ${node.id}: waiting ${delaySeconds}s (${delayVal} ${delayUnit})`
          );

          execution.actionsExecuted.push({
            actionType: 'delay',
            status: 'success',
            output: { delaySeconds, delayUnit, delayValue: delayVal },
          });

          await delaySchedulerService.scheduleDelay({
            executionId: execution._id.toString(),
            automationId: automation._id.toString(),
            nodeId: node.id,
            blockIndex: i,
            delaySeconds,
            contactId: execution.contactId?.toString(),
            contactIgsid: recipientIgsid,
            workspaceId,
            instagramAccountId,
            eventData,
          });

          return { paused: true };
        }

        // C. Image Content Block
        else if (block.type === 'image') {
          if (recipientIgsid && recipientIgsid !== 'unknown') {
            const rawCards: any[] =
              block.cards ||
              block.config?.cards ||
              (block.mediaUrl ? [{ imageUrl: block.mediaUrl }] : []);
            
            const validCards = rawCards.filter((c: any) => c && c.imageUrl && c.imageUrl.trim() !== '');

            for (const card of validCards) {
              let fullImageUrl = card.imageUrl.trim();
              if (fullImageUrl.startsWith('/uploads/')) {
                const base = env.BACKEND_URL || 'http://localhost:5000';
                fullImageUrl = `${base.replace(/\/$/, '')}${fullImageUrl}`;
              }

              logger.info(`[Automation] Sending image message from node ${node.id} to ${recipientIgsid}: ${fullImageUrl}`);
              let imgSendSuccess = false;
              let imgSentMid: string | undefined;

              if (metaApiService) {
                try {
                  const imgRes = await metaApiService.sendImageMessage(
                    account.instagramAccountId,
                    recipientIgsid,
                    fullImageUrl
                  );
                  imgSendSuccess = true;
                  imgSentMid = imgRes.message_id;
                  logger.info(`[Automation] Image DM successfully sent via IGSID: ${imgSentMid}`);
                } catch (imgErr: any) {
                  logger.error(`[Automation] Image DM sending failed: ${imgErr.message}`);
                  execution.actionsExecuted.push({
                    actionType: 'send_image',
                    status: 'failed',
                    error: imgErr.message,
                  });
                }
              } else {
                imgSendSuccess = true;
                imgSentMid = `mid_mock_img_${Date.now()}`;
              }

              execution.actionsExecuted.push({
                actionType: 'send_image',
                status: imgSendSuccess ? 'success' : 'failed',
                output: {
                  recipient: recipientIgsid,
                  imageUrl: fullImageUrl,
                  title: card.title,
                  mid: imgSentMid,
                },
              });

              await this.recordCrmMediaMessage({
                workspaceId,
                instagramAccountId,
                recipientIgsid,
                username: eventData.contactUsername,
                messageType: 'image',
                text: card.title || card.subtitle || '[Image]',
                attachment: {
                  type: 'image',
                  url: fullImageUrl,
                  title: card.title,
                },
                mid: imgSentMid,
                success: imgSendSuccess,
              });

              // Optional card caption/buttons
              let captionText = '';
              if (card.title) captionText += card.title;
              if (card.subtitle) captionText += (captionText ? '\n' : '') + card.subtitle;
              if (card.cardUrl && card.cardUrl.trim() !== '') captionText += (captionText ? '\n' : '') + card.cardUrl;
              if (Array.isArray(card.buttons) && card.buttons.length > 0) {
                for (const btn of card.buttons) {
                  if (btn.title && btn.url && btn.url.trim() !== '' && btn.url !== 'https://') {
                    captionText += `\n\n${btn.title}: ${btn.url}`;
                  }
                }
              }

              if (captionText.trim() && metaApiService) {
                try {
                  await metaApiService.sendDirectMessage(
                    account.instagramAccountId,
                    recipientIgsid,
                    captionText
                  );
                } catch (capErr: any) {
                  logger.warn(`[Automation] Caption DM sending failed: ${capErr.message}`);
                }
              }
            }
          }
        }

        // D. PDF Content Block
        else if (block.type === 'pdf') {
          const fileUrl = block.fileUrl || block.config?.fileUrl || block.mediaUrl;
          const fileName = block.fileName || block.config?.fileName || 'Document.pdf';
          const fileSize = block.fileSize || block.config?.fileSize;

          if (fileUrl && recipientIgsid && recipientIgsid !== 'unknown') {
            let fullPdfUrl = fileUrl.trim();
            if (fullPdfUrl.startsWith('/uploads/')) {
              const base = env.BACKEND_URL || 'http://localhost:5000';
              fullPdfUrl = `${base.replace(/\/$/, '')}${fullPdfUrl}`;
            }

            let sizeFormatted = '';
            if (typeof fileSize === 'number' && fileSize > 0) {
              sizeFormatted = fileSize > 1024 * 1024
                ? `${(fileSize / (1024 * 1024)).toFixed(1)} MB`
                : `${Math.round(fileSize / 1024)} KB`;
            }

            const downloadMessage = `📄 ${fileName}${sizeFormatted ? ` (${sizeFormatted})` : ''}\n\nDownload: ${fullPdfUrl}`;
            logger.info(`[Automation] Sending PDF block from node ${node.id} to ${recipientIgsid}: ${fileName}`);

            let pdfSendSuccess = false;
            let pdfSentMid: string | undefined;

            if (metaApiService) {
              try {
                const dmRes = await metaApiService.sendDirectMessage(
                  account.instagramAccountId,
                  recipientIgsid,
                  downloadMessage
                );
                pdfSendSuccess = true;
                pdfSentMid = dmRes.message_id;
                logger.info(`[Automation] PDF download DM successfully sent: ${pdfSentMid}`);
              } catch (pdfErr: any) {
                logger.error(`[Automation] PDF DM sending failed: ${pdfErr.message}`);
              }
            } else {
              pdfSendSuccess = true;
              pdfSentMid = `mid_mock_pdf_${Date.now()}`;
            }

            execution.actionsExecuted.push({
              actionType: 'send_pdf',
              status: pdfSendSuccess ? 'success' : 'failed',
              output: { recipient: recipientIgsid, fileUrl: fullPdfUrl, fileName, mid: pdfSentMid },
            });

            await this.recordCrmMediaMessage({
              workspaceId,
              instagramAccountId,
              recipientIgsid,
              username: eventData.contactUsername,
              messageType: 'file',
              text: downloadMessage,
              attachment: {
                type: 'file',
                url: fullPdfUrl,
                title: fileName,
                size: fileSize,
              },
              mid: pdfSentMid,
              success: pdfSendSuccess,
            });
          }
        }

        // E. Audio Content Block
        else if (block.type === 'audio') {
          const audioUrl = block.fileUrl || block.config?.fileUrl || block.mediaUrl;
          const fileName = block.fileName || block.config?.fileName || 'audio.mp3';

          if (audioUrl && recipientIgsid && recipientIgsid !== 'unknown') {
            let fullAudioUrl = audioUrl.trim();
            if (fullAudioUrl.startsWith('/uploads/')) {
              const base = env.BACKEND_URL || 'http://localhost:5000';
              fullAudioUrl = `${base.replace(/\/$/, '')}${fullAudioUrl}`;
            }

            logger.info(`[Automation] Sending audio block from node ${node.id} to ${recipientIgsid}: ${fullAudioUrl}`);
            let audioSendSuccess = false;
            let audioSentMid: string | undefined;

            if (metaApiService) {
              try {
                const audioRes = await metaApiService.sendAudioMessage(
                  account.instagramAccountId,
                  recipientIgsid,
                  fullAudioUrl
                );
                audioSendSuccess = true;
                audioSentMid = audioRes.message_id;
                logger.info(`[Automation] Audio DM sent natively via Meta API: ${audioSentMid}`);
              } catch (audioErr: any) {
                logger.warn(
                  `[Automation] Native audio message failed (${audioErr.message}), falling back to secure direct link message`
                );
                try {
                  const fallbackRes = await metaApiService.sendDirectMessage(
                    account.instagramAccountId,
                    recipientIgsid,
                    `🎵 ${fileName}\n\nListen: ${fullAudioUrl}`
                  );
                  audioSendSuccess = true;
                  audioSentMid = fallbackRes.message_id;
                } catch (fbErr: any) {
                  logger.error(`[Automation] Audio fallback link failed: ${fbErr.message}`);
                }
              }
            } else {
              audioSendSuccess = true;
              audioSentMid = `mid_mock_audio_${Date.now()}`;
            }

            execution.actionsExecuted.push({
              actionType: 'send_audio',
              status: audioSendSuccess ? 'success' : 'failed',
              output: { recipient: recipientIgsid, audioUrl: fullAudioUrl, mid: audioSentMid },
            });

            await this.recordCrmMediaMessage({
              workspaceId,
              instagramAccountId,
              recipientIgsid,
              username: eventData.contactUsername,
              messageType: 'audio',
              text: `[Audio] ${fileName}`,
              attachment: {
                type: 'audio',
                url: fullAudioUrl,
                title: fileName,
                duration: block.duration,
              },
              mid: audioSentMid,
              success: audioSendSuccess,
            });
          }
        }

        // F. Video Content Block
        else if (block.type === 'video') {
          const videoUrl = block.fileUrl || block.config?.fileUrl || block.mediaUrl;
          const fileName = block.fileName || block.config?.fileName || 'video.mp4';

          if (videoUrl && recipientIgsid && recipientIgsid !== 'unknown') {
            let fullVideoUrl = videoUrl.trim();
            if (fullVideoUrl.startsWith('/uploads/')) {
              const base = env.BACKEND_URL || 'http://localhost:5000';
              fullVideoUrl = `${base.replace(/\/$/, '')}${fullVideoUrl}`;
            }

            logger.info(`[Automation] Sending video block from node ${node.id} to ${recipientIgsid}: ${fullVideoUrl}`);
            let videoSendSuccess = false;
            let videoSentMid: string | undefined;

            if (metaApiService) {
              try {
                const vidRes = await metaApiService.sendVideoMessage(
                  account.instagramAccountId,
                  recipientIgsid,
                  fullVideoUrl
                );
                videoSendSuccess = true;
                videoSentMid = vidRes.message_id;
                logger.info(`[Automation] Video DM sent natively via Meta API: ${videoSentMid}`);
              } catch (vidErr: any) {
                logger.warn(
                  `[Automation] Native video message failed (${vidErr.message}), falling back to secure direct link message`
                );
                try {
                  const fallbackRes = await metaApiService.sendDirectMessage(
                    account.instagramAccountId,
                    recipientIgsid,
                    `🎬 ${fileName}\n\nWatch: ${fullVideoUrl}`
                  );
                  videoSendSuccess = true;
                  videoSentMid = fallbackRes.message_id;
                } catch (fbErr: any) {
                  logger.error(`[Automation] Video fallback link failed: ${fbErr.message}`);
                }
              }
            } else {
              videoSendSuccess = true;
              videoSentMid = `mid_mock_video_${Date.now()}`;
            }

            execution.actionsExecuted.push({
              actionType: 'send_video',
              status: videoSendSuccess ? 'success' : 'failed',
              output: { recipient: recipientIgsid, videoUrl: fullVideoUrl, mid: videoSentMid },
            });

            await this.recordCrmMediaMessage({
              workspaceId,
              instagramAccountId,
              recipientIgsid,
              username: eventData.contactUsername,
              messageType: 'video',
              text: `[Video] ${fileName}`,
              attachment: {
                type: 'video',
                url: fullVideoUrl,
                title: fileName,
                duration: block.duration,
              },
              mid: videoSentMid,
              success: videoSendSuccess,
            });
          }
        }

        // G. Text & Data Collection Block
        else if (block.type === 'text' || block.type === 'data_collection') {
          const hasReply = Boolean(block.hasReply || block.config?.hasReply || block.type === 'data_collection');
          let messageText = block.text || block.config?.question || nodeData.messageText || '';

          // Append clickable button links if defined on this block or node
          const btnList = block.buttons || (i === 0 ? nodeData.buttons : []) || [];
          if (Array.isArray(btnList) && btnList.length > 0) {
            for (const btn of btnList) {
              if (btn.title && btn.url && btn.url.trim() !== '' && btn.url !== 'https://') {
                messageText += `\n\n${btn.title}: ${btn.url}`;
              }
            }
          }

          // Variable substitution
          const variablesMap = {
            ...(eventData.variables || {}),
            ...(execution.collectedData || {}),
            username: eventData.contactUsername || '',
            name: eventData.contactUsername || '',
          };
          messageText = this.replaceVariables(messageText, variablesMap);

          if (messageText.trim()) {
            logger.info(
              `[Automation] Sending text block ${i} from node ${node.id} to recipient ${recipientIgsid || 'unknown'}`
            );

            let sendSuccess = false;
            let sentMid: string | undefined;

            if (metaApiService) {
              if (eventData.commentId && i === 0) {
                try {
                  const res = await metaApiService.sendPrivateReplyToComment(
                    account.instagramAccountId,
                    eventData.commentId,
                    messageText
                  );
                  sendSuccess = true;
                  sentMid = res.message_id;
                  logger.info(`[Automation] Private reply DM successfully sent via comment_id: ${sentMid}`);
                } catch (privErr: any) {
                  logger.warn(`[Automation] Private reply failed: ${privErr.message}, trying DM`);
                }
              }

              if (!sendSuccess && recipientIgsid && recipientIgsid !== 'unknown') {
                try {
                  let quickReplies: Array<{ title: string; payload: string }> | undefined;
                  if (hasReply) {
                    const dcConfig = block.config || {};
                    const replyType = dcConfig.replyType || 'Text';
                    if (
                      (replyType === 'Multiple Choice' || replyType === 'multiple_choice') &&
                      dcConfig.options &&
                      dcConfig.options.length > 0
                    ) {
                      const qrList: Array<{ title: string; payload: string }> = dcConfig.options.map((opt: any) => ({
                        title: opt.label,
                        payload: opt.id || opt.label,
                      }));
                      if (dcConfig.skipButtonText) {
                        qrList.push({ title: dcConfig.skipButtonText, payload: '__skip__' });
                      }
                      quickReplies = qrList;
                    } else {
                      const qrList: Array<{ title: string; payload: string }> = [];
                      if ((replyType === 'Date' || replyType === 'Date and time') && dcConfig.buttonText) {
                        qrList.push({ title: dcConfig.buttonText, payload: '__select_date__' });
                      }
                      if (dcConfig.skipButtonText) {
                        qrList.push({ title: dcConfig.skipButtonText, payload: '__skip__' });
                      }
                      if (qrList.length > 0) quickReplies = qrList;
                    }
                  }

                  const dmRes = await metaApiService.sendDirectMessage(
                    account.instagramAccountId,
                    recipientIgsid,
                    messageText,
                    quickReplies
                  );
                  sendSuccess = true;
                  sentMid = dmRes.message_id;
                } catch (dmErr: any) {
                  logger.error(`[Automation] Text DM failed: ${dmErr.message}`);
                }
              }
            } else {
              sendSuccess = true;
              sentMid = `mid_mock_auto_${Date.now()}`;
            }

            execution.actionsExecuted.push({
              actionType: 'send_dm',
              status: sendSuccess ? 'success' : 'failed',
              output: { recipient: recipientIgsid, messageText, mid: sentMid },
            });

            await this.recordCrmMediaMessage({
              workspaceId,
              instagramAccountId,
              recipientIgsid,
              username: eventData.contactUsername,
              messageType: 'text',
              text: messageText,
              attachment: { type: 'text', url: '', title: '' },
              mid: sentMid,
              success: sendSuccess,
            });

            // If Data Collection reply is expected, pause execution
            if (hasReply) {
              const dcConfig = block.config || {};
              const expirationMinutes = Number(dcConfig.expirationMinutes) || 30;
              const expiresAt = new Date(Date.now() + expirationMinutes * 60 * 1000);
              const replyType = dcConfig.replyType || 'Text';

              execution.executionStatus = 'waiting_for_input';
              execution.contactIgsid = recipientIgsid;
              execution.pausedNodeId = node.id;
              execution.pausedStepData = {
                nodeId: node.id,
                blockId: block.id,
                blockIndex: i,
                replyType,
                question: messageText,
                saveToCustomField: dcConfig.saveToCustomField || 'contact_name',
                saveEmailToSystemField: dcConfig.saveEmailToSystemField !== undefined ? Boolean(dcConfig.saveEmailToSystemField) : true,
                emailOptIn: dcConfig.emailOptIn !== undefined ? Boolean(dcConfig.emailOptIn) : true,
                savePhoneAsWhatsAppId: dcConfig.savePhoneAsWhatsAppId !== undefined ? Boolean(dcConfig.savePhoneAsWhatsAppId) : true,
                savePhoneToSystemField: dcConfig.savePhoneToSystemField !== undefined ? Boolean(dcConfig.savePhoneToSystemField) : true,
                saveToSystemField: dcConfig.saveToSystemField !== undefined ? Boolean(dcConfig.saveToSystemField) : true,
                buttonText: dcConfig.buttonText,
                smsOptIn: Boolean(dcConfig.smsOptIn),
                allowFreeText: Boolean(dcConfig.allowFreeText),
                options: dcConfig.options || [],
                retryMessage: dcConfig.retryMessage,
                skipButtonText: dcConfig.skipButtonText || 'Skip',
                retryCount: Number(dcConfig.retryCount) || 3,
                retriesUsed: 0,
                expiresAt,
                automationId: automation._id.toString(),
                instagramAccountId,
                workspaceId,
              };

              await execution.save();
              logger.info(`[Automation] Data Collection paused on node ${node.id} at block ${i}`);
              return { paused: true };
            }
          }
        }
      }
    }

    // 2. Action Node (Tags, User Fields, Delete Contact, Set Bot Field)
    if (node.type === 'actionNode' || node.type === 'actions') {
      const actions = node.data?.actions || [];
      let contact = null;
      if (eventData.contactIgsid) {
        contact = await Contact.findOne({
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
          instagramScopedId: eventData.contactIgsid,
        });
      }

      for (const act of actions) {
        // A. Add Tag
        if (act.type === 'add_tag') {
          let tagsToAdd: string[] = [];
          if (Array.isArray(act.config?.tags)) {
            tagsToAdd = act.config.tags
              .map((t: any) => (typeof t === 'string' ? t : t?.name || t?.id))
              .filter(Boolean);
          } else if (Array.isArray(act.config?.tagNames)) {
            tagsToAdd = act.config.tagNames.filter(Boolean);
          } else if (Array.isArray(act.config?.tagIds)) {
            const tagDocs = await Tag.find({
              _id: { $in: act.config.tagIds },
              workspaceId: new mongoose.Types.ObjectId(workspaceId),
            });
            tagsToAdd = tagDocs.map((t) => t.name);
          } else if (act.config?.value || act.value) {
            tagsToAdd = [act.config?.value || act.value];
          } else if (act.config?.tag) {
            tagsToAdd = [act.config.tag];
          }

          tagsToAdd = tagsToAdd.map((t) => String(t).trim()).filter(Boolean);

          if (contact && tagsToAdd.length > 0) {
            try {
              contact = await contactService.addTagsToContact(
                workspaceId,
                contact._id.toString(),
                tagsToAdd
              );
              execution.actionsExecuted.push({
                actionType: 'add_tag',
                status: 'success',
                output: { tags: tagsToAdd },
              });
            } catch (tagErr: any) {
              logger.error(`[Automation] Error adding tags to contact: ${tagErr.message}`);
              execution.actionsExecuted.push({
                actionType: 'add_tag',
                status: 'failed',
                error: tagErr.message,
              });
            }
          }
        }

        // B. Remove Tag
        else if (act.type === 'remove_tag') {
          let tagsToRemove: string[] = [];
          if (Array.isArray(act.config?.tags)) {
            tagsToRemove = act.config.tags
              .map((t: any) => (typeof t === 'string' ? t : t?.name || t?.id))
              .filter(Boolean);
          } else if (Array.isArray(act.config?.tagNames)) {
            tagsToRemove = act.config.tagNames.filter(Boolean);
          } else if (Array.isArray(act.config?.tagIds)) {
            const tagDocs = await Tag.find({
              _id: { $in: act.config.tagIds },
              workspaceId: new mongoose.Types.ObjectId(workspaceId),
            });
            tagsToRemove = tagDocs.map((t) => t.name);
          } else if (act.config?.value || act.value) {
            tagsToRemove = [act.config?.value || act.value];
          } else if (act.config?.tag) {
            tagsToRemove = [act.config.tag];
          }

          tagsToRemove = tagsToRemove.map((t) => String(t).trim()).filter(Boolean);

          if (contact && tagsToRemove.length > 0) {
            try {
              contact = await contactService.removeTagsFromContact(
                workspaceId,
                contact._id.toString(),
                tagsToRemove
              );
              execution.actionsExecuted.push({
                actionType: 'remove_tag',
                status: 'success',
                output: { tags: tagsToRemove },
              });
            } catch (tagErr: any) {
              logger.error(`[Automation] Error removing tags from contact: ${tagErr.message}`);
              execution.actionsExecuted.push({
                actionType: 'remove_tag',
                status: 'failed',
                error: tagErr.message,
              });
            }
          }
        }

        // C. Set User Field
        else if (act.type === 'set_user_field') {
          const fieldId = act.config?.fieldId || act.config?.customFieldId;
          const fieldName = act.config?.fieldName || act.config?.name;
          let rawValue = act.config?.value !== undefined ? act.config.value : act.value;

          if (contact && (fieldId || fieldName)) {
            try {
              let fieldDoc = null;
              if (fieldId && mongoose.Types.ObjectId.isValid(fieldId)) {
                fieldDoc = await CustomField.findOne({
                  _id: fieldId,
                  workspaceId: new mongoose.Types.ObjectId(workspaceId),
                });
              }
              if (!fieldDoc && fieldName) {
                fieldDoc = await CustomField.findOne({
                  workspaceId: new mongoose.Types.ObjectId(workspaceId),
                  name: {
                    $regex: new RegExp(
                      `^${fieldName.trim().replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}$`,
                      'i'
                    ),
                  },
                });
              }

              const targetFieldName = fieldDoc ? fieldDoc.name : fieldName || 'Unknown Field';
              const targetType = fieldDoc ? fieldDoc.type : act.config?.fieldType || 'text';

              // Interpolate dynamic variables
              if (typeof rawValue === 'string') {
                const variablesMap: Record<string, any> = {
                  ...(eventData.variables || {}),
                  ...(execution.collectedData || {}),
                  'contact.first_name': contact.firstName || eventData.userName || '',
                  'contact.last_name': contact.lastName || '',
                  'contact.full_name': contact.fullName || contact.username || eventData.userName || '',
                  'contact.name': contact.fullName || contact.username || eventData.userName || '',
                  'contact.email': contact.email || '',
                  'contact.phone': contact.phone || '',
                  'contact.id': contact._id?.toString() || '',
                  'contact.username': contact.username || '',
                  username: eventData.contactUsername || contact.username || '',
                };

                for (const [vKey, vVal] of Object.entries(variablesMap)) {
                  rawValue = rawValue.replace(new RegExp(`{{\\s*${vKey}\\s*}}`, 'gi'), String(vVal));
                }
              }

              // Cast value according to field type
              let castedValue: any = rawValue;
              if (targetType === 'number') {
                const num = Number(rawValue);
                castedValue = !isNaN(num) ? num : 0;
              } else if (targetType === 'boolean') {
                castedValue =
                  rawValue === true || rawValue === 'true' || rawValue === 1 || rawValue === '1';
              } else if (targetType === 'date') {
                castedValue = rawValue ? new Date(rawValue).toISOString().split('T')[0] : '';
              } else if (targetType === 'datetime') {
                castedValue = rawValue ? new Date(rawValue).toISOString() : '';
              } else {
                castedValue = rawValue !== undefined && rawValue !== null ? String(rawValue) : '';
              }

              contact = await contactService.updateContactFields(
                workspaceId,
                contact._id.toString(),
                { [targetFieldName]: castedValue }
              );

              execution.actionsExecuted.push({
                actionType: 'set_user_field',
                status: 'success',
                output: { field: targetFieldName, value: castedValue },
              });
            } catch (fieldErr: any) {
              logger.error(`[Automation] Error setting user field: ${fieldErr.message}`);
              execution.actionsExecuted.push({
                actionType: 'set_user_field',
                status: 'failed',
                error: fieldErr.message,
              });
            }
          }
        }

        // D. Clear User Field
        else if (act.type === 'clear_user_field') {
          const fieldId = act.config?.fieldId || act.config?.customFieldId;
          const fieldName = act.config?.fieldName || act.config?.name;

          if (contact && (fieldId || fieldName)) {
            try {
              let fieldDoc = null;
              if (fieldId && mongoose.Types.ObjectId.isValid(fieldId)) {
                fieldDoc = await CustomField.findOne({
                  _id: fieldId,
                  workspaceId: new mongoose.Types.ObjectId(workspaceId),
                });
              }
              if (!fieldDoc && fieldName) {
                fieldDoc = await CustomField.findOne({
                  workspaceId: new mongoose.Types.ObjectId(workspaceId),
                  name: {
                    $regex: new RegExp(
                      `^${fieldName.trim().replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}$`,
                      'i'
                    ),
                  },
                });
              }

              const targetFieldName = fieldDoc ? fieldDoc.name : fieldName || 'Unknown Field';

              contact = await contactService.updateContactFields(
                workspaceId,
                contact._id.toString(),
                { [targetFieldName]: null }
              );

              execution.actionsExecuted.push({
                actionType: 'clear_user_field',
                status: 'success',
                output: { field: targetFieldName, cleared: true },
              });
            } catch (fieldErr: any) {
              logger.error(`[Automation] Error clearing user field: ${fieldErr.message}`);
              execution.actionsExecuted.push({
                actionType: 'clear_user_field',
                status: 'failed',
                error: fieldErr.message,
              });
            }
          }
        }

        // E. Delete Contact
        else if (act.type === 'delete_contact') {
          const isConfirmed = Boolean(act.config?.confirmed);
          if (!isConfirmed) {
            logger.warn(`[Automation] Delete Contact skipped: action confirmation is disabled in node ${node.id}`);
            execution.actionsExecuted.push({
              actionType: 'delete_contact',
              status: 'failed',
              error: 'Action not confirmed by user configuration',
            });
          } else if (contact) {
            // Enforce account & workspace isolation
            if (
              contact.workspaceId.toString() === workspaceId &&
              contact.instagramAccountId.toString() === instagramAccountId
            ) {
              try {
                const deletedContactId = contact._id.toString();
                await contactService.deleteContact(workspaceId, deletedContactId);

                execution.actionsExecuted.push({
                  actionType: 'delete_contact',
                  status: 'success',
                  output: { deletedContactId, igsid: eventData.contactIgsid },
                });

                logger.info(
                  `[Automation] Contact ${deletedContactId} permanently deleted via Action node. Halting further workflow execution.`
                );
                return { contactDeleted: true, stopped: true } as any;
              } catch (delErr: any) {
                logger.error(`[Automation] Error deleting contact: ${delErr.message}`);
                execution.actionsExecuted.push({
                  actionType: 'delete_contact',
                  status: 'failed',
                  error: delErr.message,
                });
              }
            } else {
              execution.actionsExecuted.push({
                actionType: 'delete_contact',
                status: 'failed',
                error: 'Cross-account or unauthorized contact deletion attempt',
              });
            }
          }
        }

        // F. Set Bot Field action
        else if (act.type === 'set_bot_field') {
          const config = act.config || {};
          const botFieldId = config.botFieldId;
          const rawValue = config.value !== undefined ? config.value : act.value;

          if (botFieldId) {
            try {
              const botResult = await botFieldService.executeSetBotField({
                workspaceId,
                automationId: automation._id.toString(),
                nodeId: node.id,
                actionId: act.id,
                contactId: contact?._id?.toString(),
                contactIgsid: eventData.contactIgsid,
                botFieldId,
                value: rawValue,
                context: {
                  contact: contact
                    ? contact.toObject
                      ? contact.toObject()
                      : contact
                    : {
                        firstName: eventData.userName,
                        username: eventData.userName,
                        instagramScopedId: eventData.contactIgsid,
                      },
                  trigger: eventData,
                  variables: execution.collectedData || {},
                },
              });

              execution.actionsExecuted.push({
                actionType: 'set_bot_field',
                status: botResult.success ? 'success' : 'failed',
                output: botResult,
                error: botResult.errorMessage,
              });
            } catch (botErr: any) {
              logger.error(
                `[Automation] Error executing Set Bot Field in node ${node.id}: ${botErr.message}`
              );
              execution.actionsExecuted.push({
                actionType: 'set_bot_field',
                status: 'failed',
                error: botErr.message,
              });
            }
          }
        }

        // G. Make External Request
        else if (act.type === 'make_external_request') {
          const reqConfig = act.config?.dynamicRequest || act.config || {};
          const method = reqConfig.method || 'POST';
          const url = reqConfig.url;

          if (!url) {
            logger.warn(`[Automation] Make External Request skipped in node ${node.id}: no URL configured`);
            execution.actionsExecuted.push({
              actionType: 'make_external_request',
              status: 'failed',
              error: 'No request URL configured',
            });
          } else {
            try {
              let contactDoc = null;
              if (contact && contact._id) {
                contactDoc = await Contact.findById(contact._id);
              }
              const contextVariables = dynamicRequestService.buildContactContext(contactDoc, {
                event: eventData,
                collectedData: execution.collectedData || {},
                variables: eventData.variables || {},
              });

              const reqRes = await dynamicRequestService.executeRequest({
                workspaceId,
                automationId: automation._id.toString(),
                nodeId: node.id,
                contactId: contact?._id?.toString(),
                method,
                url,
                headers: reqConfig.headers || [],
                bodyMode: reqConfig.bodyMode || 'fields',
                bodyFields: reqConfig.bodyFields || [],
                rawBody: reqConfig.rawBody || '',
                includeFullContactData: Boolean(reqConfig.includeFullContactData),
                queryParams: reqConfig.queryParams || [],
                responseMappings: reqConfig.responseMappings || [],
                timeout: reqConfig.timeout || 30000,
                isTest: false,
                contextVariables,
              });

              if (reqRes.mappedVariables) {
                if (!execution.collectedData) execution.collectedData = {};
                Object.assign(execution.collectedData, reqRes.mappedVariables);
              }

              execution.actionsExecuted.push({
                actionType: 'make_external_request',
                status: reqRes.success ? 'success' : 'failed',
                output: {
                  statusCode: reqRes.statusCode,
                  statusText: reqRes.statusText,
                  executionTimeMs: reqRes.executionTimeMs,
                  mappedVariables: reqRes.mappedVariables,
                },
                error: reqRes.error,
              });
            } catch (extErr: any) {
              logger.error(
                `[Automation] Make External Request failed in node ${node.id}: ${extErr.message}`
              );
              execution.actionsExecuted.push({
                actionType: 'make_external_request',
                status: 'failed',
                error: extErr.message,
              });
            }
          }
        }

        // H. Log Conversion Event
        else if (act.type === 'log_conversion_event') {
          const conf = act.config || {};
          const eventName = conf.eventName;

          if (!eventName) {
            logger.warn(`[Automation] Log Conversion Event skipped in node ${node.id}: no event name selected`);
            execution.actionsExecuted.push({
              actionType: 'log_conversion_event',
              status: 'failed',
              error: 'Please select Conversion Event',
            });
          } else {
            try {
              const result = await conversionEventService.logConversionEvent({
                workspaceId,
                automationId: automation._id.toString(),
                nodeId: node.id,
                instagramAccountId,
                contactId: contact?._id?.toString(),
                contactIgsid: eventData.contactIgsid,
                eventName,
                eventId: conf.eventId,
                eventValue: conf.eventValue,
                currency: conf.currency || 'USD',
                customData: conf.customData || {},
                context: {
                  contact: contact
                    ? contact.toObject
                      ? contact.toObject()
                      : contact
                    : {
                        firstName: eventData.userName,
                        username: eventData.userName,
                        instagramScopedId: eventData.contactIgsid,
                      },
                  trigger: eventData,
                  variables: execution.collectedData || {},
                },
              });

              execution.actionsExecuted.push({
                actionType: 'log_conversion_event',
                status: 'success',
                output: result,
              });
            } catch (convErr: any) {
              logger.error(
                `[Automation] Log Conversion Event failed in node ${node.id}: ${convErr.message}`
              );
              execution.actionsExecuted.push({
                actionType: 'log_conversion_event',
                status: 'failed',
                error: convErr.message,
              });
            }
          }
        }

        // I. Pause All Automations
        else if (act.type === 'pause_all_automations') {
          const conf = act.config || {};
          const pauseDuration = conf.pauseDuration || conf.duration || '1_hour';

          try {
            const pauseRes = await automationPauseService.pauseAllAutomations({
              workspaceId,
              userId: (automation as any).userId?.toString?.() || (automation as any).createdBy?.toString?.(),
              instagramAccountId,
              automationId: automation._id.toString(),
              pauseDuration,
              source: `workflow_action_${node.id}`,
            });

            execution.actionsExecuted.push({
              actionType: 'pause_all_automations',
              status: 'success',
              output: pauseRes,
            });
          } catch (pauseErr: any) {
            logger.error(
              `[Automation] Pause All Automations failed in node ${node.id}: ${pauseErr.message}`
            );
            execution.actionsExecuted.push({
              actionType: 'pause_all_automations',
              status: 'failed',
              error: pauseErr.message,
            });
          }
        }

        // J. Mark Conversation as Open
        else if (act.type === 'mark_conversation_open' || act.type === 'mark_open') {
          try {
            let conv = null;
            if (eventData.contactIgsid) {
              conv = await Conversation.findOne({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                participantIgsid: eventData.contactIgsid,
              });
            } else if (contact && contact._id) {
              conv = await Conversation.findOne({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                contactId: contact._id,
              });
            }

            if (!conv && contact && contact._id) {
              conv = await Conversation.create({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                contactId: contact._id,
                participantIgsid: eventData.contactIgsid || (contact as any).instagramScopedId || 'unknown',
                status: 'open',
                lastMessageAt: new Date(),
                lastMessageSender: 'contact',
                unreadCount: 0,
              });
            }

            if (conv) {
              conv.status = 'open';
              conv.updatedAt = new Date();
              await conv.save();

              socketService.emitToWorkspace(workspaceId, 'conversation:updated', conv);

              execution.actionsExecuted.push({
                actionType: 'mark_conversation_open',
                status: 'success',
                output: { conversationId: conv._id.toString(), status: 'open' },
              });
              logger.info(`[Automation] Conversation ${conv._id} marked as OPEN for contact ${contact?._id || 'unknown'}`);
            } else {
              execution.actionsExecuted.push({
                actionType: 'mark_conversation_open',
                status: 'failed',
                error: 'No conversation found for contact',
              });
            }
          } catch (openErr: any) {
            logger.error(`[Automation] Error marking conversation open: ${openErr.message}`);
            execution.actionsExecuted.push({
              actionType: 'mark_conversation_open',
              status: 'failed',
              error: openErr.message,
            });
          }
        }

        // K. Mark Conversation as Closed
        else if (act.type === 'mark_conversation_closed' || act.type === 'mark_done') {
          try {
            let conv = null;
            if (eventData.contactIgsid) {
              conv = await Conversation.findOne({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                participantIgsid: eventData.contactIgsid,
              });
            } else if (contact && contact._id) {
              conv = await Conversation.findOne({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                contactId: contact._id,
              });
            }

            if (conv) {
              conv.status = 'resolved';
              conv.updatedAt = new Date();
              await conv.save();

              socketService.emitToWorkspace(workspaceId, 'conversation:updated', conv);

              execution.actionsExecuted.push({
                actionType: 'mark_conversation_closed',
                status: 'success',
                output: { conversationId: conv._id.toString(), status: 'resolved' },
              });
              logger.info(`[Automation] Conversation ${conv._id} marked as CLOSED/RESOLVED for contact ${contact?._id || 'unknown'}`);
            } else {
              execution.actionsExecuted.push({
                actionType: 'mark_conversation_closed',
                status: 'failed',
                error: 'No conversation found to close',
              });
            }
          } catch (closeErr: any) {
            logger.error(`[Automation] Error marking conversation closed: ${closeErr.message}`);
            execution.actionsExecuted.push({
              actionType: 'mark_conversation_closed',
              status: 'failed',
              error: closeErr.message,
            });
          }
        }

        // L. Assign Conversation
        else if (act.type === 'assign_conversation' || act.type === 'assign_agent') {
          const conf = act.config || {};
          const assignedTo = conf.assignedTo || conf.agentId || conf.userId;
          const assignedGroup = conf.assignedGroup || conf.groupId;
          const assigneeName = conf.assigneeName || conf.agentName;

          try {
            let conv = null;
            if (eventData.contactIgsid) {
              conv = await Conversation.findOne({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                participantIgsid: eventData.contactIgsid,
              });
            } else if (contact && contact._id) {
              conv = await Conversation.findOne({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                contactId: contact._id,
              });
            }

            if (!conv && contact && contact._id) {
              conv = await Conversation.create({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                contactId: contact._id,
                participantIgsid: eventData.contactIgsid || (contact as any).instagramScopedId || 'unknown',
                status: 'open',
                lastMessageAt: new Date(),
                lastMessageSender: 'contact',
                unreadCount: 0,
              });
            }

            if (!conv) {
              execution.actionsExecuted.push({
                actionType: 'assign_conversation',
                status: 'failed',
                error: 'No conversation found to assign',
              });
            } else {
              // Validate assigned user belongs to this workspace
              let validUserId: mongoose.Types.ObjectId | undefined = undefined;
              if (assignedTo && mongoose.Types.ObjectId.isValid(assignedTo)) {
                const membership = await WorkspaceMember.findOne({
                  workspaceId: new mongoose.Types.ObjectId(workspaceId),
                  userId: new mongoose.Types.ObjectId(assignedTo),
                  status: 'active',
                });
                if (membership) {
                  validUserId = new mongoose.Types.ObjectId(assignedTo);
                } else {
                  logger.warn(`[Automation] Assigned user ${assignedTo} is not an active member of workspace ${workspaceId}`);
                }
              }

              conv.assignedTo = validUserId;
              if (assignedGroup) {
                (conv as any).assignedGroup = assignedGroup;
              }
              conv.updatedAt = new Date();
              await conv.save();

              socketService.emitToWorkspace(workspaceId, 'conversation:updated', conv);

              execution.actionsExecuted.push({
                actionType: 'assign_conversation',
                status: 'success',
                output: {
                  conversationId: conv._id.toString(),
                  assignedTo: validUserId ? validUserId.toString() : null,
                  assigneeName: assigneeName || 'Assigned Agent',
                },
              });
              logger.info(`[Automation] Conversation ${conv._id} assigned to ${validUserId || assignedGroup || 'unassigned'}`);
            }
          } catch (assignErr: any) {
            logger.error(`[Automation] Error assigning conversation: ${assignErr.message}`);
            execution.actionsExecuted.push({
              actionType: 'assign_conversation',
              status: 'failed',
              error: assignErr.message,
            });
          }
        }

        // M. Notify Assignees
        else if (act.type === 'notify_assignees') {
          const conf = act.config || {};
          let rawMessage = conf.notificationText || conf.message || 'New activity in Instagram conversation';
          const wholeTeam = Boolean(conf.wholeTeam);
          const rawRecipients: string[] = Array.isArray(conf.recipients) ? conf.recipients : [];
          const viewInInbox = conf.viewInInbox !== false; // default true

          try {
            // Find conversation for contact link
            let conv = null;
            if (eventData.contactIgsid) {
              conv = await Conversation.findOne({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                participantIgsid: eventData.contactIgsid,
              });
            } else if (contact && contact._id) {
              conv = await Conversation.findOne({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
                contactId: contact._id,
              });
            }

            // Resolve dynamic variables in message text
            const variablesMap: Record<string, any> = {
              ...(eventData.variables || {}),
              ...(execution.collectedData || {}),
              'Full Name': contact?.fullName || contact?.username || eventData.userName || 'Someone',
              'contact.full_name': contact?.fullName || contact?.username || eventData.userName || '',
              'contact.name': contact?.fullName || contact?.username || eventData.userName || '',
              'contact.first_name': contact?.firstName || eventData.userName || '',
              'contact.last_name': contact?.lastName || '',
              'contact.email': contact?.email || '',
              'contact.phone': contact?.phone || '',
              'contact.id': contact?._id?.toString() || '',
              'contact.username': contact?.username || eventData.contactUsername || '',
            };

            for (const [vKey, vVal] of Object.entries(variablesMap)) {
              rawMessage = rawMessage.replace(new RegExp(`{{\\s*${vKey}\\s*}}`, 'gi'), String(vVal));
              rawMessage = rawMessage.replace(new RegExp(`\\b${vKey}\\b`, 'g'), String(vVal));
            }

            // Find eligible recipient user IDs in workspace
            let recipientUserIds: mongoose.Types.ObjectId[] = [];
            if (wholeTeam) {
              const allMembers = await WorkspaceMember.find({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                status: 'active',
              }).select('userId');
              recipientUserIds = allMembers.map((m) => m.userId).filter(Boolean);
            } else if (rawRecipients.length > 0) {
              const validMembers = await WorkspaceMember.find({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                userId: { $in: rawRecipients },
                status: 'active',
              }).select('userId');
              recipientUserIds = validMembers.map((m) => m.userId).filter(Boolean);
            }

            // Deduplicate recipient user IDs
            const uniqueRecipients = Array.from(new Set(recipientUserIds.map((id) => id.toString()))).map(
              (idStr) => new mongoose.Types.ObjectId(idStr)
            );

            const inboxLink = viewInInbox && conv ? `/inbox?conversationId=${conv._id}` : undefined;

            // Create notification records & emit in real time
            for (const rId of uniqueRecipients) {
              const notification = await Notification.create({
                workspaceId: new mongoose.Types.ObjectId(workspaceId),
                userId: rId,
                type: 'inbox_activity',
                title: 'New Instagram Activity',
                message: rawMessage,
                link: inboxLink,
                isRead: false,
              });

              socketService.emitToUser(rId.toString(), 'notification:new', notification);
            }

            socketService.emitToWorkspace(workspaceId, 'notification:new', {
              workspaceId,
              title: 'New Instagram Activity',
              message: rawMessage,
              link: inboxLink,
            });

            execution.actionsExecuted.push({
              actionType: 'notify_assignees',
              status: 'success',
              output: {
                recipientCount: uniqueRecipients.length,
                message: rawMessage,
                viewInInbox: Boolean(viewInInbox),
                link: inboxLink,
              },
            });
            logger.info(`[Automation] Notified ${uniqueRecipients.length} assignees for node ${node.id}`);
          } catch (notifErr: any) {
            logger.error(`[Automation] Error notifying assignees: ${notifErr.message}`);
            execution.actionsExecuted.push({
              actionType: 'notify_assignees',
              status: 'failed',
              error: notifErr.message,
            });
          }
        }

        // N. Google Sheets: Insert Row
        else if (
          act.type === 'google_sheets_insert_row' ||
          act.type === 'gsheets_insert_row' ||
          act.type === 'insert_row'
        ) {
          const conf = act.config || {};
          const spreadsheetId = conf.spreadsheetId;
          const sheetName = conf.sheetName || conf.worksheet || 'Summary';
          const rawUserId =
            (automation as any).userId?.toString?.() ||
            (automation as any).createdBy?.toString?.() ||
            '';

          if (!spreadsheetId) {
            logger.warn(`[Automation] Google Sheets Insert Row skipped in node ${node.id}: no spreadsheet selected`);
            execution.actionsExecuted.push({
              actionType: 'google_sheets_insert_row',
              status: 'failed',
              error: 'No spreadsheet selected',
            });
          } else {
            try {
              const varsMap: Record<string, any> = {
                ...(eventData.variables || {}),
                ...(execution.collectedData || {}),
                'contact.id': contact?._id?.toString() || '',
                'contact.first_name': contact?.firstName || eventData.userName || '',
                'contact.last_name': contact?.lastName || '',
                'contact.full_name': contact?.fullName || contact?.username || eventData.userName || '',
                'contact.name': contact?.fullName || contact?.username || eventData.userName || '',
                'contact.email': contact?.email || '',
                'contact.phone': contact?.phone || '',
                'contact.username': contact?.username || eventData.contactUsername || '',
                'contact.instagram_username': contact?.username || eventData.contactUsername || '',
                'contact.instagram_id': eventData.contactIgsid || (contact as any)?.instagramScopedId || '',
                'First Name': contact?.firstName || eventData.userName || '',
                'Last Name': contact?.lastName || '',
                'Full Name': contact?.fullName || contact?.username || eventData.userName || '',
                'Email': contact?.email || '',
                'Phone': contact?.phone || '',
                'Contact Id': contact?._id?.toString() || '',
              };
              if (contact?.customFields && typeof contact.customFields === 'object') {
                for (const [cfK, cfV] of Object.entries(contact.customFields)) {
                  varsMap[`custom.${cfK}`] = cfV;
                  varsMap[cfK] = cfV;
                }
              }

              const resolveVal = (valPattern: any) => {
                if (valPattern === undefined || valPattern === null) return '';
                let str = String(valPattern);
                for (const [vk, vv] of Object.entries(varsMap)) {
                  str = str.replace(new RegExp(`{{\\s*${vk}\\s*}}`, 'gi'), String(vv ?? ''));
                }
                if (str in varsMap) {
                  str = String(varsMap[str] ?? '');
                }
                return str;
              };

              const rowData: Record<string, any> = {};
              if (Array.isArray(conf.mappings)) {
                for (const m of conf.mappings) {
                  if (m && m.sheetColumn) {
                    rowData[m.sheetColumn] = resolveVal(m.value);
                  }
                }
              } else if (conf.columnMappings && typeof conf.columnMappings === 'object') {
                for (const [col, val] of Object.entries(conf.columnMappings)) {
                  rowData[col] = resolveVal(val);
                }
              } else if (conf.mappings && typeof conf.mappings === 'object') {
                for (const [col, val] of Object.entries(conf.mappings)) {
                  rowData[col] = resolveVal(val);
                }
              }

              const result = await googleSheetsService.insertRow({
                userId: rawUserId,
                workspaceId,
                spreadsheetId,
                sheetName,
                rowData,
              });

              execution.actionsExecuted.push({
                actionType: 'google_sheets_insert_row',
                status: result.success ? 'success' : 'failed',
                output: result,
                error: result.error,
              });
              logger.info(`[Automation] Google Sheets row inserted in ${spreadsheetId}/${sheetName} for node ${node.id}`);
            } catch (sheetErr: any) {
              logger.error(`[Automation] Google Sheets Insert Row failed: ${sheetErr.message}`);
              execution.actionsExecuted.push({
                actionType: 'google_sheets_insert_row',
                status: 'failed',
                error: sheetErr.message,
              });
            }
          }
        }

        // O. Google Sheets: Get Row by Value
        else if (
          act.type === 'google_sheets_get_row' ||
          act.type === 'gsheets_get_row' ||
          act.type === 'get_row'
        ) {
          const conf = act.config || {};
          const spreadsheetId = conf.spreadsheetId;
          const sheetName = conf.sheetName || conf.worksheet || 'Summary';
          const searchColumn = conf.searchColumn || conf.lookupColumn;
          const rawSearchValue = conf.searchValue || conf.lookupValue || '';
          const matchType = conf.matchType || 'exact';
          const rawUserId =
            (automation as any).userId?.toString?.() ||
            (automation as any).createdBy?.toString?.() ||
            '';

          if (!spreadsheetId || !searchColumn) {
            logger.warn(
              `[Automation] Google Sheets Get Row skipped in node ${node.id}: spreadsheet or searchColumn missing`
            );
            execution.actionsExecuted.push({
              actionType: 'google_sheets_get_row',
              status: 'failed',
              error: 'Spreadsheet or searchColumn missing',
            });
          } else {
            try {
              const varsMap: Record<string, any> = {
                ...(eventData.variables || {}),
                ...(execution.collectedData || {}),
                'contact.id': contact?._id?.toString() || '',
                'contact.first_name': contact?.firstName || eventData.userName || '',
                'contact.last_name': contact?.lastName || '',
                'contact.full_name': contact?.fullName || contact?.username || eventData.userName || '',
                'contact.name': contact?.fullName || contact?.username || eventData.userName || '',
                'contact.email': contact?.email || '',
                'contact.phone': contact?.phone || '',
                'contact.username': contact?.username || eventData.contactUsername || '',
                'Email': contact?.email || '',
                'Phone': contact?.phone || '',
              };
              let resolvedSearchVal = String(rawSearchValue);
              for (const [vk, vv] of Object.entries(varsMap)) {
                resolvedSearchVal = resolvedSearchVal.replace(
                  new RegExp(`{{\\s*${vk}\\s*}}`, 'gi'),
                  String(vv ?? '')
                );
              }
              if (resolvedSearchVal in varsMap) {
                resolvedSearchVal = String(varsMap[resolvedSearchVal] ?? '');
              }

              const result = await googleSheetsService.getRowByValue({
                userId: rawUserId,
                workspaceId,
                spreadsheetId,
                sheetName,
                searchColumn,
                searchValue: resolvedSearchVal,
                matchType,
              });

              if (result.found && result.rowData) {
                if (!execution.collectedData) execution.collectedData = {};
                for (const [cName, cVal] of Object.entries(result.rowData)) {
                  execution.collectedData[`google_sheets.row.${cName}`] = cVal;
                  execution.collectedData[`sheets.${cName}`] = cVal;
                }
              }

              execution.actionsExecuted.push({
                actionType: 'google_sheets_get_row',
                status: result.success ? 'success' : 'failed',
                output: result,
                error: result.error,
              });
              logger.info(
                `[Automation] Google Sheets Get Row result for node ${node.id}: found=${result.found}`
              );
            } catch (sheetErr: any) {
              logger.error(`[Automation] Google Sheets Get Row failed: ${sheetErr.message}`);
              execution.actionsExecuted.push({
                actionType: 'google_sheets_get_row',
                status: 'failed',
                error: sheetErr.message,
              });
            }
          }
        }

        // P. Google Sheets: Update Row
        else if (
          act.type === 'google_sheets_update_row' ||
          act.type === 'gsheets_update_row' ||
          act.type === 'update_row'
        ) {
          const conf = act.config || {};
          const spreadsheetId = conf.spreadsheetId;
          const sheetName = conf.sheetName || conf.worksheet || 'Summary';
          const searchColumn = conf.searchColumn || conf.lookupColumn;
          const rawSearchValue = conf.searchValue || conf.lookupValue || '';
          const matchType = conf.matchType || 'exact';
          const rawUserId =
            (automation as any).userId?.toString?.() ||
            (automation as any).createdBy?.toString?.() ||
            '';

          if (!spreadsheetId || !searchColumn) {
            logger.warn(
              `[Automation] Google Sheets Update Row skipped in node ${node.id}: spreadsheet or searchColumn missing`
            );
            execution.actionsExecuted.push({
              actionType: 'google_sheets_update_row',
              status: 'failed',
              error: 'Spreadsheet or searchColumn missing',
            });
          } else {
            try {
              const varsMap: Record<string, any> = {
                ...(eventData.variables || {}),
                ...(execution.collectedData || {}),
                'contact.id': contact?._id?.toString() || '',
                'contact.first_name': contact?.firstName || eventData.userName || '',
                'contact.last_name': contact?.lastName || '',
                'contact.full_name': contact?.fullName || contact?.username || eventData.userName || '',
                'contact.name': contact?.fullName || contact?.username || eventData.userName || '',
                'contact.email': contact?.email || '',
                'contact.phone': contact?.phone || '',
                'contact.username': contact?.username || eventData.contactUsername || '',
                'Email': contact?.email || '',
                'Phone': contact?.phone || '',
              };

              const resolveVal = (valPattern: any) => {
                if (valPattern === undefined || valPattern === null) return '';
                let str = String(valPattern);
                for (const [vk, vv] of Object.entries(varsMap)) {
                  str = str.replace(new RegExp(`{{\\s*${vk}\\s*}}`, 'gi'), String(vv ?? ''));
                }
                if (str in varsMap) {
                  str = String(varsMap[str] ?? '');
                }
                return str;
              };

              const resolvedSearchVal = resolveVal(rawSearchValue);

              const columnUpdates: Record<string, any> = {};
              if (Array.isArray(conf.mappings)) {
                for (const m of conf.mappings) {
                  if (m && m.sheetColumn) {
                    columnUpdates[m.sheetColumn] = resolveVal(m.value);
                  }
                }
              } else if (conf.columnMappings && typeof conf.columnMappings === 'object') {
                for (const [col, val] of Object.entries(conf.columnMappings)) {
                  columnUpdates[col] = resolveVal(val);
                }
              } else if (conf.mappings && typeof conf.mappings === 'object') {
                for (const [col, val] of Object.entries(conf.mappings)) {
                  columnUpdates[col] = resolveVal(val);
                }
              }

              const result = await googleSheetsService.updateRow({
                userId: rawUserId,
                workspaceId,
                spreadsheetId,
                sheetName,
                searchColumn,
                searchValue: resolvedSearchVal,
                columnUpdates,
                matchType,
              });

              execution.actionsExecuted.push({
                actionType: 'google_sheets_update_row',
                status: result.success ? 'success' : 'failed',
                output: result,
                error: result.error,
              });
              logger.info(
                `[Automation] Google Sheets Update Row result for node ${node.id}: updated=${result.updated}`
              );
            } catch (sheetErr: any) {
              logger.error(`[Automation] Google Sheets Update Row failed: ${sheetErr.message}`);
              execution.actionsExecuted.push({
                actionType: 'google_sheets_update_row',
                status: 'failed',
                error: sheetErr.message,
              });
            }
          }
        }

      }
    }

    // 3. Start Automation Node (Chain / Execute Child Workflow)
    if (node.type === 'start_automation' || node.type === 'startAutomationNode') {
      const nodeData = node.data || {};
      const childAutomationId =
        nodeData.selectedAutomationId ||
        nodeData.linkedAutomationId ||
        nodeData.childAutomationId;
      const executionMode: 'wait' | 'independent' = nodeData.executionMode || 'wait';

      if (!childAutomationId) {
        logger.warn(
          `[Automation] Start Automation node ${node.id} in "${automation.name}" has no child automation selected.`
        );
        execution.actionsExecuted.push({
          actionType: 'start_automation',
          status: 'failed',
          error: 'No child automation selected in Start Automation node',
        });
        return { paused: false };
      }

      const childAuto = await Automation.findOne({
        _id: childAutomationId,
        workspaceId: automation.workspaceId,
        isTrash: { $ne: true },
      });

      if (!childAuto) {
        logger.warn(`[Automation] Child automation ${childAutomationId} not found or deleted.`);
        execution.actionsExecuted.push({
          actionType: 'start_automation',
          status: 'failed',
          error: `Child automation with ID ${childAutomationId} not found`,
        });
        return { paused: false };
      }

      // Requirement 6.3: Validate that child automation is published and active
      if (childAuto.status !== 'active') {
        const errorMsg = `Child automation "${childAuto.name}" must be published/active before it can be executed (current status: ${childAuto.status})`;
        logger.warn(`[Automation] ${errorMsg}`);
        execution.actionsExecuted.push({
          actionType: 'start_automation',
          status: 'failed',
          error: errorMsg,
        });
        return { paused: false };
      }

      // Requirement 7: Safeguards Against Infinite Automation Loops & Recursion
      const currentChain: string[] = Array.isArray(execution.executionChain) && execution.executionChain.length > 0
        ? [...execution.executionChain]
        : [automation._id.toString()];

      if (currentChain.includes(childAuto._id.toString())) {
        const loopPath = [...currentChain, childAuto._id.toString()].join(' -> ');
        const cycleError = `Circular automation dependency detected! Loop: ${loopPath}`;
        logger.error(`[Automation] ${cycleError}`);
        execution.actionsExecuted.push({
          actionType: 'start_automation',
          status: 'failed',
          error: cycleError,
        });
        execution.sanitizedError = cycleError;
        return { paused: false };
      }

      const MAX_NESTED_DEPTH = 5;
      if (currentChain.length >= MAX_NESTED_DEPTH) {
        const depthError = `Maximum nested automation depth limit reached (${MAX_NESTED_DEPTH}). Execution halted.`;
        logger.error(`[Automation] ${depthError}`);
        execution.actionsExecuted.push({
          actionType: 'start_automation',
          status: 'failed',
          error: depthError,
        });
        execution.sanitizedError = depthError;
        return { paused: false };
      }

      const nextChain = [...currentChain, childAuto._id.toString()];

      // Requirement 6: Context Passing
      const childEventData = {
        ...eventData,
        parentAutomationId: automation._id.toString(),
        parentExecutionId: execution._id.toString(),
        parentNodeId: node.id,
        variables: {
          ...(eventData.variables || {}),
          ...(execution.collectedData || {}),
          parent_automation_name: automation.name,
          parent_execution_id: execution._id.toString(),
        },
      };

      // Execution Mode 1: Wait for Child Automation
      if (executionMode === 'wait') {
        logger.info(
          `[Automation] Pausing parent "${automation.name}" execution ${execution._id} waiting for child "${childAuto.name}"...`
        );
        execution.executionStatus = 'waiting_for_child';
        execution.pausedNodeId = node.id;
        execution.childAutomationId = childAuto._id;
        execution.executionMode = 'wait';
        execution.executionChain = currentChain;
        execution.pausedStepData = {
          type: 'wait_for_child',
          parentNodeId: node.id,
          childAutomationId: childAuto._id.toString(),
          childAutomationName: childAuto.name,
          eventData: childEventData,
          executionChain: currentChain,
        };
        execution.actionsExecuted.push({
          actionType: 'start_automation',
          status: 'success',
          output: {
            childAutomationId: childAuto._id.toString(),
            childAutomationName: childAuto.name,
            mode: 'wait',
            status: 'child_started_waiting',
          },
        });
        await execution.save();

        await this.executeChildAutomation({
          childAutomation: childAuto,
          parentExecution: execution,
          parentNodeId: node.id,
          instagramAccountId,
          eventData: childEventData,
          executionChain: nextChain,
          executionMode: 'wait',
        });

        return { paused: true };
      } else {
        // Execution Mode 2: Run Independently
        logger.info(
          `[Automation] Starting child "${childAuto.name}" independently in background from parent "${automation.name}"...`
        );
        execution.actionsExecuted.push({
          actionType: 'start_automation',
          status: 'success',
          output: {
            childAutomationId: childAuto._id.toString(),
            childAutomationName: childAuto.name,
            mode: 'independent',
            status: 'dispatched_independently',
          },
        });
        await execution.save();

        // Launch child independently without blocking parent
        this.executeChildAutomation({
          childAutomation: childAuto,
          parentExecution: execution,
          parentNodeId: node.id,
          instagramAccountId,
          eventData: childEventData,
          executionChain: nextChain,
          executionMode: 'independent',
        }).catch((err) => {
          logger.error(
            `[Automation] Independent child automation "${childAuto.name}" encountered error: ${err.message}`
          );
        });

        return { paused: false };
      }
    }

    return { paused: false };
  }

  private async saveImageLocally(imageUrl: string): Promise<string> {
    try {
      if (imageUrl.startsWith('/uploads/')) return imageUrl;
      const uploadDir = path.join(process.cwd(), 'uploads', 'images');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const extMatch = imageUrl.match(/\.(jpg|jpeg|png|webp|gif)/i);
      const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
      const filename = `img_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;
      const filePath = path.join(uploadDir, filename);

      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        timeout: 10000,
      });
      fs.writeFileSync(filePath, Buffer.from(response.data));
      return `/uploads/images/${filename}`;
    } catch (err: any) {
      logger.warn(`[Automation] Could not save image locally (${err.message}), retaining original URL`);
      return imageUrl;
    }
  }

  public replaceVariables(text: string, variables: Record<string, any> = {}): string {
    if (!text) return '';
    return text.replace(/\{\{\s*([a-zA-Z0-9_ -]+)\s*\}\}/g, (match, varName) => {
      const trimmed = varName.trim();
      const key = Object.keys(variables).find(
        (k) => k.toLowerCase() === trimmed.toLowerCase()
      );
      if (key && variables[key] !== undefined && variables[key] !== null) {
        return String(variables[key]);
      }
      return match;
    });
  }

  public async resumeExecutionFromHandle({
    execution,
    nodeId,
    sourceHandle,
    instagramAccountId,
    eventData = {},
    variables = {},
  }: {
    execution: any;
    nodeId: string;
    sourceHandle: string;
    instagramAccountId: string;
    eventData?: any;
    variables?: Record<string, any>;
  }): Promise<void> {
    try {
      const automation = await Automation.findById(execution.automationId);
      if (!automation) return;

      const account = await InstagramAccount.findById(instagramAccountId);
      if (!account) return;

      let metaApiService: MetaApiService | null = null;
      try {
        const plainToken = decrypt(account.encryptedAccessToken);
        if (!plainToken.startsWith('mock_')) {
          metaApiService = new MetaApiService(plainToken);
        }
      } catch (err: any) {
        logger.warn(`[Automation] Could not init metaApiService in resumeExecutionFromHandle: ${err.message}`);
      }

      const nodes = automation.nodes || [];
      const edges = automation.edges || [];

      // Find edges originating from nodeId at sourceHandle
      let outgoingEdges = edges.filter(
        (e: any) => e.source === nodeId && e.sourceHandle === sourceHandle
      );

      // If sourceHandle is output_skip and no edge is attached to output_skip, check output_timeout as fallback
      if (sourceHandle === 'output_skip' && outgoingEdges.length === 0) {
        outgoingEdges = edges.filter(
          (e: any) => e.source === nodeId && e.sourceHandle === 'output_timeout'
        );
      }

      for (const edge of outgoingEdges) {
        const targetNode = nodes.find((n: any) => n.id === edge.target);
        if (targetNode) {
          const updatedEventData = {
            ...eventData,
            variables: {
              ...(eventData.variables || {}),
              ...variables,
            },
          };

          const res = await this.executeNode({
            node: targetNode,
            automation,
            account,
            metaApiService,
            eventData: updatedEventData,
            execution,
          });

          if (res?.paused) {
            return;
          }

          // Follow subsequent standard Next Step ('output') edges
          const nextEdges = edges.filter(
            (e: any) => e.source === targetNode.id && (!e.sourceHandle || e.sourceHandle === 'output')
          );
          for (const nextEdge of nextEdges) {
            const nextNode = nodes.find((n: any) => n.id === nextEdge.target);
            if (nextNode && nextNode.id !== targetNode.id) {
              const nextRes = await this.executeNode({
                node: nextNode,
                automation,
                account,
                metaApiService,
                eventData: updatedEventData,
                execution,
              });
              if (nextRes?.paused) {
                return;
              }
            }
          }
        }
      }
    } catch (err: any) {
      logger.error(`[Automation] Error resuming execution from handle ${sourceHandle}: ${err.message}`);
    }
  }

  public async handleIncomingMessageForDataCollection({
    workspaceId,
    instagramAccountId,
    contactIgsid,
    text,
    attachments = [],
    quickReplyPayload,
    contact,
    conversation,
    officialAccountId,
    sourceEventId,
  }: {
    workspaceId: string;
    instagramAccountId: string;
    contactIgsid: string;
    text: string;
    attachments?: any[];
    quickReplyPayload?: string;
    contact: any;
    conversation: any;
    officialAccountId?: string;
    sourceEventId?: string;
  }): Promise<boolean> {
    try {
      const activeExecution = await AutomationExecution.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        contactIgsid,
        executionStatus: 'waiting_for_input',
      }).sort({ updatedAt: -1 });

      if (!activeExecution || !activeExecution.pausedStepData) {
        return false;
      }

      const pausedData = activeExecution.pausedStepData;
      const now = new Date();

      // Check expiration
      if (pausedData.expiresAt && now > new Date(pausedData.expiresAt)) {
        logger.info(
          `[Automation] Data Collection execution ${activeExecution._id} has expired (expired at ${pausedData.expiresAt})`
        );
        activeExecution.executionStatus = 'failed';
        activeExecution.completedAt = now;
        if (activeExecution.startedAt) {
          activeExecution.durationMs = now.getTime() - activeExecution.startedAt.getTime();
        }
        pausedData.status = 'expired';
        activeExecution.markModified('pausedStepData');
        await activeExecution.save();

        if (activeExecution.pausedNodeId) {
          await this.resumeExecutionFromHandle({
            execution: activeExecution,
            nodeId: activeExecution.pausedNodeId,
            sourceHandle: 'output_timeout',
            instagramAccountId,
            eventData: {
              contactIgsid,
              contactUsername: contact?.username,
            },
            variables: activeExecution.collectedData || {},
          });
        }
        return true;
      }

      // Validate input based on Reply Type
      const trimmedText = (text || '').trim();
      const trimmedPayload = (quickReplyPayload || '').trim();
      const replyType = (pausedData.replyType || 'Text').toLowerCase();

      // Check Skip option
      const skipKeyword = (pausedData.skipButtonText || 'Skip').trim().toLowerCase();
      const isSkip =
        trimmedPayload === '__skip__' ||
        (skipKeyword &&
          (trimmedText.toLowerCase() === skipKeyword ||
            trimmedPayload.toLowerCase() === skipKeyword));

      if (isSkip) {
        logger.info(
          `[Automation] Contact ${contactIgsid} skipped Data Collection (${replyType})`
        );
        activeExecution.executionStatus = 'completed';
        activeExecution.completedAt = now;
        if (activeExecution.startedAt) {
          activeExecution.durationMs = now.getTime() - activeExecution.startedAt.getTime();
        }
        pausedData.status = 'skipped';
        activeExecution.markModified('pausedStepData');
        await activeExecution.save();

        if (activeExecution.pausedNodeId) {
          // Resume execution through output_skip
          await this.resumeExecutionFromHandle({
            execution: activeExecution,
            nodeId: activeExecution.pausedNodeId,
            sourceHandle: 'output_skip',
            instagramAccountId,
            eventData: {
              contactIgsid,
              contactUsername: contact?.username,
            },
            variables: activeExecution.collectedData || {},
          });
        }
        return true;
      }

      let isValid = false;
      let validValue = trimmedText;

      if (replyType === 'email') {
        const emailRegex =
          /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
        isValid = emailRegex.test(trimmedText);
        if (isValid) {
          validValue = trimmedText.toLowerCase();
        }
      } else if (replyType === 'phone') {
        let parsed = parsePhoneNumberFromString(trimmedText);
        if ((!parsed || !parsed.isValid()) && !trimmedText.startsWith('+')) {
          parsed = parsePhoneNumberFromString('+' + trimmedText);
        }
        if (parsed && parsed.isValid()) {
          isValid = true;
          validValue = parsed.number; // E.164 formatted string (+15417543010)
        } else {
          isValid = false;
        }
      } else if (replyType === 'multiple choice' || replyType === 'multiple_choice') {
        const configuredOptions: Array<{ id: string; label: string }> = pausedData.options || [];
        const allowFreeText = Boolean(pausedData.allowFreeText);

        const matchedOption = configuredOptions.find((opt) => {
          const optId = (opt.id || '').trim().toLowerCase();
          const optLabel = (opt.label || '').trim().toLowerCase();
          const matchText = trimmedText.toLowerCase();
          const matchPayload = trimmedPayload.toLowerCase();

          return (
            (matchPayload && (optId === matchPayload || optLabel === matchPayload)) ||
            (matchText && (optId === matchText || optLabel === matchText))
          );
        });

        if (matchedOption) {
          isValid = true;
          validValue = matchedOption.label;
        } else if (allowFreeText && trimmedText.length > 0) {
          isValid = true;
          validValue = trimmedText;
        } else {
          isValid = false;
        }
      } else if (replyType === 'number') {
        // Accepts integers, decimals, negative numbers, and 0. Rejects letters/mixed alphanumeric.
        const numberRegex = /^-?\d+(\.\d+)?$/;
        if (trimmedText.length > 0 && numberRegex.test(trimmedText)) {
          isValid = true;
          validValue = trimmedText;
        } else {
          isValid = false;
        }
      } else if (replyType === 'first name' || replyType === 'first_name') {
        const cleanedFirst = trimmedText.replace(/\s+/g, ' ');
        const firstNameRegex = /^[\p{L}\p{M}][\p{L}\p{M}\s'-]*$/u;
        if (cleanedFirst.length > 0 && cleanedFirst.length <= 100 && firstNameRegex.test(cleanedFirst)) {
          isValid = true;
          validValue = cleanedFirst;
        } else {
          isValid = false;
        }
      } else if (replyType === 'last name' || replyType === 'last_name') {
        const cleanedLast = trimmedText.replace(/\s+/g, ' ');
        const lastNameRegex = /^[\p{L}\p{M}][\p{L}\p{M}\s'.\-]*$/u;
        if (cleanedLast.length > 0 && cleanedLast.length <= 100 && lastNameRegex.test(cleanedLast)) {
          isValid = true;
          validValue = cleanedLast;
        } else {
          isValid = false;
        }
      } else if (replyType === 'url') {
        const urlResult = parseAndValidateUrl(trimmedText);
        if (urlResult.isValid && urlResult.normalizedUrl) {
          isValid = true;
          validValue = urlResult.normalizedUrl;
        } else {
          isValid = false;
        }
      } else if (replyType === 'image') {
        let imageUrl: string | undefined;
        if (attachments && attachments.length > 0) {
          const imgAtt = attachments.find((a: any) => a.type === 'image' && (a.payload?.url || a.url));
          if (imgAtt) {
            imageUrl = imgAtt.payload?.url || imgAtt.url;
          }
        }
        if (!imageUrl && trimmedText) {
          const isImgUrl = /^https?:\/\/.+\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(trimmedText);
          if (isImgUrl) {
            imageUrl = trimmedText;
          }
        }
        if (imageUrl) {
          isValid = true;
          validValue = await this.saveImageLocally(imageUrl);
        } else {
          isValid = false;
        }
      } else if (replyType === 'date') {
        const dateResult = parseAndValidateDate(trimmedText);
        if (dateResult.isValid && dateResult.normalizedDate) {
          isValid = true;
          validValue = dateResult.normalizedDate;
        } else {
          isValid = false;
        }
      } else if (replyType === 'date and time' || replyType === 'date_time' || replyType === 'date & time') {
        const dateTimeResult = parseAndValidateDateTime(trimmedText);
        if (dateTimeResult.isValid && dateTimeResult.normalizedDateTime) {
          isValid = true;
          validValue = dateTimeResult.normalizedDateTime;
        } else {
          isValid = false;
        }
      } else {
        // Default text validation (non-empty)
        isValid = trimmedText.length > 0;
        validValue = trimmedText;
      }

      if (!isValid) {
        const currentRetries = (pausedData.retriesUsed || 0) + 1;
        const maxRetries = pausedData.retryCount || 3;

        if (currentRetries < maxRetries) {
          pausedData.retriesUsed = currentRetries;
          activeExecution.markModified('pausedStepData');
          await activeExecution.save();
          logger.info(
            `[Automation] Invalid ${replyType} input for Data Collection ("${trimmedText}"). Retry attempt ${currentRetries}/${maxRetries}`
          );

          // Send configured retry message to contact
          const retryMsg = pausedData.retryMessage;
          if (retryMsg && contactIgsid) {
            try {
              const account = await InstagramAccount.findById(instagramAccountId);
              if (account) {
                const plainToken = decrypt(account.encryptedAccessToken);
                if (!plainToken.startsWith('mock_')) {
                  const meta = new MetaApiService(plainToken);
                  let retryQuickReplies: Array<{ title: string; payload: string }> | undefined;
                  if (
                    (replyType === 'multiple choice' || replyType === 'multiple_choice') &&
                    pausedData.options &&
                    pausedData.options.length > 0
                  ) {
                    const qrList: Array<{ title: string; payload: string }> = pausedData.options.map((opt: any) => ({
                      title: opt.label,
                      payload: opt.id || opt.label,
                    }));
                    if (pausedData.skipButtonText) {
                      qrList.push({
                        title: pausedData.skipButtonText,
                        payload: '__skip__',
                      });
                    }
                    retryQuickReplies = qrList;
                  } else {
                    const qrList: Array<{ title: string; payload: string }> = [];
                    if ((replyType === 'date' || replyType.includes('date')) && pausedData.buttonText) {
                      qrList.push({
                        title: pausedData.buttonText,
                        payload: '__select_date__',
                      });
                    }
                    if (pausedData.skipButtonText) {
                      qrList.push({
                        title: pausedData.skipButtonText,
                        payload: '__skip__',
                      });
                    }
                    if (qrList.length > 0) {
                      retryQuickReplies = qrList;
                    }
                  }
                  await meta.sendDirectMessage(
                    account.instagramAccountId,
                    contactIgsid,
                    retryMsg,
                    retryQuickReplies
                  );
                }
              }
            } catch (retryErr: any) {
              logger.warn(
                `[Automation] Error sending retry message to ${contactIgsid}: ${retryErr.message}`
              );
            }
          }

          return true;
        } else {
          logger.info(
            `[Automation] Data Collection retries exhausted (${currentRetries}/${maxRetries}). Triggering output_timeout.`
          );
          activeExecution.executionStatus = 'failed';
          activeExecution.completedAt = now;
          if (activeExecution.startedAt) {
            activeExecution.durationMs = now.getTime() - activeExecution.startedAt.getTime();
          }
          pausedData.status = 'failed';
          activeExecution.markModified('pausedStepData');
          await activeExecution.save();

          if (activeExecution.pausedNodeId) {
            await this.resumeExecutionFromHandle({
              execution: activeExecution,
              nodeId: activeExecution.pausedNodeId,
              sourceHandle: 'output_timeout',
              instagramAccountId,
              eventData: {
                contactIgsid,
                contactUsername: contact?.username,
              },
              variables: activeExecution.collectedData || {},
            });
          }
          return true;
        }
      }

      // Valid reply -> Save to contact system & custom fields
      const targetFieldName = pausedData.saveToCustomField;

      try {
        if (contact) {
          if (replyType === 'email') {
            if (pausedData.saveEmailToSystemField !== false) {
              contact.email = validValue;
            }
            if (pausedData.emailOptIn !== false) {
              contact.emailOptIn = true;
              contact.emailOptInAt = now;
            } else {
              contact.emailOptIn = false;
            }
          } else if (replyType === 'phone') {
            if (pausedData.savePhoneToSystemField !== false) {
              contact.phone = validValue;
            }
            if (pausedData.savePhoneAsWhatsAppId !== false) {
              contact.whatsappId = validValue;
              contact.whatsappOptIn = true;
              contact.whatsappOptInAt = now;
            }
            if (pausedData.smsOptIn === true) {
              contact.smsOptIn = true;
              contact.smsOptInAt = now;
            } else {
              contact.smsOptIn = false;
            }
          } else if (replyType === 'multiple choice' || replyType === 'multiple_choice') {
            // saved to customFields below
          } else if (replyType === 'number') {
            // saved to customFields below
          } else if (replyType === 'first name' || replyType === 'first_name') {
            if (pausedData.saveToSystemField !== false) {
              contact.firstName = validValue;
              if (contact.lastName) {
                contact.fullName = `${validValue} ${contact.lastName}`;
              } else {
                contact.fullName = validValue;
              }
            }
          } else if (replyType === 'last name' || replyType === 'last_name') {
            if (pausedData.saveToSystemField !== false) {
              contact.lastName = validValue;
              if (contact.firstName) {
                contact.fullName = `${contact.firstName} ${validValue}`;
              } else {
                contact.fullName = validValue;
              }
            }
          } else if (replyType === 'url') {
            // saved to customFields below
          } else if (replyType === 'image') {
            // saved to customFields below
          } else if (replyType === 'date') {
            // saved to customFields below
          } else if (replyType === 'date and time' || replyType === 'date_time' || replyType === 'date & time') {
            // saved to customFields below
          } else if (replyType === 'text') {
            if (
              targetFieldName === 'contact_name' ||
              targetFieldName === 'name' ||
              targetFieldName === 'fullName'
            ) {
              contact.fullName = validValue;
            }
          }

          if (targetFieldName) {
            contact.customFields = contact.customFields || {};
            contact.customFields[targetFieldName] = validValue;
          }

          contact.markModified('customFields');
          await contact.save();
        }

        // Upsert CustomField definition in workspace
        if (targetFieldName) {
          await customFieldService.createCustomField(workspaceId, {
            name: targetFieldName,
            type:
              replyType === 'email'
                ? 'text'
                : replyType === 'phone' || replyType === 'number'
                  ? 'number'
                  : replyType === 'date' || replyType.includes('date')
                    ? 'date'
                    : 'text',
          });
        }
      } catch (saveErr: any) {
        logger.error(
          `[Automation] Error saving collected data for '${replyType}': ${saveErr.message}`
        );
      }

      // Update execution data
      activeExecution.collectedData = activeExecution.collectedData || {};
      activeExecution.collectedData['last_reply'] = validValue;

      if (replyType === 'email') {
        activeExecution.collectedData['email'] = validValue;
      } else if (replyType === 'phone') {
        activeExecution.collectedData['phone'] = validValue;
        activeExecution.collectedData['whatsapp_id'] = validValue;
      } else if (replyType === 'first name' || replyType === 'first_name') {
        activeExecution.collectedData['first_name'] = validValue;
        activeExecution.collectedData['contact_name'] = contact?.fullName || validValue;
      } else if (replyType === 'last name' || replyType === 'last_name') {
        activeExecution.collectedData['last_name'] = validValue;
        activeExecution.collectedData['contact_name'] = contact?.fullName || validValue;
      } else if (replyType === 'url') {
        activeExecution.collectedData['url'] = validValue;
        activeExecution.collectedData['website_url'] = validValue;
      } else if (replyType === 'image') {
        activeExecution.collectedData['image'] = validValue;
        activeExecution.collectedData['image_url'] = validValue;
      } else if (replyType === 'date') {
        activeExecution.collectedData['date'] = validValue;
        activeExecution.collectedData['appointment_date'] = validValue;
      } else if (replyType === 'date and time' || replyType === 'date_time' || replyType === 'date & time') {
        activeExecution.collectedData['date_time'] = validValue;
        activeExecution.collectedData['datetime'] = validValue;
        activeExecution.collectedData['appointment_datetime'] = validValue;
      } else if (replyType === 'multiple choice' || replyType === 'multiple_choice') {
        activeExecution.collectedData['multiple_choice'] = validValue;
      } else if (replyType === 'number') {
        activeExecution.collectedData['number'] = validValue;
      } else if (replyType === 'text') {
        activeExecution.collectedData['contact_name'] = contact?.fullName || validValue;
      }

      if (targetFieldName) {
        activeExecution.collectedData[targetFieldName] = validValue;
      }
      if (contact?.fullName) {
        activeExecution.collectedData['contact_name'] = contact.fullName;
      }
      if (contact?.username) {
        activeExecution.collectedData['username'] = contact.username;
      }

      activeExecution.executionStatus = 'completed';
      activeExecution.completedAt = now;
      if (activeExecution.startedAt) {
        activeExecution.durationMs = now.getTime() - activeExecution.startedAt.getTime();
      }
      pausedData.status = 'completed';
      activeExecution.markModified('pausedStepData');
      activeExecution.markModified('collectedData');
      await activeExecution.save();

      logger.info(
        `[Automation] Data Collection (${replyType}) completed for ${contactIgsid}. Saved value: "${validValue}".`
      );

      // Downstream execution
      const downstreamVars = {
        ...(activeExecution.collectedData || {}),
        email: contact?.email || (replyType === 'email' ? validValue : ''),
        phone: contact?.phone || (replyType === 'phone' ? validValue : ''),
        whatsapp_id: contact?.whatsappId || (replyType === 'phone' ? validValue : ''),
        first_name: contact?.firstName || (replyType.includes('first') ? validValue : ''),
        last_name: contact?.lastName || (replyType.includes('last') ? validValue : ''),
        url: replyType === 'url' ? validValue : (activeExecution.collectedData['url'] || ''),
        image: replyType === 'image' ? validValue : (activeExecution.collectedData['image'] || ''),
        image_url: replyType === 'image' ? validValue : (activeExecution.collectedData['image_url'] || ''),
        date: replyType === 'date' ? validValue : (activeExecution.collectedData['date'] || ''),
        date_time: (replyType.includes('date') && replyType.includes('time')) ? validValue : (activeExecution.collectedData['date_time'] || ''),
        datetime: (replyType.includes('date') && replyType.includes('time')) ? validValue : (activeExecution.collectedData['datetime'] || ''),
        multiple_choice: activeExecution.collectedData['multiple_choice'] || '',
        number: activeExecution.collectedData['number'] || '',
        contact_name: contact?.fullName || contact?.username || '',
        username: contact?.username || '',
        ...(targetFieldName ? { [targetFieldName]: validValue } : {}),
      };

      if (activeExecution.pausedNodeId) {
        // Trigger output_reply (Action on reply)
        await this.resumeExecutionFromHandle({
          execution: activeExecution,
          nodeId: activeExecution.pausedNodeId,
          sourceHandle: 'output_reply',
          instagramAccountId,
          eventData: {
            contactIgsid,
            contactUsername: contact?.username,
            variables: downstreamVars,
          },
          variables: downstreamVars,
        });

        // Trigger output (Next Step)
        await this.resumeExecutionFromHandle({
          execution: activeExecution,
          nodeId: activeExecution.pausedNodeId,
          sourceHandle: 'output',
          instagramAccountId,
          eventData: {
            contactIgsid,
            contactUsername: contact?.username,
            variables: downstreamVars,
          },
          variables: downstreamVars,
        });
      }

      return true;
    } catch (err: any) {
      logger.error(`[Automation] Error handling incoming message for Data Collection: ${err.message}`);
      return false;
    }
  }

  public async checkExpiredDataCollections(): Promise<void> {
    try {
      const expiredList = await AutomationExecution.find({
        executionStatus: 'waiting_for_input',
        'pausedStepData.expiresAt': { $lte: new Date() },
      });

      for (const execution of expiredList) {
        try {
          execution.executionStatus = 'failed';
          execution.completedAt = new Date();
          if (execution.pausedStepData) {
            execution.pausedStepData.status = 'expired';
            execution.markModified('pausedStepData');
          }
          await execution.save();

          if (execution.pausedNodeId) {
            await this.resumeExecutionFromHandle({
              execution,
              nodeId: execution.pausedNodeId,
              sourceHandle: 'output_timeout',
              instagramAccountId: execution.instagramAccountId?.toString() || '',
              eventData: {
                contactIgsid: execution.contactIgsid,
              },
              variables: execution.collectedData || {},
            });
          }
        } catch (subErr: any) {
          logger.error(`[Automation] Error processing expired Data Collection: ${subErr.message}`);
        }
      }
    } catch (err: any) {
      logger.error(`[Automation] Error querying expired Data Collections: ${err.message}`);
    }
  }

  private async performAction(
    action: any,
    workspaceId: string,
    instagramAccountId: string,
    eventData: any
  ) {
    const { type, config } = action;

    try {
      if (type === 'add_tag' && eventData.contactId && config.tag) {
        await Contact.findByIdAndUpdate(eventData.contactId, {
          $addToSet: { tags: config.tag },
        });
        return { actionType: type, status: 'success' as const, output: { tag: config.tag } };
      }

      if (type === 'update_status' && eventData.conversationId && config.status) {
        await Conversation.findByIdAndUpdate(eventData.conversationId, {
          status: config.status,
        });
        return { actionType: type, status: 'success' as const, output: { status: config.status } };
      }

      if (type === 'send_dm' && eventData.contactIgsid && config.message) {
        const account = await InstagramAccount.findById(instagramAccountId);
        if (account) {
          const plainToken = decrypt(account.encryptedAccessToken);
          if (plainToken.startsWith('mock_')) {
            // Mock send
          } else {
            const meta = new MetaApiService(plainToken);
            await meta.sendDirectMessage(account.instagramAccountId, eventData.contactIgsid, config.message);
          }
        }
        return { actionType: type, status: 'success' as const, output: { sent: true } };
      }

      return { actionType: type, status: 'skipped' as const, output: { reason: 'Action completed' } };
    } catch (err: any) {
      return { actionType: type, status: 'failed' as const, error: err.message };
    }
  }
}

export const automationService = new AutomationService();

