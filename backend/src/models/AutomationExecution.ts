import mongoose, { Schema, Document, Model } from 'mongoose';

export type AutomationExecutionStatus =
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'pending'
  | 'running'
  | 'waiting_for_input'
  | 'waiting_for_child'
  | 'delayed'
  | 'resuming';

export interface IAutomationExecution extends Document {
  workspaceId: mongoose.Types.ObjectId;
  automationId: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  contactId?: mongoose.Types.ObjectId;
  contactIgsid?: string;
  sourceEventId?: string; // Idempotency fingerprint or WebhookEvent ID
  parentExecutionId?: mongoose.Types.ObjectId;
  parentAutomationId?: mongoose.Types.ObjectId;
  childExecutionId?: mongoose.Types.ObjectId;
  childAutomationId?: mongoose.Types.ObjectId;
  parentNodeId?: string;
  executionMode?: 'wait' | 'independent';
  executionChain?: string[];
  executionStatus: AutomationExecutionStatus;
  startedAt: Date;
  completedAt?: Date;
  durationMs?: number;
  triggerEventSummary?: string;
  pausedNodeId?: string;
  pausedStepData?: {
    nodeId: string;
    blockId?: string;
    replyType: string;
    question: string;
    saveToCustomField?: string;
    retryCount: number;
    retriesUsed: number;
    expiresAt: Date;
    variables?: Record<string, any>;
    status?: 'waiting' | 'completed' | 'expired' | 'failed' | 'skipped';
    [key: string]: any;
  };
  collectedData?: Record<string, any>;
  actionsExecuted: {
    actionType: string;
    status: 'success' | 'failed' | 'skipped';
    output?: any;
    error?: string;
  }[];
  sanitizedError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AutomationExecutionSchema = new Schema<IAutomationExecution>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    automationId: { type: Schema.Types.ObjectId, ref: 'Automation', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', index: true },
    contactIgsid: { type: String, index: true },
    sourceEventId: { type: String, index: true },
    parentExecutionId: { type: Schema.Types.ObjectId, ref: 'AutomationExecution', index: true },
    parentAutomationId: { type: Schema.Types.ObjectId, ref: 'Automation', index: true },
    childExecutionId: { type: Schema.Types.ObjectId, ref: 'AutomationExecution', index: true },
    childAutomationId: { type: Schema.Types.ObjectId, ref: 'Automation', index: true },
    parentNodeId: { type: String },
    executionMode: { type: String, enum: ['wait', 'independent'], default: 'wait' },
    executionChain: { type: [String], default: [] },
    executionStatus: {
      type: String,
      enum: [
        'completed',
        'failed',
        'skipped',
        'pending',
        'running',
        'waiting_for_input',
        'waiting_for_child',
        'delayed',
        'resuming',
      ],
      default: 'pending',
      index: true,
    },
    startedAt: { type: Date, default: Date.now, index: true },
    completedAt: { type: Date },
    durationMs: { type: Number },
    triggerEventSummary: { type: String },
    pausedNodeId: { type: String },
    pausedStepData: { type: Schema.Types.Mixed },
    collectedData: { type: Schema.Types.Mixed, default: {} },
    actionsExecuted: [
      {
        actionType: { type: String, required: true },
        status: { type: String, enum: ['success', 'failed', 'skipped'], required: true },
        output: { type: Schema.Types.Mixed },
        error: { type: String },
      },
    ],
    sanitizedError: { type: String },
  },
  {
    timestamps: true,
  }
);

AutomationExecutionSchema.index({ workspaceId: 1, automationId: 1, startedAt: -1 });
AutomationExecutionSchema.index({ workspaceId: 1, contactIgsid: 1, executionStatus: 1 });
AutomationExecutionSchema.index({ workspaceId: 1, parentAutomationId: 1 });

export const AutomationExecution: Model<IAutomationExecution> =
  mongoose.models.AutomationExecution ||
  mongoose.model<IAutomationExecution>('AutomationExecution', AutomationExecutionSchema);

