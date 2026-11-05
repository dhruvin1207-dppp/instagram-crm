import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IBotFieldExecutionLog extends Document {
  workspaceId: mongoose.Types.ObjectId;
  automationId?: mongoose.Types.ObjectId;
  nodeId?: string;
  actionId?: string;
  contactId?: mongoose.Types.ObjectId;
  contactIgsid?: string;
  botFieldId: mongoose.Types.ObjectId;
  botFieldName: string;
  previousValue: any;
  newValue: any;
  status: 'success' | 'failed';
  errorMessage?: string;
  executedAt: Date;
  createdAt: Date;
}

const BotFieldExecutionLogSchema = new Schema<IBotFieldExecutionLog>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    automationId: { type: Schema.Types.ObjectId, ref: 'Automation', index: true },
    nodeId: { type: String },
    actionId: { type: String },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', index: true },
    contactIgsid: { type: String },
    botFieldId: { type: Schema.Types.ObjectId, ref: 'BotField', required: true, index: true },
    botFieldName: { type: String, required: true },
    previousValue: { type: Schema.Types.Mixed },
    newValue: { type: Schema.Types.Mixed },
    status: { type: String, enum: ['success', 'failed'], default: 'success', index: true },
    errorMessage: { type: String },
    executedAt: { type: Date, default: Date.now, index: true },
  },
  {
    timestamps: true,
  }
);

BotFieldExecutionLogSchema.index({ workspaceId: 1, automationId: 1, executedAt: -1 });

export const BotFieldExecutionLog: Model<IBotFieldExecutionLog> =
  mongoose.models.BotFieldExecutionLog ||
  mongoose.model<IBotFieldExecutionLog>('BotFieldExecutionLog', BotFieldExecutionLogSchema);

