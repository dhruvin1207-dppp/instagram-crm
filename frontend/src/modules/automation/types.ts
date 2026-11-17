export type AutomationGoal = 'all' | 'followers' | 'engage' | 'traffic';
export type AutomationTriggerFilter = 'all' | 'comment' | 'dm' | 'story' | 'live';

export type TriggerCategory = 'instagram' | 'contact_event';

export interface TriggerOption {
  id: string;
  category: TriggerCategory;
  categoryLabel: string;
  name: string;
  icon?: string;
}

export interface AutomationTemplate {
  id: string;
  title: string;
  description: string;
  goal: AutomationGoal;
  triggerCategory: AutomationTriggerFilter;
  isPopular?: boolean;
  isQuickAutomation?: boolean;
  nodes: any[];
  edges: any[];
}

// Post or Reel Comment Trigger Types
export type PostReelSelectionType =
  | 'SPECIFIC_POST_OR_REEL'
  | 'ALL_POSTS_AND_REELS'
  | 'NEXT_POST_OR_REEL';

export type PostReelConditionType = 'SPECIFIC_KEYWORDS' | 'ANY_COMMENT';

export type PostReelReplyType = 'RANDOM_MULTIPLE' | null;

export interface InstagramMediaItem {
  media_id: string;
  media_type: 'POST' | 'REEL' | 'CAROUSEL';
  thumbnail_url: string;
  caption: string;
  timestamp?: string;
  permalink?: string;
}

export interface PostReelStep1Config {
  selection_type: PostReelSelectionType;
  media?: InstagramMediaItem | null;
  media_id?: string | null;
  media_type?: 'POST' | 'REEL' | 'CAROUSEL' | null;
  thumbnail_url?: string | null;
  caption?: string | null;
}

export interface PostReelStep2Config {
  condition_type: PostReelConditionType;
  include_keywords: string[];
  exclude_keywords: string[];
}

export interface PostReelStep3Config {
  public_reply_enabled: boolean;
  reply_type: PostReelReplyType;
  replies: string[];
}

export interface PostReelCommentTriggerConfig {
  name: string;
  selection_type: PostReelSelectionType;
  media?: InstagramMediaItem | null;
  current_step?: number;
  step_1: PostReelStep1Config;
  step_2: PostReelStep2Config;
  step_3: PostReelStep3Config;
  configured: boolean;
}

// Story Reply Trigger Types
export type StorySelectionType = 'ALL_STORIES' | 'SPECIFIC_STORY';

export type StoryReplyConditionType =
  | 'REPLY_ANY_WORD_OR_REACTION'
  | 'REPLY_SPECIFIC_WORDS_OR_REACTION';

export interface InstagramStoryItem {
  story_id: string;
  media_type: 'IMAGE' | 'VIDEO';
  thumbnail_url: string;
  timestamp: string;
  permalink?: string;
}

export interface StoryReplyTriggerConfig {
  name: string;
  story_selection: StorySelectionType;
  story_id?: string | null;
  selected_story?: InstagramStoryItem | null;
  reply_condition: StoryReplyConditionType;
  keywords: string[];
  delay_seconds: number;
  automatically_like_replies: boolean;
  configured: boolean;
}

// User Sends a Message Trigger Types
export type MessageOperator =
  | 'MESSAGE_IS'
  | 'MESSAGE_CONTAINS'
  | 'MESSAGE_CONTAINS_WHOLE_WORD'
  | 'MESSAGE_BEGINS_WITH'
  | 'MESSAGE_DOES_NOT_CONTAIN';

export interface MessageCondition {
  id: string;
  operator: MessageOperator;
  value: string;
}

export interface UserSendsMessageTriggerConfig {
  name: string;
  keywords: string[];
  conditions: MessageCondition[];
  condition_logic: 'AND';
  configured: boolean;
}

// Instagram Ads Trigger Types
export interface InstagramAdsTriggerConfig {
  name: string;
  configured: boolean;
}

