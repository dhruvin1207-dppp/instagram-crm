import mongoose, { Schema, Document, Model } from 'mongoose';

export type CustomFieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'dropdown'
  | 'select'
  | 'multiselect'
  | 'multi_select';

export interface ICustomField extends Document {
  workspaceId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  instagramAccountId?: mongoose.Types.ObjectId;
  name: string;
  key?: string;
  type: CustomFieldType;
  description?: string;
  defaultValue?: any;
  options?: string[];
  isActive?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CustomFieldSchema = new Schema<ICustomField>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    instagramAccountId: { type: Schema.Types.ObjectId, ref: 'InstagramAccount', index: true },
    name: { type: String, required: true, trim: true },
    key: { type: String, trim: true },
    type: {
      type: String,
      enum: ['text', 'number', 'date', 'datetime', 'boolean', 'dropdown', 'select', 'multiselect', 'multi_select'],
      default: 'text',
      required: true,
    },
    options: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true },
    description: { type: String, trim: true },
    defaultValue: { type: Schema.Types.Mixed },
  },
  {
    timestamps: true,
  }
);

CustomFieldSchema.index({ workspaceId: 1, name: 1 }, { unique: true });

export const CustomField: Model<ICustomField> =
  mongoose.models.CustomField || mongoose.model<ICustomField>('CustomField', CustomFieldSchema);
