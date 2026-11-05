import mongoose, { Schema, Document, Model } from 'mongoose';

export type BotFieldType = 'text' | 'number' | 'date' | 'datetime' | 'boolean';

export interface IBotField extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  name: string;
  key: string;
  type: BotFieldType;
  description?: string;
  folder: string;
  defaultValue?: any;
  createdAt: Date;
  updatedAt: Date;
}

const BotFieldSchema = new Schema<IBotField>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', index: true },
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, trim: true, index: true },
    type: {
      type: String,
      enum: ['text', 'number', 'date', 'datetime', 'boolean'],
      default: 'text',
      required: true,
    },
    description: { type: String, trim: true },
    folder: { type: String, default: 'Bot Fields', trim: true },
    defaultValue: { type: Schema.Types.Mixed },
  },
  {
    timestamps: true,
  }
);

// Unique index per workspace & case-insensitive field key
BotFieldSchema.index({ workspaceId: 1, key: 1 }, { unique: true });

export const BotField: Model<IBotField> =
  mongoose.models.BotField || mongoose.model<IBotField>('BotField', BotFieldSchema);

