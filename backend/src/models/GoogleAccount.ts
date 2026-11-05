import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IGoogleAccount extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  email: string;
  name?: string;
  picture?: string;
  encryptedAccessToken: string;
  encryptedRefreshToken?: string;
  tokenExpiry?: Date;
  scope?: string;
  status: 'connected' | 'expired' | 'revoked';
  createdAt: Date;
  updatedAt: Date;
}

const GoogleAccountSchema = new Schema<IGoogleAccount>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    email: { type: String, required: true },
    name: { type: String, default: '' },
    picture: { type: String, default: '' },
    encryptedAccessToken: { type: String, required: true },
    encryptedRefreshToken: { type: String, default: '' },
    tokenExpiry: { type: Date },
    scope: { type: String, default: '' },
    status: {
      type: String,
      enum: ['connected', 'expired', 'revoked'],
      default: 'connected',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

GoogleAccountSchema.index({ workspaceId: 1, userId: 1 });

export const GoogleAccount: Model<IGoogleAccount> =
  mongoose.models.GoogleAccount ||
  mongoose.model<IGoogleAccount>('GoogleAccount', GoogleAccountSchema);

