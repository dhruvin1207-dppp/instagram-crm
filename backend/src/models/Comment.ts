import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IComment extends Document {
  workspaceId: mongoose.Types.ObjectId;
  instagramAccountId: mongoose.Types.ObjectId;
  contactId?: mongoose.Types.ObjectId;
  instagramCommentId: string; // Meta IG comment ID
  mediaId: string; // Meta Media ID (Post, Reel, etc.)
  mediaPermalink?: string;
  mediaType?: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  text: string;
  from: {
    id: string; // IGSID of commenter
    username: string;
  };
  parentCommentId?: string;
  repliesCount: number;
  isHidden: boolean;
  replyStatus: 'unanswered' | 'replied' | 'ignored';
  replyText?: string;
  repliedAt?: Date;
  repliedBy?: mongoose.Types.ObjectId;
  adResponseId?: mongoose.Types.ObjectId;
  privateReplyStatus?: 'none' | 'sent' | 'failed' | 'ineligible';
  privateReplyMessageId?: string;
  privateReplySentAt?: Date;
  privateReplyError?: string;
  publicReplies?: Array<{
    message: string;
    repliedAt: Date;
    repliedBy?: mongoose.Types.ObjectId;
  }>;
  postedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<IComment>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', index: true },
    instagramCommentId: { type: String, required: true, trim: true, index: true },
    mediaId: { type: String, required: true, trim: true, index: true },
    mediaPermalink: { type: String, trim: true },
    mediaType: { type: String, enum: ['IMAGE', 'VIDEO', 'CAROUSEL_ALBUM'], default: 'IMAGE' },
    text: { type: String, required: true, trim: true },
    from: {
      id: { type: String, required: true, trim: true },
      username: { type: String, required: true, trim: true, lowercase: true },
    },
    parentCommentId: { type: String, trim: true },
    repliesCount: { type: Number, default: 0 },
    isHidden: { type: Boolean, default: false },
    replyStatus: {
      type: String,
      enum: ['unanswered', 'replied', 'ignored'],
      default: 'unanswered',
      index: true,
    },
    replyText: { type: String, trim: true },
    repliedAt: { type: Date },
    repliedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    adResponseId: { type: Schema.Types.ObjectId, ref: 'InstagramAdResponse', index: true },
    privateReplyStatus: {
      type: String,
      enum: ['none', 'sent', 'failed', 'ineligible'],
      default: 'none',
      index: true,
    },
    privateReplyMessageId: { type: String, trim: true },
    privateReplySentAt: { type: Date },
    privateReplyError: { type: String },
    publicReplies: [
      {
        message: { type: String, required: true },
        repliedAt: { type: Date, default: Date.now },
        repliedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      },
    ],
    postedAt: { type: Date, default: Date.now, index: true },
  },
  {
    timestamps: true,
  }
);

CommentSchema.index({ workspaceId: 1, postedAt: -1 });
CommentSchema.index({ workspaceId: 1, instagramCommentId: 1 }, { unique: true });

export const Comment: Model<IComment> =
  mongoose.models.Comment || mongoose.model<IComment>('Comment', CommentSchema);