// Instagram Live Comments Trigger Types
export type LiveCommentsMatchType =
  | 'ANY_MESSAGE_OR_REACTION'
  | 'MESSAGE_IS'
  | 'MESSAGE_CONTAINS'
  | 'MESSAGE_CONTAINS_WHOLE_WORD'
  | 'MESSAGE_BEGINS_WITH';

export interface LiveCommentsTriggerConfig {
  name: string;
  trigger_name: string;
  match_type: LiveCommentsMatchType;
  keywords: string[];
  configured: boolean;
}

// Custom User Field Types (for Save data to dropdown)
export type CustomFieldDataType = 'text' | 'number' | 'date' | 'boolean';

export interface CustomUserField {
  _id: string;
  name: string;
  type: CustomFieldDataType;
  description?: string;
  defaultValue?: string;
}

// Instagram Referral URL Trigger Types
export interface InstagramReferralUrlTriggerConfig {
  name: string;
  trigger_name: string;
  referral_code: string;
  referral_url: string;
  additional_settings: boolean;
  custom_url: string;
  custom_user_field_id?: string;
  custom_user_field_name?: string;
  configured: boolean;
}

export interface TriggerItem {
  id: string;
  category: TriggerCategory;
  type: string;
  name: string;
  categoryLabel: string;
  configured: boolean;
  // Referral URL details
  referral_code?: string;
  referral_url?: string;
  additional_settings?: boolean;
  custom_url?: string;
  custom_user_field_id?: string;
  custom_user_field_name?: string;
  // Live Comments details
  trigger_name?: string;
  match_type?: LiveCommentsMatchType;
  // Post or Reel Comment details
  selection_type?: PostReelSelectionType;
  media?: InstagramMediaItem | null;
  current_step?: number;
  step_1?: PostReelStep1Config;
  step_2?: PostReelStep2Config;
  step_3?: PostReelStep3Config;
  // Story Reply details
  story_selection?: StorySelectionType;
  story_id?: string | null;
  selected_story?: InstagramStoryItem | null;
  reply_condition?: StoryReplyConditionType;
  keywords?: string[];
  delay_seconds?: number;
  automatically_like_replies?: boolean;
  // User Sends a Message details
  conditions?: MessageCondition[];
  condition_logic?: 'AND';
  [key: string]: any;
}

// Content Block Types for Instagram Send Message node
export type ContentBlockType =
  | 'text'
  | 'image'
  | 'pdf'
  | 'delay'
  | 'data_collection'
  | 'audio'
  | 'video'
  | 'card'
  | 'gallery'
  | 'dynamic';

export type DataCollectionReplyType =
  | 'Text'
  | 'Email'
  | 'Phone'
  | 'Multiple Choice'
  | 'Number'
  | 'First name'
  | 'Last name'
  | 'URL'
  | 'Image'
  | 'Date'
  | 'Date and time';

export interface MultipleChoiceOption {
  id: string;
  label: string;
}

export interface DataCollectionConfig {
  replyType: DataCollectionReplyType;
  question: string;
  saveToCustomField?: string;
  actionsOnSuccess?: boolean;
  expirationMinutes: number;
  retryCount: number;
  // Email settings
  saveEmailToSystemField?: boolean;
  emailOptIn?: boolean;
  // Phone settings
  savePhoneAsWhatsAppId?: boolean;
  savePhoneToSystemField?: boolean;
  smsOptIn?: boolean;
  // Multiple Choice settings
  allowFreeText?: boolean;
  options?: MultipleChoiceOption[];
  // First Name & Last Name settings
  saveToSystemField?: boolean;
  // Date & Date and Time settings
  buttonText?: string;
  // Retry message & skip
  retryMessage?: string;
  skipEnabled?: boolean;
  skipButtonText?: string;
}

export type ButtonActionType =
  | 'instagram'
  | 'ai_step'
  | 'open_website'
  | 'action'
  | 'condition'
  | 'randomizer'
  | 'smart_delay';

