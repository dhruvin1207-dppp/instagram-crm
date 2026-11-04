import mongoose, { Schema, Document, Model } from 'mongoose';

export type InstagramConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'invalid_credentials'
  | 'permission_required'
  | 'token_expired'
  | 'webhook_not_verified'
  | 'disconnected'
  | 'connection_error';

export type AuthMethod = 'manual_token' | 'oauth_facebook' | 'oauth_instagram' | 'custom_app';

export interface IInstagramAccount extends Document {
  workspaceId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  accountName: string;
  username: string;
  instagramAccountId: string; // The official Instagram Business/Creator Account ID
  facebookPageId?: string;
  authenticationMethod: AuthMethod;
  encryptedAccessToken: string;
  encryptedWebhookVerifyToken?: string;
  encryptedFacebookPageId?: string;
  encryptedMetaAppId?: string;
  encryptedMetaAppSecret?: string;
  connectionStatus: InstagramConnectionStatus;
  tokenExpiresAt?: Date;
  lastConnectionCheckAt?: Date;
  webhookVerificationStatus: 'verified' | 'pending' | 'failed' | 'not_configured';
  isDefault: boolean;
  profilePictureUrl?: string;
  followersCount?: number;
  mediaCount?: number;
  lastError?: {
    message: string;
    code?: string | number;
    timestamp: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const InstagramAccountSchema = new Schema<IInstagramAccount>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    accountName: { type: String, required: true, trim: true },
    username: { type: String, required: true, trim: true, lowercase: true },
    instagramAccountId: { type: String, required: true, trim: true, index: true },
    facebookPageId: { type: String, trim: true },
    authenticationMethod: {
      type: String,
      enum: ['manual_token', 'oauth_facebook', 'oauth_instagram', 'custom_app'],
      default: 'manual_token',
    },
    encryptedAccessToken: { type: String, required: true },
    encryptedWebhookVerifyToken: { type: String },
    encryptedFacebookPageId: { type: String },
    encryptedMetaAppId: { type: String },
    encryptedMetaAppSecret: { type: String },
    connectionStatus: {
      type: String,
      enum: [
        'connected',
        'connecting',
        'invalid_credentials',
        'permission_required',
        'token_expired',
        'webhook_not_verified',
        'disconnected',
        'connection_error',
      ],
      default: 'connecting',
      index: true,
    },
    tokenExpiresAt: { type: Date },
    lastConnectionCheckAt: { type: Date },
    webhookVerificationStatus: {
      type: String,
      enum: ['verified', 'pending', 'failed', 'not_configured'],
      default: 'not_configured',
    },
    isDefault: { type: Boolean, default: false },
    profilePictureUrl: { type: String },
    followersCount: { type: Number, default: 0 },
    mediaCount: { type: Number, default: 0 },
    lastError: {
      message: { type: String },
      code: { type: Schema.Types.Mixed },
      timestamp: { type: Date },
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to guarantee unique Instagram Business Account per workspace
InstagramAccountSchema.index({ workspaceId: 1, instagramAccountId: 1 }, { unique: true });
InstagramAccountSchema.index({ workspaceId: 1, isDefault: 1 });

export const InstagramAccount: Model<IInstagramAccount> =
  mongoose.models.InstagramAccount ||
  mongoose.model<IInstagramAccount>('InstagramAccount', InstagramAccountSchema);

