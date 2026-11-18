export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface ModulePermission {
  id: string;
  label: string;
  description: string;
}

export const ALL_MODULE_PERMISSIONS: ModulePermission[] = [
  { id: 'overview', label: 'Overview', description: 'Dashboard metrics, activity & quick stats' },
  { id: 'inbox', label: 'Inbox', description: 'Instagram Direct Messages, conversations & replies' },
  { id: 'contacts', label: 'Contacts', description: 'Customer audience, custom fields & tags' },
  { id: 'engagement', label: 'Engagement', description: 'Comments, story mentions & post interactions' },
  { id: 'automation', label: 'Automation', description: 'Flow builder, basic automations & sequences' },
  { id: 'ads_responses', label: 'Ads Responses', description: 'Instagram ads automated replies & rules' },
  { id: 'analytics', label: 'Analytics', description: 'Performance reports, graphs & metrics' },
  { id: 'settings', label: 'Settings', description: 'Workspace settings, accounts & integrations' },
];

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  defaultWorkspaceId?: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  permissions?: string[];
  timezone?: string;
  accountLimit?: number;
  settings?: {
    notificationsEnabled: boolean;
    autoAssignConversations: boolean;
    defaultReplyWindowHours: number;
  };
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: WorkspaceRole;
  permissions?: string[];
  status: 'active' | 'invited' | 'suspended';
  joinedAt: string;
}

export type InstagramConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'invalid_credentials'
  | 'permission_required'
  | 'token_expired'
  | 'webhook_not_verified'
  | 'disconnected'
  | 'connection_error';

export type AuthMethod = 'manual_token' | 'oauth_facebook' | 'oauth_instagram' | 'custom_app';

