import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITag extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  name: string;
  color: string;
  contactsCount?: number;
  contactCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

const TagSchema = new Schema<ITag>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', index: true },
    name: { type: String, required: true, trim: true },
    color: { type: String, default: '#3B82F6', trim: true },
  },
  {
    timestamps: true,
  }
);

// Unique tag name per workspace (case-insensitive)
TagSchema.index({ workspaceId: 1, name: 1 }, { unique: true });

export const Tag: Model<ITag> =
  mongoose.models.Tag || mongoose.model<ITag>('Tag', TagSchema);

