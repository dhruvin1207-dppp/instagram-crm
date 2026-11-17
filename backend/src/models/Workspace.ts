import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWorkspace extends Document {
  name: string;
  slug: string;
  ownerId: mongoose.Types.ObjectId;
  accountLimit: number;
  timezone: string;
  settings: {
    notificationsEnabled: boolean;
    autoAssignConversations: boolean;
    defaultReplyWindowHours: number;
    whatsappApiKey?: string;
    googleOAuth?: {
      clientId?: string;
      encryptedClientSecret?: string;
    };
  };
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceSchema = new Schema<IWorkspace>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    accountLimit: { type: Number, default: 5 },
    timezone: { type: String, default: 'UTC' },
    settings: {
      notificationsEnabled: { type: Boolean, default: true },
      autoAssignConversations: { type: Boolean, default: false },
      defaultReplyWindowHours: { type: Number, default: 24 },
      whatsappApiKey: { type: String, default: '' },
      googleOAuth: {
        clientId: { type: String, default: '' },
        encryptedClientSecret: { type: String, default: '' },
      },
    },
  },
  {
    timestamps: true,
  }
);

export const Workspace: Model<IWorkspace> =
  mongoose.models.Workspace || mongoose.model<IWorkspace>('Workspace', WorkspaceSchema);