export interface InstagramAccount {
  id: string;
  workspaceId: string;
  accountName: string;
  username: string;
  instagramAccountId: string;
  facebookPageId?: string;
  authenticationMethod: AuthMethod;
  connectionStatus: InstagramConnectionStatus;
  webhookVerificationStatus: 'verified' | 'pending' | 'failed' | 'not_configured';
  isDefault: boolean;
  profilePictureUrl?: string;
  followersCount: number;
  mediaCount: number;
  tokenExpiresAt?: string;
  lastConnectionCheckAt?: string;
  lastError?: {
    message: string;
    code?: string | number;
    timestamp: string;
  };
  maskedToken: string;
  hasCustomApp: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ContactNote {
  _id: string;
  content: string;
  authorId: {
    _id: string;
    name: string;
    avatarUrl?: string;
  };
  createdAt: string;
}

export interface Contact {
  _id: string;
  workspaceId: string;
  instagramAccountId: {
    _id: string;
    accountName: string;
    username: string;
    profilePictureUrl?: string;
  };
  instagramScopedId: string;
  username: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  profilePictureUrl?: string;
  isVerified?: boolean;
  tags: string[];
  notes: ContactNote[];
  conversationCount: number;
  lastInteractionAt: string;
  status: 'active' | 'archived' | 'blocked';
  email?: string;
  phone?: string;
  whatsappId?: string;
  emailOptIn?: boolean;
  emailOptInAt?: string;
  smsOptIn?: boolean;
  smsOptInAt?: string;
  whatsappOptIn?: boolean;
  whatsappOptInAt?: string;
  customFields?: Record<string, any>;
  assignedTo?: {
    _id: string;
    name: string;
    email: string;
    avatarUrl?: string;
  };
  followUpDate?: string;
  followUpNotes?: string;
  followUpStatus?: 'pending' | 'completed' | 'overdue';
  followUpCompletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ConversationStatus = 'open' | 'unread' | 'resolved' | 'archived' | 'closed';

export interface Conversation {
  _id: string;
  workspaceId: string;
  instagramAccountId: {
    _id: string;
    accountName: string;
    username: string;
    profilePictureUrl?: string;
    connectionStatus: InstagramConnectionStatus;
  };
  contactId: Contact;
  participantIgsid: string;
  status: ConversationStatus;
  assignedTo?: {
    _id: string;
    name: string;
    email: string;
    avatarUrl?: string;
  };
  followUpDate?: string;
  followUpNotes?: string;
  followUpStatus?: 'pending' | 'completed' | 'overdue';
  followUpCompletedAt?: string;
  lastMessagePreview?: string;
  lastMessageAt: string;
  lastMessageSender: 'contact' | 'user' | 'system';
  unreadCount: number;
  tags: string[];
  isStarred: boolean;
  replyWindowExpiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageAttachment {
  type: 'image' | 'video' | 'audio' | 'file' | 'share';
  url: string;
  previewUrl?: string;
  title?: string;
}

export interface Message {
  _id: string;
  workspaceId: string;
  instagramAccountId: string;
  conversationId: string;
  contactId: string;
  senderType: 'contact' | 'user' | 'system';
  senderUserId?: {
    _id: string;
    name: string;
    avatarUrl?: string;
  };
  instagramMessageId?: string;
  messageType: 'text' | 'image' | 'video' | 'audio' | 'story_mention' | 'story_share' | 'file';
  text?: string;
  attachments: MessageAttachment[];
  deliveryStatus: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  failureReason?: string;
  sentAt: string;
  isEcho: boolean;
}

export interface Comment {
  _id: string;
  workspaceId: string;
  instagramAccountId: {
    _id: string;
    accountName: string;
    username: string;
  };
  contactId?: string;
  instagramCommentId: string;
  mediaId: string;
  mediaPermalink?: string;
  mediaType: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  text: string;
  from: {
    id: string;
    username: string;
  };
  parentCommentId?: string;
  repliesCount: number;
  replyStatus: 'unanswered' | 'replied' | 'ignored';
  replyText?: string;
  repliedAt?: string;
  repliedBy?: {
    _id: string;
    name: string;
    avatarUrl?: string;
  };
  postedAt: string;
}

export interface EngagementEvent {
  _id: string;
  workspaceId: string;
  instagramAccountId: {
    _id: string;
    accountName: string;
    username: string;
    profilePictureUrl?: string;
  };
  eventType: 'comment' | 'mention' | 'story_reply' | 'story_mention' | 'message' | 'reaction';
  actor: {
    igsid: string;
    username: string;
    avatarUrl?: string;
  };
  contentPreview?: string;
  targetId?: string;
  status: 'new' | 'reviewed' | 'actioned';
  occurredAt: string;
}

export type AutomationTriggerType =
  | 'new_message'
  | 'new_comment'
  | 'keyword_match'
  | 'story_mention'
  | 'contact_tagged'
  | 'manual_trigger';

export type AutomationActionType =
  | 'send_dm'
  | 'reply_comment'
  | 'add_tag'
  | 'update_status'
  | 'assign_conversation'
  | 'create_notification'
  | 'call_webhook';

export interface AutomationAction {
  id: string;
  type: AutomationActionType;
  config: Record<string, any>;
  order: number;
}

export interface AutomationFolder {
  _id: string;
  workspaceId: string;
  createdBy: string;
  name: string;
  color?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Automation {
  _id: string;
  workspaceId: string;
  instagramAccountId?: {
    _id: string;
    accountName: string;
    username: string;
  };
  folderId?: {
    _id: string;
    name: string;
    color?: string;
  };
  name: string;
  description?: string;
  triggerType: AutomationTriggerType;
  triggerConfiguration: {
    keywords?: string[];
    matchType?: 'exact' | 'contains' | 'regex';
    postIds?: string[];
    replyText?: string;
    linkUrl?: string;
    [key: string]: any;
  };
  actions: AutomationAction[];
  nodes?: any[];
  edges?: any[];
  stats?: {
    runs: number;
    ctr: number;
  };
  isTrash?: boolean;
  status: 'active' | 'draft' | 'paused';
  executionCount: number;
  lastExecutedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationExecution {
  _id: string;
  workspaceId: string;
  automationId: string;
  instagramAccountId?: string;
  executionStatus: 'completed' | 'failed' | 'skipped' | 'pending';
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
  triggerEventSummary?: string;
  actionsExecuted: {
    actionType: string;
    status: 'success' | 'failed' | 'skipped';
    output?: any;
    error?: string;
  }[];
  sanitizedError?: string;
}

export interface DashboardSummary {
  connectedAccounts: number;
  healthyAccounts: number;
  totalContacts: number;
  openConversations: number;
  unreadConversations: number;
  totalUnreadCount: number;
  commentsReceived: number;
  activeAutomations: number;
  accountsHealth: {
    id: string;
    name: string;
    username: string;
    status: InstagramConnectionStatus;
    webhookStatus: string;
  }[];
}

