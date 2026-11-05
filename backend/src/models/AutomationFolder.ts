import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IAutomationFolder extends Document {
  workspaceId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  name: string;
  color?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AutomationFolderSchema = new Schema<IAutomationFolder>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    color: { type: String, default: '#0095F6' },
  },
  { timestamps: true }
);

AutomationFolderSchema.index({ workspaceId: 1, name: 1 });

export const AutomationFolder: Model<IAutomationFolder> =
  mongoose.models.AutomationFolder ||
  mongoose.model<IAutomationFolder>('AutomationFolder', AutomationFolderSchema);

