import mongoose, { Schema, Document, Model } from 'mongoose';

export type AutomationTriggerType =
  | 'new_message'
  | 'new_comment'
  | 'keyword_match'
  | 'story_mention'
  | 'contact_tagged'
  | 'manual_trigger'
  | string;

export type AutomationActionType =
  | 'send_dm'
  | 'reply_comment'
  | 'add_tag'
  | 'update_status'
  | 'assign_conversation'
  | 'create_notification'
  | 'call_webhook'
  | 'start_automation'
  | 'set_bot_field'
  | 'actions'
  | string;

export interface IAutomationAction {
  id: string;
  type: AutomationActionType;
  config: Record<string, any>;
  order: number;
}

export interface IAutomation extends Document {
  workspaceId: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId; // null means all connected accounts in workspace
  folderId?: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  triggerType: AutomationTriggerType;
  triggerConfiguration: {
    keywords?: string[];
    matchType?: 'exact' | 'contains' | 'regex';
    postIds?: string[];
    tagToMatch?: string;
    [key: string]: any;
  };
  actions: IAutomationAction[];
  nodes?: any[];
  edges?: any[];
  stats?: {
    runs: number;
    ctr: number;
  };
  isTrash?: boolean;
  status: 'active' | 'draft' | 'paused';
  createdBy: mongoose.Types.ObjectId;
  executionCount: number;
  lastExecutedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AutomationActionSchema = new Schema<IAutomationAction>(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'send_dm',
        'reply_comment',
        'add_tag',
        'update_status',
        'assign_conversation',
        'create_notification',
        'call_webhook',
        'start_automation',
        'set_bot_field',
        'actions',
      ],
      required: true,
    },
    config: { type: Schema.Types.Mixed, default: {} },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const AutomationSchema = new Schema<IAutomation>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', index: true },
    folderId: { type: Schema.Types.ObjectId, ref: 'AutomationFolder', index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    triggerType: {
      type: String,
      required: true,
      index: true,
    },
    triggerConfiguration: {
      type: Schema.Types.Mixed,
      default: {},
    },
    actions: [AutomationActionSchema],
    nodes: { type: [Schema.Types.Mixed], default: [] },
    edges: { type: [Schema.Types.Mixed], default: [] },
    stats: {
      runs: { type: Number, default: 0 },
      ctr: { type: Number, default: 0 },
    },
    isTrash: { type: Boolean, default: false, index: true },
    status: {
      type: String,
      enum: ['active', 'draft', 'paused'],
      default: 'draft',
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    executionCount: { type: Number, default: 0 },
    lastExecutedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

AutomationSchema.index({ workspaceId: 1, status: 1 });

export const Automation: Model<IAutomation> =
  mongoose.models.Automation || mongoose.model<IAutomation>('Automation', AutomationSchema);

