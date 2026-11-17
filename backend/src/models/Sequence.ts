import mongoose, { Schema, Document, Model } from 'mongoose';

export type SequenceStatus = 'active' | 'draft' | 'paused';
export type SequenceScheduleUnit = 'minutes' | 'hours' | 'days';
export type SequenceScheduleType = 'immediately' | 'delay';
export type SequenceSendingMode = 'any_time' | 'send_between';
export type SequenceEnrollmentStatus = 'active' | 'paused' | 'completed' | 'failed' | 'unsubscribed';
export type SequenceExecutionStatus = 'pending' | 'processing' | 'delivered' | 'failed' | 'skipped';

export interface ISequence extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  name: string;
  status: SequenceStatus;
  messageCount: number;
  subscriberCount: number;
  stats: {
    subscribers: number;
    messages: number;
    openRate: number;
    ctr: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface ISequenceMessageSchedule {
  type: SequenceScheduleType;
  value: number;
  unit: SequenceScheduleUnit;
  delayMinutes: number;
  sendingMode: SequenceSendingMode;
  startTime: string; // '08:00'
  endTime: string; // '22:00'
  allowedDays: string[]; // ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
  timezone?: string; // e.g. 'Asia/Kolkata', 'UTC'
}

export interface ISequenceMessage extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  sequenceId: mongoose.Types.ObjectId;
  position: number;
  title: string;
  schedule: ISequenceMessageSchedule;
  replyMode: 'workflow' | 'message';
  workflowId?: mongoose.Types.ObjectId;
  messageText?: string;
  enabled: boolean;
  status: SequenceStatus;
  stats: {
    sent: number;
    delivered: number;
    clicks: number;
    openRate: number;
    ctr: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface ISequenceEnrollment extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  sequenceId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  enrolledAt: Date;
  currentMessageIndex: number;
  nextExecutionAt?: Date;
  status: SequenceEnrollmentStatus;
  lastExecutedMessageId?: mongoose.Types.ObjectId;
  lastExecutedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISequenceExecution extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  sequenceId: mongoose.Types.ObjectId;
  sequenceMessageId: mongoose.Types.ObjectId;
  enrollmentId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  scheduledAt: Date;
  executedAt?: Date;
  status: SequenceExecutionStatus;
  error?: string;
  retryCount: number;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

// 1. Sequence Schema
const SequenceSchema = new Schema<ISequence>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', index: true },
    name: { type: String, required: true, trim: true },
    status: { type: String, enum: ['active', 'draft', 'paused'], default: 'active', index: true },
    messageCount: { type: Number, default: 0 },
    subscriberCount: { type: Number, default: 0 },
    stats: {
      subscribers: { type: Number, default: 0 },
      messages: { type: Number, default: 0 },
      openRate: { type: Number, default: 0 },
      ctr: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

// 2. SequenceMessage Schema
const SequenceMessageSchema = new Schema<ISequenceMessage>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sequenceId: { type: Schema.Types.ObjectId, ref: 'Sequence', required: true, index: true },
    position: { type: Number, required: true, default: 1 },
    title: { type: String, default: 'Sequence Message', trim: true },
    schedule: {
      type: { type: String, enum: ['immediately', 'delay'], default: 'delay' },
      value: { type: Number, default: 1 },
      unit: { type: String, enum: ['minutes', 'hours', 'days'], default: 'days' },
      delayMinutes: { type: Number, default: 1440 },
      sendingMode: { type: String, enum: ['any_time', 'send_between'], default: 'any_time' },
      startTime: { type: String, default: '08:00' },
      endTime: { type: String, default: '22:00' },
      allowedDays: {
        type: [String],
        default: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      },
      timezone: { type: String, default: 'Asia/Kolkata' },
    },
    replyMode: { type: String, enum: ['workflow', 'message'], default: 'message' },
    workflowId: { type: Schema.Types.ObjectId, ref: 'Automation' },
    messageText: { type: String, default: '' },
    enabled: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'draft', 'paused'], default: 'draft', index: true },
    stats: {
      sent: { type: Number, default: 0 },
      delivered: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      openRate: { type: Number, default: 0 },
      ctr: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

SequenceMessageSchema.index({ sequenceId: 1, position: 1 });

// 3. SequenceEnrollment Schema
const SequenceEnrollmentSchema = new Schema<ISequenceEnrollment>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount' },
    sequenceId: { type: Schema.Types.ObjectId, ref: 'Sequence', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
    enrolledAt: { type: Date, default: Date.now },
    currentMessageIndex: { type: Number, default: 0 },
    nextExecutionAt: { type: Date, index: true },
    status: {
      type: String,
      enum: ['active', 'paused', 'completed', 'failed', 'unsubscribed'],
      default: 'active',
      index: true,
    },
    lastExecutedMessageId: { type: Schema.Types.ObjectId, ref: 'SequenceMessage' },
    lastExecutedAt: { type: Date },
  },
  { timestamps: true }
);

SequenceEnrollmentSchema.index({ sequenceId: 1, contactId: 1 }, { unique: true });

// 4. SequenceExecution Schema
const SequenceExecutionSchema = new Schema<ISequenceExecution>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sequenceId: { type: Schema.Types.ObjectId, ref: 'Sequence', required: true, index: true },
    sequenceMessageId: { type: Schema.Types.ObjectId, ref: 'SequenceMessage', required: true, index: true },
    enrollmentId: { type: Schema.Types.ObjectId, ref: 'SequenceEnrollment', required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
    scheduledAt: { type: Date, required: true, index: true },
    executedAt: { type: Date },
    status: {
      type: String,
      enum: ['pending', 'processing', 'delivered', 'failed', 'skipped'],
      default: 'pending',
      index: true,
    },
    error: { type: String },
    retryCount: { type: Number, default: 0 },
    idempotencyKey: { type: String, index: true },
  },
  { timestamps: true }
);

SequenceExecutionSchema.index({ status: 1, scheduledAt: 1 });
SequenceExecutionSchema.index({ enrollmentId: 1, sequenceMessageId: 1 });

export const Sequence: Model<ISequence> =
  mongoose.models.Sequence || mongoose.model<ISequence>('Sequence', SequenceSchema);

export const SequenceMessage: Model<ISequenceMessage> =
  mongoose.models.SequenceMessage || mongoose.model<ISequenceMessage>('SequenceMessage', SequenceMessageSchema);

export const SequenceEnrollment: Model<ISequenceEnrollment> =
  mongoose.models.SequenceEnrollment ||
  mongoose.model<ISequenceEnrollment>('SequenceEnrollment', SequenceEnrollmentSchema);

export const SequenceExecution: Model<ISequenceExecution> =
  mongoose.models.SequenceExecution ||
  mongoose.model<ISequenceExecution>('SequenceExecution', SequenceExecutionSchema);

