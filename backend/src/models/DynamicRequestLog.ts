import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IDynamicRequestLog extends Document {
  workspaceId: mongoose.Types.ObjectId;
  automationId?: mongoose.Types.ObjectId;
  nodeId?: string;
  contactId?: mongoose.Types.ObjectId;
  method: string;
  url: string;
  requestHeaders?: Record<string, string>;
  requestBody?: any;
  queryParams?: Record<string, string>;
  statusCode?: number;
  statusText?: string;
  responseHeaders?: Record<string, string>;
  responseBody?: any;
  executionTimeMs?: number;
  success: boolean;
  error?: string;
  isTest: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DynamicRequestLogSchema = new Schema<IDynamicRequestLog>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    automationId: { type: Schema.Types.ObjectId, ref: 'Automation', index: true },
    nodeId: { type: String, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', index: true },
    method: { type: String, required: true, uppercase: true, trim: true },
    url: { type: String, required: true, trim: true },
    requestHeaders: { type: Schema.Types.Mixed, default: {} },
    requestBody: { type: Schema.Types.Mixed },
    queryParams: { type: Schema.Types.Mixed },
    statusCode: { type: Number },
    statusText: { type: String },
    responseHeaders: { type: Schema.Types.Mixed },
    responseBody: { type: Schema.Types.Mixed },
    executionTimeMs: { type: Number, default: 0 },
    success: { type: Boolean, required: true, default: false },
    error: { type: String },
    isTest: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  }
);

DynamicRequestLogSchema.index({ workspaceId: 1, createdAt: -1 });
DynamicRequestLogSchema.index({ workspaceId: 1, automationId: 1, createdAt: -1 });

export const DynamicRequestLog: Model<IDynamicRequestLog> =
  mongoose.models.DynamicRequestLog ||
  mongoose.model<IDynamicRequestLog>('DynamicRequestLog', DynamicRequestLogSchema);

