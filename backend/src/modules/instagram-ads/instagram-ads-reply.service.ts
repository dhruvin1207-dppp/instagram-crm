import mongoose from 'mongoose';
import { InstagramAdResponse, IInstagramAdResponse } from '../../models/InstagramAdResponse.js';
import { Comment, IComment } from '../../models/Comment.js';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { Conversation } from '../../models/Conversation.js';
import { conversationService } from '../conversations/conversation.service.js';
import { MetaApiService } from '../../services/meta-api.service.js';
import { decrypt } from '../../utils/crypto.js';
import { socketService } from '../../config/socket.js';
import { logger } from '../../utils/logger.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

export interface PrivateReplyEligibility {
  eligible: boolean;
  reason?: string;
  alreadyReplied: boolean;
  withinWindow: boolean;
  remainingMs: number;
}

export class InstagramAdsReplyService {
  /**
   * Evaluates authoritative server-side eligibility for Meta's Instagram Private Reply API
   * Platform rules:
   * 1. Only 1 private reply allowed per comment.
   * 2. Must be sent within 7 days of comment creation time.
   */
  checkPrivateReplyEligibility(comment: IComment): PrivateReplyEligibility {
    const now = Date.now();
    const commentCreatedAt = new Date(comment.postedAt || (comment as any).createdAt).getTime();
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const timeSinceComment = now - commentCreatedAt;
    const withinWindow = timeSinceComment <= SEVEN_DAYS_MS;
    const remainingMs = Math.max(0, SEVEN_DAYS_MS - timeSinceComment);
    const alreadyReplied = comment.privateReplyStatus === 'sent' || Boolean(comment.privateReplySentAt);

    if (alreadyReplied) {
      return {
        eligible: false,
        reason: 'A private reply has already been sent to this comment. Meta restricts private replies to 1 per comment.',
        alreadyReplied: true,
        withinWindow,
        remainingMs,
      };
    }

    if (!withinWindow) {
      return {
        eligible: false,
        reason: 'The 7-day Meta eligibility window for sending a private reply to this comment has expired.',
        alreadyReplied: false,
        withinWindow: false,
        remainingMs: 0,
      };
    }

    return {
      eligible: true,
      alreadyReplied: false,
      withinWindow: true,
      remainingMs,
    };
  }

  /**
   * Sends a public comment reply via official Meta Graph API: POST /{COMMENT_ID}/replies
   */
  async sendPublicCommentReply(
    workspaceId: string,
    responseId: string,
    userId: string,
    message: string
  ) {
    if (!message || !message.trim()) {
      throw new BadRequestError('Reply message cannot be empty');
    }

    const adResponse = await InstagramAdResponse.findOne({
      _id: responseId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!adResponse) {
      throw new NotFoundError('Ads Response record not found');
    }

    if (!adResponse.commentId) {
      throw new BadRequestError('This interaction does not have an associated comment to reply to');
    }

    const comment = await Comment.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      instagramCommentId: adResponse.commentId,
    });

    if (!comment) {
      throw new NotFoundError('Original comment record not found');
    }

    const account = await InstagramAccount.findById(adResponse.instagramAccountId);
    if (!account) {
      throw new NotFoundError('Connected Instagram account not found');
    }

    const plainToken = decrypt(account.encryptedAccessToken);
    const isMock = plainToken.startsWith('mock_');

    if (!isMock) {
      try {
        const metaApi = new MetaApiService(plainToken);
        await metaApi.replyToComment(comment.instagramCommentId, message.trim());
      } catch (err: any) {
        logger.error(`Meta API public comment reply failed: ${err.message}`);
        throw new BadRequestError(`Meta failed to post comment reply: ${err.message}`);
      }
    }

    // Persist to Comment collection
    comment.replyStatus = 'replied';
    comment.replyText = message.trim();
    comment.repliedAt = new Date();
    comment.repliedBy = new mongoose.Types.ObjectId(userId);
    comment.publicReplies = comment.publicReplies || [];
    comment.publicReplies.push({
      message: message.trim(),
      repliedAt: new Date(),
      repliedBy: new mongoose.Types.ObjectId(userId),
    });
    await comment.save();

    // Update Ads Response record
    adResponse.publicReplySentAt = new Date();
    adResponse.publicReplyText = message.trim();
    adResponse.leadStatus = adResponse.leadStatus === 'new' ? 'replied' : adResponse.leadStatus;
    if (!adResponse.firstResponseAt) {
      adResponse.firstResponseAt = new Date();
    }
    await adResponse.save();