export interface MessageButton {
  id: string;
  title: string;
  actionType?: ButtonActionType;
  actionConfig?: {
    url?: string;
    [key: string]: any;
  };
  nextNodeId?: string | null;
  [key: string]: any;
}

export interface ImageCardItem {
  id: string;
  imageUrl: string;
  storageKey?: string;
  title?: string;
  subtitle?: string;
  cardUrl?: string;
  mimeType?: string;
  size?: number;
  buttons?: MessageButton[];
}

export interface ImageBlockConfig {
  cards: ImageCardItem[];
  activeCardIndex: number;
}

export type DynamicRequestMethod = 'POST' | 'GET' | 'PUT' | 'DELETE';

export interface DynamicRequestHeader {
  id?: string;
  key: string;
  value: string;
}

export interface DynamicRequestBodyField {
  id: string;
  key: string;
  value: string;
  type?: 'string' | 'number' | 'boolean' | 'variable';
}

export interface DynamicResponseMapping {
  id: string;
  jsonPath: string;
  variableName: string;
  destination: 'automation_variable' | 'contact_custom_field';
}

export interface DynamicRequestConfig {
  method: DynamicRequestMethod;
  url: string;
  headers: DynamicRequestHeader[];
  bodyMode?: 'fields' | 'raw';
  bodyFields?: DynamicRequestBodyField[];
  rawBody?: string;
  includeFullContactData?: boolean;
  queryParams?: DynamicRequestHeader[];
  responseMappings: DynamicResponseMapping[];
  timeout?: number;
  testContactId?: string;
  lastTestResult?: {
    statusCode?: number;
    statusText?: string;
    executionTimeMs?: number;
    headers?: Record<string, string>;
    body?: any;
    error?: string;
    testedAt?: string;
  };
}

export interface ContentBlock {
  id: string;
  type: ContentBlockType;
  position: number;
  config: Record<string, any>;
  text?: string;
  hasReply?: boolean;
  dataCollection?: DataCollectionConfig;
  cards?: ImageCardItem[];
  dynamicRequest?: DynamicRequestConfig;
  fallbackStep?: boolean;
  fallbackNodeId?: string | null;
  buttons?: MessageButton[];
  quickReplies?: Array<{ id: string; title: string }>;
  mediaUrl?: string;
  fileName?: string;
  fileSize?: string;
  delaySeconds?: number;
  duration?: number;
  thumbnailUrl?: string;
  storageKey?: string;
  collectionField?: string;
  [key: string]: any;
}

export type ConditionOperatorLogic = 'all' | 'any';

export type ConditionFieldDataType =
  | 'text'
  | 'number'
  | 'boolean'
  | 'date'
  | 'enum'
  | 'tag'
  | 'dropdown'
  | 'select'
  | 'multiselect'
  | 'multi_select';

export interface ConditionItem {
  id: string;
  field: string;
  name: string;
  category: 'recommended' | 'general_filters' | 'system_fields' | 'custom_fields' | string;
  fieldType: 'tag' | 'email' | 'follows_your_account' | 'system' | 'instagram' | 'custom' | 'general' | string;
  dataType?: ConditionFieldDataType;
  customFieldType?: 'text' | 'number' | 'boolean' | 'date' | 'datetime' | 'dropdown' | 'select' | 'multiselect' | 'multi_select' | string;
  customFieldId?: string;
  customFieldKey?: string;
  options?: string[];
  description?: string;
  operator?: string;
  value?: any;
  caseSensitive?: boolean;
  dateType?: 'specific_date' | 'relative';
  timeAmount?: number;
  timeUnit?: 'hours' | 'days' | 'minutes';
  tagId?: string;
  tagName?: string;
}

export interface RandomizerVariation {
  id: string;
  label: string;
  percentage: number;
  nextNodeId?: string;
  color?: string;
}

