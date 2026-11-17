import mongoose, { Schema, Document, Model } from 'mongoose';
import crypto from 'crypto';

export interface IApiKey extends Document {
  workspaceId: mongoose.Types.ObjectId;
  name: string;
  key: string; // 64-character hexadecimal API string
  keyPrefix: string; // First 8 characters for preview (e.g. "a1b2c3d4...")
  isActive: boolean;
  createdBy?: mongoose.Types.ObjectId;
  lastUsedAt?: Date;
  expiresAt?: Date;
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
}

const ApiKeySchema = new Schema<IApiKey>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, default: 'Third-Party Integration Key' },
    key: { type: String, required: true, unique: true, index: true },
    keyPrefix: { type: String, required: true },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    lastUsedAt: { type: Date },
    expiresAt: { type: Date },
    permissions: [{ type: String, default: 'all' }],
  },
  {
    timestamps: true,
  }
);

/**
 * Generate a cryptographically secure random 64-character hexadecimal API key
 * 32 bytes * 2 hex chars = 64 hex characters (256 bits of entropy)
 */
export function generateRandom64HexKey(): string {
  return crypto.randomBytes(32).toString('hex');
}

export const ApiKey: Model<IApiKey> =
  mongoose.models.ApiKey || mongoose.model<IApiKey>('ApiKey', ApiKeySchema);

