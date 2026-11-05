import mongoose, { Schema, Document, Model } from 'mongoose';

export type PauseDurationType =
  | '30_minutes'
  | '1_hour'
  | '3_hours'
  | '6_hours'
  | '12_hours'
  | '1_day'
  | 'forever';

export interface IAutomationPause extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  automationId?: mongoose.Types.ObjectId;
  pauseDuration: PauseDurationType | string;
  pausedAt: Date;
  resumeAt?: Date; // null/undefined for 'forever'
  status: 'active' | 'resumed' | 'cancelled';
  affectedAutomationIds: mongoose.Types.ObjectId[];
  source: 'workflow_action' | 'manual' | string;
  resumedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AutomationPauseSchema = new Schema<IAutomationPause>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', index: true },
    automationId: { type: Schema.Types.ObjectId, ref: 'Automation', index: true },
    pauseDuration: {
      type: String,
      required: true,
      default: '1_hour',
    },
    pausedAt: { type: Date, default: Date.now },
    resumeAt: { type: Date, index: true },
    status: {
      type: String,
      enum: ['active', 'resumed', 'cancelled'],
      default: 'active',
      index: true,
    },
    affectedAutomationIds: [{ type: Schema.Types.ObjectId, ref: 'Automation' }],
    source: { type: String, default: 'workflow_action' },
    resumedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

AutomationPauseSchema.index({ workspaceId: 1, status: 1 });
AutomationPauseSchema.index({ status: 1, resumeAt: 1 });

export const AutomationPause: Model<IAutomationPause> =
  mongoose.models.AutomationPause ||
  mongoose.model<IAutomationPause>('AutomationPause', AutomationPauseSchema);