export type SmartDelayMode = 'duration' | 'date';
export type SmartDelayUnit = 'seconds' | 'minutes' | 'hours' | 'days';
export type SmartDelayDateType = 'dynamic' | 'specific';
export type SmartDelayShiftUnit = 'minutes' | 'hours' | 'days' | 'weeks';

export interface SmartDelayConfig {
  mode: SmartDelayMode;
  // Duration mode
  amount: number;
  unit: SmartDelayUnit;
  specificHoursEnabled: boolean;
  startTime: string; // e.g. "08:00"
  endTime: string;   // e.g. "22:00"
  days: string[];    // e.g. ["any_day"] or ["weekdays"] or ["monday", "tuesday", ...]
  timezone?: string;
  // Date mode
  dateType: SmartDelayDateType;
  customFieldId?: string;
  customFieldName?: string;
  customFieldKey?: string;
  shiftEnabled: boolean;
  shiftValue: number;
  shiftUnit: SmartDelayShiftUnit;
  specificDate?: string;
}

export interface FlowNodeData {
  title?: string;
  subtitle?: string;
  nodeId?: string;
  platform?: 'instagram' | 'whatsapp' | 'messenger';
  type?: string;
  contentBlocks?: ContentBlock[];
  triggerType?: string;
  triggerConfig?: Record<string, any>;
  triggers?: TriggerItem[];
  activeTriggerId?: string;
  trigger?: TriggerItem;
  onOpenTriggerModal?: (nodeId: string) => void;
  onOpenTriggerConfig?: (nodeId: string) => void;
  onOpenTriggerConfigForId?: (nodeId: string, triggerId: string, triggerType: string) => void;
  onRemoveTrigger?: (nodeId: string, triggerId: string) => void;
  onAddContentBlock?: (nodeId: string, blockType: ContentBlockType) => void;
  onUpdateContentBlock?: (nodeId: string, blockId: string, updatedBlock: Partial<ContentBlock>) => void;
  onDeleteContentBlock?: (nodeId: string, blockId: string) => void;
  onOpenContentBlockMenu?: (nodeId: string, anchorRect?: { top: number; left: number; right: number; bottom: number }) => void;
  onOpenNodeConfig?: (nodeId: string) => void;
  onEditButton?: (nodeId: string, buttonId: string) => void;
  messageText?: string;
  mediaUrl?: string;
  buttons?: MessageButton[];
  actions?: Array<{ type: string; value: string }>;
  operator?: ConditionOperatorLogic;
  conditionOperator?: ConditionOperatorLogic;
  conditions?: ConditionItem[] | Array<{ field: string; operator: string; value: string;[key: string]: any }>;
  randomEveryTime?: boolean;
  randomizerBranches?: RandomizerVariation[];
  onOpenRandomizerConfig?: (nodeId: string) => void;
  smartDelayConfig?: SmartDelayConfig;
  onOpenSmartDelayConfig?: (nodeId: string) => void;
  delayConfig?: { amount: number; unit: 'seconds' | 'minutes' | 'hours' | 'days' };
  commentText?: string;
  channel?: 'instagram' | 'whatsapp' | 'messenger';
  // WhatsApp Template Properties
  templateId?: string;
  templateName?: string;
  phone?: string;
  bodyParams?: string[];
  headerParam?: {
    type: 'none' | 'image' | 'video' | 'document' | 'text';
    url: string;
    fileName?: string;
    mediaUrl?: string;
  };
  linkedAutomationId?: string;
  linkedAutomationName?: string;
  selectedAutomationId?: string;
  selectedAutomationName?: string;
  selectedAutomationStatus?: 'active' | 'draft' | 'paused';
  selectedAutomationTrigger?: string;
  executionMode?: 'wait' | 'independent';
  onOpenPickAutomation?: (nodeId: string) => void;
  onOpenActionsConfig?: (nodeId: string) => void;
  onOpenPerformActionsModal?: (nodeId: string) => void;
  onOpenConditionConfig?: (nodeId: string) => void;
  onChooseNextStep?: (nodeId: string, branch: 'true' | 'false') => void;
  onDisconnectBranch?: (nodeId: string, branch: 'true' | 'false') => void;
  connectedTrueNode?: { id: string; title: string };
  connectedFalseNode?: { id: string; title: string };
  onDuplicateNode?: (nodeId: string) => void;
  onDeleteNode?: (nodeId: string) => void;
  [key: string]: any;
}