    // Emit real-time notification
    socketService.emitToWorkspace(workspaceId, 'ads_response:updated', adResponse);
    socketService.emitToWorkspace(workspaceId, 'engagement:comment', comment);

    return {
      success: true,
      adResponse,
      comment,
    };
  }

  /**
   * Sends an official private DM reply to a comment via Meta API: POST /{ACCOUNT_ID}/messages
   * with recipient: { comment_id }
   */
  async sendPrivateCommentReply(
    workspaceId: string,
    responseId: string,
    userId: string,
    text: string
  ) {
    if (!text || !text.trim()) {
      throw new BadRequestError('Private reply text cannot be empty');
    }

    const adResponse = await InstagramAdResponse.findOne({
      _id: responseId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!adResponse) {
      throw new NotFoundError('Ads Response record not found');
    }

    if (!adResponse.commentId) {
      throw new BadRequestError('This interaction does not have an associated comment for private reply');
    }

    const comment = await Comment.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      instagramCommentId: adResponse.commentId,
    });

    if (!comment) {
      throw new NotFoundError('Original comment record not found');
    }

    // Server-side strict eligibility check
    const eligibility = this.checkPrivateReplyEligibility(comment);
    if (!eligibility.eligible) {
      throw new BadRequestError(eligibility.reason || 'Comment is not eligible for private reply');
    }

    const account = await InstagramAccount.findById(adResponse.instagramAccountId);
    if (!account) {
      throw new NotFoundError('Connected Instagram account not found');
    }

    const plainToken = decrypt(account.encryptedAccessToken);
    const isMock = plainToken.startsWith('mock_');
    let messageId = `mid_priv_${Date.now()}`;

    if (!isMock) {
      try {
        const metaApi = new MetaApiService(plainToken);
        const res = await metaApi.sendPrivateReplyToComment(
          account.instagramAccountId,
          comment.instagramCommentId,
          text.trim()
        );
        messageId = res.message_id || messageId;
      } catch (err: any) {
        logger.error(`Meta API private comment reply failed: ${err.message}`);
        comment.privateReplyStatus = 'failed';
        comment.privateReplyError = err.message;
        await comment.save();
        throw new BadRequestError(`Meta failed to send private reply: ${err.message}`);
      }
    }

    // Record successful private reply
    comment.privateReplyStatus = 'sent';
    comment.privateReplySentAt = new Date();
    comment.privateReplyMessageId = messageId;
    comment.privateReplyError = undefined;
    await comment.save();

    // Update Ads Response record
    adResponse.privateReplySentAt = new Date();
    adResponse.privateReplyText = text.trim();
    adResponse.leadStatus = adResponse.leadStatus === 'new' ? 'replied' : adResponse.leadStatus;
    if (!adResponse.firstResponseAt) {
      adResponse.firstResponseAt = new Date();
    }
    await adResponse.save();

    // Emit real-time notification
    socketService.emitToWorkspace(workspaceId, 'ads_response:updated', adResponse);
    socketService.emitToWorkspace(workspaceId, 'engagement:comment', comment);

    return {
      success: true,
      messageId,
      adResponse,
      comment,
    };
  }

  /**
   * Sends a Direct Message reply to an ongoing Instagram conversation thread
   */
  async sendDirectMessageReply(
    workspaceId: string,
    responseId: string,
    userId: string,
    text: string,
    attachments: any[] = []
  ) {
    const adResponse = await InstagramAdResponse.findOne({
      _id: responseId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!adResponse) {
      throw new NotFoundError('Ads Response record not found');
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
      throw new BadRequestError(
        'No active DM conversation thread found for this contact. If this is a comment, use Public Reply or Private Reply instead.'
      );
    }

    // Reuse existing conversationService.sendMessage (which checks 24hr window, sends via Meta, saves message, notifies socket)
    const messageDoc = await conversationService.sendMessage(
      workspaceId,
      conversation._id.toString(),
      userId,
      text,
      attachments
    );

    // Update Ads Response
    adResponse.dmReplySentAt = new Date();
    adResponse.leadStatus = adResponse.leadStatus === 'new' ? 'replied' : adResponse.leadStatus;
    if (!adResponse.firstResponseAt) {
      adResponse.firstResponseAt = new Date();
    }
    if (!adResponse.conversationId) {
      adResponse.conversationId = conversation._id;
    }
    await adResponse.save();

    socketService.emitToWorkspace(workspaceId, 'ads_response:updated', adResponse);

    return {
      success: true,
      message: messageDoc,
      adResponse,
    };
  }
}

export const instagramAdsReplyService = new InstagramAdsReplyService();

