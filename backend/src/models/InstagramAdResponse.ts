import mongoose, { Schema, Document, Model } from 'mongoose';

export type AdInteractionType = 'ad_dm' | 'ad_comment' | 'ad_story_interaction';
export type AdSourceType = 'paid_ad' | 'organic' | 'unknown';
export type AdAttributionStatus =
  | 'verified_direct_referral'
  | 'verified_media_mapping'
  | 'ambiguous'
  | 'unknown'
  | 'unavailable';

export type AdLeadStatus =
  | 'new'
  | 'unread'
  | 'replied'
  | 'interested'
  | 'qualified'
  | 'converted'
  | 'lost';

export interface IInstagramAdResponse extends Document {
  workspaceId: mongoose.Types.ObjectId;
  instagramAccountId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  conversationId?: mongoose.Types.ObjectId;
  channel: 'instagram';
  interactionType: AdInteractionType;
  source: AdSourceType;
  attributionStatus: AdAttributionStatus;
  customerInstagramId: string; // IGSID
  username: string;
  customerName?: string;
  profilePictureUrl?: string;

  // External identifiers
  messageId?: string;
  commentId?: string;
  mediaId?: string;
  mediaPermalink?: string;
  storyId?: string;

  // Meta Ads Attribution Details
  adId?: string;
  adName?: string;
  campaignId?: string;
  campaignName?: string;
  adSetId?: string;
  adSetName?: string;
  creativeId?: string;
  creativeThumbnailUrl?: string;
  adDestination?: string;

  // Interaction Content
  firstMessage?: string;
  originalComment?: string;

  // Management & CRM
  assignedTo?: mongoose.Types.ObjectId;
  leadStatus: AdLeadStatus;
  isRead: boolean;

  // Reply History Tracking
  publicReplySentAt?: Date;
  publicReplyText?: string;
  privateReplySentAt?: Date;
  privateReplyText?: string;
  dmReplySentAt?: Date;

  firstResponseAt?: Date;
  lastInteractionAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InstagramAdResponseSchema = new Schema<IInstagramAdResponse>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    instagramAccountId: {
      type: Schema.Types.ObjectId,
      ref: 'InstagramAccount',
      required: true,
      index: true,
    },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', index: true },
    channel: { type: String, default: 'instagram' },
    interactionType: {
      type: String,
      enum: ['ad_dm', 'ad_comment', 'ad_story_interaction'],
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: ['paid_ad', 'organic', 'unknown'],
      default: 'unknown',
      index: true,
    },
    attributionStatus: {
      type: String,
      enum: [
        'verified_direct_referral',
        'verified_media_mapping',
        'ambiguous',
        'unknown',
        'unavailable',
      ],
      default: 'unknown',
      index: true,
    },
    customerInstagramId: { type: String, required: true, trim: true, index: true },
    username: { type: String, required: true, trim: true, lowercase: true, index: true },
    customerName: { type: String, trim: true },
    profilePictureUrl: { type: String },

    messageId: { type: String, trim: true, index: true },
    commentId: { type: String, trim: true, index: true },
    mediaId: { type: String, trim: true, index: true },
    mediaPermalink: { type: String, trim: true },
    storyId: { type: String, trim: true },

    adId: { type: String, trim: true, index: true },
    adName: { type: String, trim: true },
    campaignId: { type: String, trim: true, index: true },
    campaignName: { type: String, trim: true },
    adSetId: { type: String, trim: true },
    adSetName: { type: String, trim: true },
    creativeId: { type: String, trim: true },
    creativeThumbnailUrl: { type: String },
    adDestination: { type: String },

    firstMessage: { type: String, trim: true },
    originalComment: { type: String, trim: true },

    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    leadStatus: {
      type: String,
      enum: ['new', 'unread', 'replied', 'interested', 'qualified', 'converted', 'lost'],
      default: 'new',
      index: true,
    },
    isRead: { type: Boolean, default: false, index: true },

    publicReplySentAt: { type: Date },
    publicReplyText: { type: String },
    privateReplySentAt: { type: Date },
    privateReplyText: { type: String },
    dmReplySentAt: { type: Date },

    firstResponseAt: { type: Date },
    lastInteractionAt: { type: Date, default: Date.now, index: true },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for high-speed tenant-scoped filtering and stats
InstagramAdResponseSchema.index({ workspaceId: 1, lastInteractionAt: -1 });
InstagramAdResponseSchema.index({ workspaceId: 1, interactionType: 1, lastInteractionAt: -1 });
InstagramAdResponseSchema.index({ workspaceId: 1, leadStatus: 1, lastInteractionAt: -1 });
InstagramAdResponseSchema.index({ workspaceId: 1, adId: 1 });
InstagramAdResponseSchema.index({ workspaceId: 1, commentId: 1 }, { sparse: true });
InstagramAdResponseSchema.index({ workspaceId: 1, messageId: 1 }, { sparse: true });

export const InstagramAdResponse: Model<IInstagramAdResponse> =
  mongoose.models.InstagramAdResponse ||
  mongoose.model<IInstagramAdResponse>('InstagramAdResponse', InstagramAdResponseSchema);