export type BotFieldType = 'text' | 'number' | 'date' | 'datetime' | 'boolean';

export interface BotField {
  _id: string;
  workspaceId: string;
  name: string;
  key: string;
  type: BotFieldType;
  description?: string;
  folder: string;
  defaultValue?: any;
  currentValue?: any;
  createdAt?: string;
  updatedAt?: string;
}

export interface SetBotFieldConfig {
  botFieldId: string;
  botFieldName?: string;
  botFieldType?: BotFieldType;
  value: any;
  valueType?: 'static' | 'variable';
}

export interface NodeActionItem {
  id: string;
  type:
  | 'set_bot_field'
  | 'add_tag'
  | 'remove_tag'
  | 'set_user_field'
  | 'clear_user_field'
  | 'delete_contact'
  | 'make_external_request'
  | 'log_conversion_event'
  | 'pause_all_automations'
  | 'mark_conversation_open'
  | 'mark_conversation_closed'
  | 'assign_conversation'
  | 'notify_assignees'
  | string;
  config: Record<string, any>;
  value?: any;
}

export interface TagItem {
  _id: string;
  name: string;
  color?: string;
  createdAt?: string;
}

export type CustomUserFieldType = 'text' | 'number' | 'date' | 'datetime' | 'boolean';

export interface CustomUserField {
  _id: string;
  name: string;
  key?: string;
  type: CustomUserFieldType;
  description?: string;
  defaultValue?: any;
}

// Basic Automations Types
export type BasicAutomationType =
  | 'default_reply'
  | 'new_followers'
  | 'conversation_starters'
  | 'story_mention'
  | 'main_menu';

export type BasicAutomationStatus = 'active' | 'paused' | 'draft' | 'unavailable' | 'error';

export interface ConversationStarterQuestion {
  id: string;
  question: string;
  replyMode: 'message' | 'automation';
  replyText?: string;
  attachments?: Array<{ type: string; url: string; title?: string }>;
  automationId?: string;
  clicks: number;
}

export interface MainMenuItem {
  id: string;
  title: string;
  type: 'message' | 'automation' | 'web_url';
  replyText?: string;
  automationId?: string;
  webUrl?: string;
  clicks?: number;
}

export interface BasicAutomationConfig {
  replyMode?: 'message' | 'automation';
  messageText?: string;
  thankYouText?: string;
  attachments?: Array<{ type: string; url: string; title?: string }>;
  quickReplies?: string[];
  automationId?: string;

  welcomeMessageText?: string;
  isMetaApiSupported?: boolean;
  metaApiNotice?: string;

  questions?: ConversationStarterQuestion[];
  menuTitle?: string;
  menuItems?: MainMenuItem[];
}

export interface BasicAutomation {
  _id: string;
  workspaceId: string;
  userId: string;
  instagramAccountId?: string;
  type: BasicAutomationType;
  name: string;
  status: BasicAutomationStatus;
  enabled: boolean;
  configuration: BasicAutomationConfig;
  workflowId?: string;
  stats: {
    runs: number;
    clicks: number;
    lastExecutedAt?: string;
  };
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PickAutomationItem {
  id: string;
  name: string;
  status: string;
  triggerType: string;
  runs: number;
  ctr: number;
  updatedAt: string;
  nodesCount: number;
  firstMessagePreview?: string;
  isCompatible: boolean;
  compatibilityNote?: string;
}


