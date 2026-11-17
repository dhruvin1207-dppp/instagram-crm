import mongoose, { Schema, Document, Model } from 'mongoose';

export type BasicAutomationType =
  | 'default_reply'
  | 'new_followers'
  | 'conversation_starters'
  | 'story_mention'
  | 'main_menu';

export type BasicAutomationStatus = 'active' | 'paused' | 'draft' | 'unavailable' | 'error';

export interface IConversationStarterQuestion {
  id: string;
  question: string;
  replyMode: 'message' | 'automation';
  replyText?: string;
  attachments?: Array<{ type: string; url: string; title?: string }>;
  automationId?: mongoose.Types.ObjectId;
  clicks: number;
}

export interface IMainMenuItem {
  id: string;
  title: string;
  type: 'message' | 'automation' | 'web_url';
  replyText?: string;
  automationId?: mongoose.Types.ObjectId;
  webUrl?: string;
  clicks?: number;
}

export interface IBasicAutomationConfig {
  // Default Reply & Story Mention
  replyMode?: 'message' | 'automation';
  messageText?: string;
  thankYouText?: string;
  attachments?: Array<{ type: string; url: string; title?: string }>;
  quickReplies?: string[];
  automationId?: mongoose.Types.ObjectId;

  // New Followers
  welcomeMessageText?: string;
  isMetaApiSupported?: boolean;
  metaApiNotice?: string;

  // Conversation Starters
  questions?: IConversationStarterQuestion[];

  // Main Menu
  menuTitle?: string;
  menuItems?: IMainMenuItem[];
}

export interface IBasicAutomation extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  type: BasicAutomationType;
  name: string;
  status: BasicAutomationStatus;
  enabled: boolean;
  configuration: IBasicAutomationConfig;
  workflowId?: mongoose.Types.ObjectId;
  stats: {
    runs: number;
    clicks: number;
    lastExecutedAt?: Date;
  };
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const BasicAutomationSchema = new Schema<IBasicAutomation>(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    instagramAccountId: {
      type: Schema.Types.ObjectId,
      ref: 'InstagramAccount',
      index: true,
    },
    type: {
      type: String,
      enum: ['default_reply', 'new_followers', 'conversation_starters', 'story_mention', 'main_menu'],
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'paused', 'draft', 'unavailable', 'error'],
      default: 'draft',
      index: true,
    },
    enabled: {
      type: Boolean,
      default: false,
    },
    configuration: {
      type: Schema.Types.Mixed,
      default: {},
    },
    workflowId: {
      type: Schema.Types.ObjectId,
      ref: 'Automation',
    },
    stats: {
      runs: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      lastExecutedAt: { type: Date },
    },
    publishedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for fast workspace + type lookup
BasicAutomationSchema.index({ workspaceId: 1, type: 1, instagramAccountId: 1 });

export const BasicAutomation: Model<IBasicAutomation> =
  mongoose.models.BasicAutomation ||
  mongoose.model<IBasicAutomation>('BasicAutomation', BasicAutomationSchema);
