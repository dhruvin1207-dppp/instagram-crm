import mongoose, { Schema, Document, Model } from 'mongoose';

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';

export const ALL_PERMISSIONS = [
  'overview',
  'inbox',
  'contacts',
  'engagement',
  'automation',
  'ads_responses',
  'analytics',
  'settings',
] as const;

export type PermissionKey = (typeof ALL_PERMISSIONS)[number];

export function getDefaultPermissions(role: WorkspaceRole): string[] {
  switch (role) {
    case 'owner':
    case 'admin':
      return [...ALL_PERMISSIONS];
    case 'member':
      return ['overview', 'inbox', 'contacts', 'engagement', 'automation', 'ads_responses'];
    case 'viewer':
      return ['overview', 'inbox', 'analytics'];
    default:
      return ['inbox'];
  }
}

export interface IWorkspaceMember extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: WorkspaceRole;
  permissions: string[];
  invitedBy?: mongoose.Types.ObjectId;
  status: 'active' | 'invited' | 'suspended';
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceMemberSchema = new Schema<IWorkspaceMember>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: {
      type: String,
      enum: ['owner', 'admin', 'member', 'viewer'],
      default: 'member',
    },
    permissions: {
      type: [String],
      default: ['overview', 'inbox', 'contacts', 'engagement', 'automation', 'ads_responses'],
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: ['active', 'invited', 'suspended'],
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index ensuring a user belongs only once per workspace
WorkspaceMemberSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

export const WorkspaceMember: Model<IWorkspaceMember> =
  mongoose.models.WorkspaceMember ||
  mongoose.model<IWorkspaceMember>('WorkspaceMember', WorkspaceMemberSchema);
