import mongoose, { Schema, Document, Model } from 'mongoose';

export type ConversationStatus = 'open' | 'unread' | 'resolved' | 'archived' | 'closed';

export interface IConversation extends Document {
  workspaceId: mongoose.Types.ObjectId;
  instagramAccountId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  instagramConversationId?: string; // Meta Graph API conversation id
  participantIgsid: string; // The customer's Instagram Scoped ID
  status: ConversationStatus;
  assignedTo?: mongoose.Types.ObjectId;
  followUpDate?: Date;
  followUpNotes?: string;
  followUpStatus?: 'pending' | 'completed' | 'overdue';
  followUpCompletedAt?: Date;
  lastMessagePreview?: string;
  lastMessageAt: Date;
  lastMessageSender: 'contact' | 'user' | 'system';
  unreadCount: number;
  tags: string[];
  isStarred: boolean;
  replyWindowExpiresAt?: Date; // Meta 24-hour messaging window expiration tracker
  createdAt: Date;
  updatedAt: Date;
}

const ConversationSchema = new Schema<IConversation>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
    instagramConversationId: { type: String, trim: true, index: true },
    participantIgsid: { type: String, required: true, trim: true, index: true },
    status: {
      type: String,
      enum: ['open', 'unread', 'resolved', 'archived', 'closed'],
      default: 'open',
      index: true,
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    followUpDate: { type: Date, index: true },
    followUpNotes: { type: String, trim: true },
    followUpStatus: { type: String, enum: ['pending', 'completed', 'overdue'], index: true },
    followUpCompletedAt: { type: Date },
    lastMessagePreview: { type: String, trim: true },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessageSender: { type: String, enum: ['contact', 'user', 'system'], default: 'contact' },
    unreadCount: { type: Number, default: 0 },
    tags: [{ type: String, trim: true }],
    isStarred: { type: Boolean, default: false },
    replyWindowExpiresAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Compound index for querying conversations efficiently
ConversationSchema.index({ workspaceId: 1, lastMessageAt: -1 });
ConversationSchema.index({ workspaceId: 1, status: 1, lastMessageAt: -1 });
ConversationSchema.index({ workspaceId: 1, instagramAccountId: 1, participantIgsid: 1 }, { unique: true });

export const Conversation: Model<IConversation> =
  mongoose.models.Conversation || mongoose.model<IConversation>('Conversation', ConversationSchema);

