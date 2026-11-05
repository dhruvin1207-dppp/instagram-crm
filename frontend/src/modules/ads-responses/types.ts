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

export interface InstagramAdResponseItem {
  _id: string;
  workspaceId: string;
  instagramAccountId: string;
  contactId?: {
    _id: string;
    username: string;
    fullName?: string;
    profilePictureUrl?: string;
    email?: string;
    phone?: string;
    whatsappId?: string;
    tags?: string[];
  };
  conversationId?: string;
  channel: 'instagram';
  interactionType: AdInteractionType;
  source: AdSourceType;
  attributionStatus: AdAttributionStatus;
  customerInstagramId: string;
  username: string;
  customerName?: string;
  profilePictureUrl?: string;

  messageId?: string;
  commentId?: string;
  mediaId?: string;
  mediaPermalink?: string;
  storyId?: string;

  adId?: string;
  adName?: string;
  campaignId?: string;
  campaignName?: string;
  adSetId?: string;
  adSetName?: string;
  creativeId?: string;
  creativeThumbnailUrl?: string;
  adDestination?: string;

  firstMessage?: string;
  originalComment?: string;

  assignedTo?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    profilePictureUrl?: string;
  };
  leadStatus: AdLeadStatus;
  isRead: boolean;

  publicReplySentAt?: string;
  publicReplyText?: string;
  privateReplySentAt?: string;
  privateReplyText?: string;
  dmReplySentAt?: string;

  firstResponseAt?: string;
  lastInteractionAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdsStats {
  totalAdResponses: number;
  newAdDMs: number;
  adComments: number;
  pendingReplies: number;
  repliedResponses: number;
  convertedLeads: number;
  verifiedPaidCount: number;
}

export interface PrivateReplyEligibility {
  eligible: boolean;
  reason?: string;
  alreadyReplied: boolean;
  withinWindow: boolean;
  remainingMs: number;
}

