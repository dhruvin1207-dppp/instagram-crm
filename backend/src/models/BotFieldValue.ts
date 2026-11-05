import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IBotFieldValue extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  botFieldId: mongoose.Types.ObjectId;
  value: any;
  updatedBy?: string;
  updatedAt: Date;
  createdAt: Date;
}

const BotFieldValueSchema = new Schema<IBotFieldValue>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', index: true },
    botFieldId: { type: Schema.Types.ObjectId, ref: 'BotField', required: true, index: true },
    value: { type: Schema.Types.Mixed },
    updatedBy: { type: String },
  },
  {
    timestamps: true,
  }
);

// One value record per workspace + bot field
BotFieldValueSchema.index({ workspaceId: 1, botFieldId: 1 }, { unique: true });

export const BotFieldValue: Model<IBotFieldValue> =
  mongoose.models.BotFieldValue || mongoose.model<IBotFieldValue>('BotFieldValue', BotFieldValueSchema);

