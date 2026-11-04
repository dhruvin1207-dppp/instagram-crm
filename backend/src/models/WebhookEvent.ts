import mongoose, { Schema, Document, Model } from 'mongoose';

export type WebhookProcessingStatus = 'pending' | 'processed' | 'failed' | 'ignored' | 'duplicate';

export interface IWebhookEvent extends Document {
  workspaceId?: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  eventType: string; // e.g. 'messages', 'messaging_postbacks', 'comments', 'mentions'
  eventIdentifier: string; // Idempotency fingerprint / hash
  receivedAt: Date;
  processingStatus: WebhookProcessingStatus;
  retryCount: number;
  sanitizedPayload: Record<string, any>;
  processingError?: string;
  processedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const WebhookEventSchema = new Schema<IWebhookEvent>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', index: true },
    eventType: { type: String, required: true, index: true },
    eventIdentifier: { type: String, required: true, unique: true, index: true },
    receivedAt: { type: Date, default: Date.now, index: true },
    processingStatus: {
      type: String,
      enum: ['pending', 'processed', 'failed', 'ignored', 'duplicate'],
      default: 'pending',
      index: true,
    },
    retryCount: { type: Number, default: 0 },
    sanitizedPayload: { type: Schema.Types.Mixed, required: true },
    processingError: { type: String },
    processedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

WebhookEventSchema.index({ receivedAt: -1 });

export const WebhookEvent: Model<IWebhookEvent> =
  mongoose.models.WebhookEvent || mongoose.model<IWebhookEvent>('WebhookEvent', WebhookEventSchema);

