import mongoose from 'mongoose';
import {
  InstagramAdResponse,
  IInstagramAdResponse,
  AdLeadStatus,
  AdInteractionType,
} from '../../models/InstagramAdResponse.js';
import { Comment } from '../../models/Comment.js';
import { Conversation } from '../../models/Conversation.js';
import { Message } from '../../models/Message.js';
import { Contact } from '../../models/Contact.js';
import { instagramAdsReplyService } from './instagram-ads-reply.service.js';
import { socketService } from '../../config/socket.js';
import { automationService } from '../automation/automation.service.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

export interface GetAdsResponsesOptions {
  categoryTab?:
    | 'all'
    | 'ad_dm'
    | 'ad_comment'
    | 'private_reply_eligible'
    | 'story_interactions'
    | 'unverified';
  search?: string;
  campaignId?: string;
  adId?: string;
  adSetId?: string;
  leadStatus?: string;
  assignedTo?: string;
  readStatus?: 'all' | 'read' | 'unread';
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export class AdsResponseService {
  /**
   * Retrieves paginated and filtered Ads Responses for a workspace
   */
  async getResponses(workspaceId: string, options: GetAdsResponsesOptions) {
    const {
      categoryTab = 'all',
      search,
      campaignId,
      adId,
      adSetId,
      leadStatus,
      assignedTo,
      readStatus,
      dateFrom,
      dateTo,
      sortBy = 'lastInteractionAt',
      sortOrder = 'desc',
      page = 1,
      limit = 25,
    } = options;

    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };

    // Category Tabs filter
    if (categoryTab === 'ad_dm') {
      query.interactionType = 'ad_dm';
    } else if (categoryTab === 'ad_comment') {
      query.interactionType = 'ad_comment';
    } else if (categoryTab === 'story_interactions') {
      query.interactionType = 'ad_story_interaction';
    } else if (categoryTab === 'unverified') {
      query.$or = [
        { attributionStatus: { $in: ['unknown', 'ambiguous', 'unavailable'] } },
        { source: { $in: ['organic', 'unknown'] } },
      ];
    } else if (categoryTab === 'private_reply_eligible') {
      // Find comment responses created in the last 7 days that haven't received a private reply
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      query.interactionType = 'ad_comment';
      query.privateReplySentAt = { $exists: false };
      query.lastInteractionAt = { $gte: sevenDaysAgo };
    }

    // Search filter across username, customerName, message, comment, ad name
    if (search && search.trim()) {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [
        { username: regex },
        { customerName: regex },
        { firstMessage: regex },
        { originalComment: regex },
        { adName: regex },
        { campaignName: regex },
      ];
    }

    // Specific filters
    if (campaignId && campaignId !== 'all') {
      query.campaignId = campaignId;
    }
    if (adId && adId !== 'all') {
      query.adId = adId;
    }
    if (adSetId && adSetId !== 'all') {
      query.adSetId = adSetId;
    }
    if (leadStatus && leadStatus !== 'all') {
      query.leadStatus = leadStatus;
    }
    if (assignedTo && assignedTo !== 'all') {
      if (assignedTo === 'unassigned') {
        query.assignedTo = { $exists: false };
      } else {
        query.assignedTo = new mongoose.Types.ObjectId(assignedTo);
      }
    }
    if (readStatus && readStatus !== 'all') {
      query.isRead = readStatus === 'read';
    }

    // Date range filter
    if (dateFrom || dateTo) {
      query.lastInteractionAt = query.lastInteractionAt || {};
      if (dateFrom) query.lastInteractionAt.$gte = new Date(dateFrom);
      if (dateTo) query.lastInteractionAt.$lte = new Date(dateTo);
    }

    const sortConfig: any = {};
    sortConfig[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const skip = (Math.max(1, page) - 1) * limit;

    const [items, total] = await Promise.all([
      InstagramAdResponse.find(query)
        .populate('assignedTo', 'firstName lastName email profilePictureUrl')
        .populate('contactId', 'username fullName profilePictureUrl email phone whatsappId tags')
        .sort(sortConfig)
        .skip(skip)
        .limit(limit),
      InstagramAdResponse.countDocuments(query),
    ]);

    return {
      items,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Retrieves aggregated statistics from MongoDB for the Ads Responses dashboard
   */
  async getStats(workspaceId: string) {
    const wsId = new mongoose.Types.ObjectId(workspaceId);

    const [
      totalAdResponses,
      newAdDMs,
      adComments,
      pendingReplies,
      repliedResponses,
      convertedLeads,
      verifiedPaidCount,
    ] = await Promise.all([
      InstagramAdResponse.countDocuments({ workspaceId: wsId }),
      InstagramAdResponse.countDocuments({
        workspaceId: wsId,
        interactionType: 'ad_dm',
        leadStatus: { $in: ['new', 'unread'] },
      }),
      InstagramAdResponse.countDocuments({
        workspaceId: wsId,
        interactionType: 'ad_comment',
      }),
      InstagramAdResponse.countDocuments({
        workspaceId: wsId,
        leadStatus: { $in: ['new', 'unread', 'interested'] },
      }),
      InstagramAdResponse.countDocuments({
        workspaceId: wsId,
        leadStatus: 'replied',
      }),
      InstagramAdResponse.countDocuments({
        workspaceId: wsId,
        leadStatus: 'converted',
      }),
      InstagramAdResponse.countDocuments({
        workspaceId: wsId,
        source: 'paid_ad',
        attributionStatus: { $in: ['verified_direct_referral', 'verified_media_mapping'] },
      }),
    ]);

    return {
      totalAdResponses,
      newAdDMs,
      adComments,
      pendingReplies,
      repliedResponses,
      convertedLeads,
      verifiedPaidCount,
    };
  }

  /**
   * Retrieves full details for a single Ads Response including original comment and eligibility
   */
  async getResponseById(workspaceId: string, responseId: string) {
    const adResponse = await InstagramAdResponse.findOne({
      _id: responseId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    })
      .populate('assignedTo', 'firstName lastName email profilePictureUrl')
      .populate('contactId');

    if (!adResponse) {
      throw new NotFoundError('Ads response record not found');
    }

    let commentDetails = null;
    let privateReplyEligibility = null;

    if (adResponse.commentId) {
      const comment = await Comment.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramCommentId: adResponse.commentId,
      });

      if (comment) {
        commentDetails = comment;
        privateReplyEligibility = instagramAdsReplyService.checkPrivateReplyEligibility(comment);
      }
    }

    return {
      adResponse,
      commentDetails,
      privateReplyEligibility,
    };
  }

  /**
   * Retrieves complete DM conversation history if an active conversation exists
   */
  async getConversationForResponse(workspaceId: string, responseId: string) {
    const adResponse = await InstagramAdResponse.findOne({
      _id: responseId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!adResponse) {
      throw new NotFoundError('Ads response record not found');
    }

    let conversation = null;
    if (adResponse.conversationId) {
      conversation = await Conversation.findOne({
        _id: adResponse.conversationId,
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      });
    }

    if (!conversation) {
      conversation = await Conversation.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: adResponse.instagramAccountId,
        participantIgsid: adResponse.customerInstagramId,
      });
    }

    if (!conversation) {
      return {
        conversation: null,
        messages: [],
      };
    }

    const messages = await Message.find({
      conversationId: conversation._id,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    })
      .sort({ sentAt: 1 })
      .limit(100);

    return {
      conversation,
      messages,
    };
  }

