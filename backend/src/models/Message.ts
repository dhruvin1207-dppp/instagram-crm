import mongoose, { Schema, Document, Model } from 'mongoose';

export type MessageSenderType = 'contact' | 'user' | 'system';
export type MessageDeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
export type MessageContentType = 'text' | 'image' | 'video' | 'audio' | 'story_mention' | 'story_share' | 'file';

export interface IMessageAttachment {
  type: 'image' | 'video' | 'audio' | 'file' | 'share';
  url: string;
  previewUrl?: string;
  mimeType?: string;
  title?: string;
}

export interface IMessage extends Document {
  workspaceId: mongoose.Types.ObjectId;
  instagramAccountId: mongoose.Types.ObjectId;
  conversationId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  senderType: MessageSenderType;
  senderUserId?: mongoose.Types.ObjectId;
  instagramMessageId?: string; // Meta Graph API MID
  messageType: MessageContentType;
  text?: string;
  attachments: IMessageAttachment[];
  deliveryStatus: MessageDeliveryStatus;
  failureReason?: string;
  sentAt: Date;
  isEcho: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AttachmentSchema = new Schema<IMessageAttachment>(
  {
    type: { type: String, enum: ['image', 'video', 'audio', 'file', 'share'], required: true },
    url: { type: String, required: true },
    previewUrl: { type: String },
    mimeType: { type: String },
    title: { type: String },
  },
  { _id: false }
);

const MessageSchema = new Schema<IMessage>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', required: true, index: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
    senderType: { type: String, enum: ['contact', 'user', 'system'], required: true, index: true },
    senderUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    instagramMessageId: { type: String, trim: true },
    messageType: {
      type: String,
      enum: ['text', 'image', 'video', 'audio', 'story_mention', 'story_share', 'file'],
      default: 'text',
    },
    text: { type: String, trim: true },
    attachments: [AttachmentSchema],
    deliveryStatus: {
      type: String,
      enum: ['sending', 'sent', 'delivered', 'read', 'failed'],
      default: 'sent',
      index: true,
    },
    failureReason: { type: String },
    sentAt: { type: Date, default: Date.now, index: true },
    isEcho: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  }
);

// Query optimization for loading message threads chronologically
MessageSchema.index({ conversationId: 1, sentAt: 1 });
MessageSchema.index({ instagramMessageId: 1 }, { sparse: true });

export const Message: Model<IMessage> =
  mongoose.models.Message || mongoose.model<IMessage>('Message', MessageSchema);
