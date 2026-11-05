import mongoose, { Schema, Document, Model } from 'mongoose';

export type EngagementEventType =
  | 'comment'
  | 'mention'
  | 'story_reply'
  | 'story_mention'
  | 'message'
  | 'reaction';

export interface IEngagementEvent extends Document {
  workspaceId: mongoose.Types.ObjectId;
  instagramAccountId: mongoose.Types.ObjectId;
  contactId?: mongoose.Types.ObjectId;
  eventType: EngagementEventType;
  actor: {
    igsid: string;
    username: string;
    avatarUrl?: string;
  };
  contentPreview?: string;
  targetId?: string; // e.g. media ID, comment ID, message ID
  targetUrl?: string; // e.g. post link, story link
  status: 'new' | 'reviewed' | 'actioned';
  occurredAt: Date;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const EngagementEventSchema = new Schema<IEngagementEvent>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', index: true },
    eventType: {
      type: String,
      enum: ['comment', 'mention', 'story_reply', 'story_mention', 'message', 'reaction'],
      required: true,
      index: true,
    },
    actor: {
      igsid: { type: String, required: true },
      username: { type: String, required: true },
      avatarUrl: { type: String },
    },
    contentPreview: { type: String },
    targetId: { type: String },
    targetUrl: { type: String },
    status: {
      type: String,
      enum: ['new', 'reviewed', 'actioned'],
      default: 'new',
      index: true,
    },
    occurredAt: { type: Date, default: Date.now, index: true },
    metadata: { type: Schema.Types.Mixed },
  },
  {
    timestamps: true,
  }
);

EngagementEventSchema.index({ workspaceId: 1, occurredAt: -1 });

export const EngagementEvent: Model<IEngagementEvent> =
  mongoose.models.EngagementEvent ||
  mongoose.model<IEngagementEvent>('EngagementEvent', EngagementEventSchema);