  /**
   * Updates lead status for an Ad Response and triggers automation workflows
   */
  async updateLeadStatus(workspaceId: string, responseId: string, leadStatus: AdLeadStatus) {
    const validStatuses: AdLeadStatus[] = [
      'new',
      'unread',
      'replied',
      'interested',
      'qualified',
      'converted',
      'lost',
    ];

    if (!validStatuses.includes(leadStatus)) {
      throw new BadRequestError(`Invalid lead status: ${leadStatus}`);
    }

    const adResponse = await InstagramAdResponse.findOneAndUpdate(
      {
        _id: responseId,
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      },
      {
        $set: {
          leadStatus,
          isRead: true,
        },
      },
      { new: true }
    )
      .populate('assignedTo', 'firstName lastName email')
      .populate('contactId');

    if (!adResponse) {
      throw new NotFoundError('Ads response record not found');
    }

    socketService.emitToWorkspace(workspaceId, 'ads_response:updated', adResponse);

    // Trigger Automations
    try {
      await automationService.dispatchTrigger({
        workspaceId,
        instagramAccountId: adResponse.instagramAccountId.toString(),
        triggerType: leadStatus === 'converted' ? 'ad_lead_converted' : 'ad_lead_status_changed',
        eventData: {
          responseId: adResponse._id.toString(),
          contactId: adResponse.contactId?._id?.toString(),
          username: adResponse.username,
          leadStatus,
          adId: adResponse.adId,
          campaignName: adResponse.campaignName,
        },
        sourceEventId: `status_update_${Date.now()}`,
      });
    } catch (e: any) {
      // ignore automation trigger errors
    }

    return adResponse;
  }

  /**
   * Assigns an Ads Response to a team member
   */
  async assignResponse(workspaceId: string, responseId: string, assignedToUserId?: string) {
    const update: any = {};
    if (assignedToUserId && assignedToUserId !== 'unassigned') {
      update.assignedTo = new mongoose.Types.ObjectId(assignedToUserId);
    } else {
      update.$unset = { assignedTo: 1 };
    }

    const adResponse = await InstagramAdResponse.findOneAndUpdate(
      {
        _id: responseId,
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      },
      update,
      { new: true }
    )
      .populate('assignedTo', 'firstName lastName email profilePictureUrl')
      .populate('contactId');

    if (!adResponse) {
      throw new NotFoundError('Ads response record not found');
    }

    socketService.emitToWorkspace(workspaceId, 'ads_response:updated', adResponse);
    return adResponse;
  }

  /**
   * Marks an Ads Response as read or unread
   */
  async markRead(workspaceId: string, responseId: string, isRead = true) {
    const adResponse = await InstagramAdResponse.findOneAndUpdate(
      {
        _id: responseId,
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      },
      {
        $set: { isRead },
      },
      { new: true }
    );

    if (!adResponse) {
      throw new NotFoundError('Ads response record not found');
    }

    socketService.emitToWorkspace(workspaceId, 'ads_response:updated', adResponse);
    return adResponse;
  }
}

export const adsResponseService = new AdsResponseService();

