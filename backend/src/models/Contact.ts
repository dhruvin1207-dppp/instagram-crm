import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IContactNote {
  _id?: mongoose.Types.ObjectId;
  content: string;
  authorId: mongoose.Types.ObjectId;
  createdAt: Date;
}

export interface IContact extends Document {
  workspaceId: mongoose.Types.ObjectId;
  instagramAccountId: mongoose.Types.ObjectId;
  instagramScopedId: string; // IGSID (Instagram Scoped User ID)
  username: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  profilePictureUrl?: string;
  isVerified?: boolean;
  tags: string[];
  notes: IContactNote[];
  conversationCount: number;
  lastInteractionAt: Date;
  status: 'active' | 'archived' | 'blocked';
  email?: string;
  phone?: string;
  whatsappId?: string;
  emailOptIn?: boolean;
  emailOptInAt?: Date;
  smsOptIn?: boolean;
  smsOptInAt?: Date;
  whatsappOptIn?: boolean;
  whatsappOptInAt?: Date;
  customFields?: Record<string, any>;
  assignedTo?: mongoose.Types.ObjectId;
  followUpDate?: Date;
  followUpNotes?: string;
  followUpStatus?: 'pending' | 'completed' | 'overdue';
  followUpCompletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ContactNoteSchema = new Schema<IContactNote>(
  {
    content: { type: String, required: true, trim: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const ContactSchema = new Schema<IContact>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', required: true, index: true },
    instagramScopedId: { type: String, required: true, trim: true, index: true },
    username: { type: String, required: true, trim: true, lowercase: true, index: true },
    fullName: { type: String, trim: true },
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    profilePictureUrl: { type: String },
    isVerified: { type: Boolean, default: false },
    tags: [{ type: String, trim: true, index: true }],
    notes: [ContactNoteSchema],
    conversationCount: { type: Number, default: 0 },
    lastInteractionAt: { type: Date, default: Date.now, index: true },
    status: { type: String, enum: ['active', 'archived', 'blocked'], default: 'active', index: true },
    email: { type: String, trim: true, lowercase: true, index: true },
    phone: { type: String, trim: true, index: true },
    whatsappId: { type: String, trim: true, index: true },
    emailOptIn: { type: Boolean, default: false },
    emailOptInAt: { type: Date },
    smsOptIn: { type: Boolean, default: false },
    smsOptInAt: { type: Date },
    whatsappOptIn: { type: Boolean, default: false },
    whatsappOptInAt: { type: Date },
    customFields: { type: Schema.Types.Mixed, default: {} },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    followUpDate: { type: Date, index: true },
    followUpNotes: { type: String, trim: true },
    followUpStatus: { type: String, enum: ['pending', 'completed', 'overdue'], index: true },
    followUpCompletedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Compound index to guarantee unique contact per workspace + Instagram account + IGSID
ContactSchema.index({ workspaceId: 1, instagramAccountId: 1, instagramScopedId: 1 }, { unique: true });
ContactSchema.index({ workspaceId: 1, lastInteractionAt: -1 });

export const Contact: Model<IContact> =
  mongoose.models.Contact || mongoose.model<IContact>('Contact', ContactSchema);

