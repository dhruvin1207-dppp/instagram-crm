import mongoose from 'mongoose';
import { CustomField, ICustomField, CustomFieldType } from '../../models/CustomField.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

const DEFAULT_WORKSPACE_FIELDS: Array<{ name: string; type: CustomFieldType }> = [
  { name: 'contact', type: 'number' },
  { name: 'Field', type: 'text' },
  { name: 'Group size', type: 'text' },
  { name: 'Phone', type: 'number' },
  { name: 'Phone number', type: 'number' },
  { name: 'When and where?', type: 'text' },
];

export class CustomFieldService {
  async getCustomFields(workspaceId: string): Promise<ICustomField[]> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    let fields = await CustomField.find({ workspaceId: wsId }).sort({ createdAt: 1 });

    // Seed default fields for the workspace if none exist yet
    if (fields.length === 0) {
      try {
        const seeded = DEFAULT_WORKSPACE_FIELDS.map((f) => ({
          workspaceId: wsId,
          name: f.name,
          type: f.type,
          key: f.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''),
        }));
        await CustomField.insertMany(seeded, { ordered: false });
      } catch {
        // Ignore duplicate key errors if already seeded concurrently
      }
      fields = await CustomField.find({ workspaceId: wsId }).sort({ createdAt: 1 });
    }

    return fields;
  }

  async createCustomField(
    workspaceId: string,
    data: {
      name: string;
      type: CustomFieldType;
      description?: string;
      userId?: string;
      instagramAccountId?: string;
      defaultValue?: any;
    }
  ): Promise<ICustomField> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const trimmedName = (data.name || '').trim();

    if (!trimmedName) {
      throw new BadRequestError('Custom field name is required.');
    }

    const existing = await CustomField.findOne({
      workspaceId: wsId,
      name: { $regex: new RegExp(`^${trimmedName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, 'i') },
    });
    if (existing) {
      return existing;
    }

    const normalizedKey = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

    return CustomField.create({
      workspaceId: wsId,
      userId: data.userId && mongoose.Types.ObjectId.isValid(data.userId) ? new mongoose.Types.ObjectId(data.userId) : undefined,
      instagramAccountId: data.instagramAccountId && mongoose.Types.ObjectId.isValid(data.instagramAccountId)
        ? new mongoose.Types.ObjectId(data.instagramAccountId)
        : undefined,
      name: trimmedName,
      key: normalizedKey,
      type: data.type || 'text',
      description: data.description?.trim(),
      defaultValue: data.defaultValue,
    });
  }

  async updateCustomField(
    workspaceId: string,
    id: string,
    data: { name?: string; type?: CustomFieldType; description?: string }
  ): Promise<ICustomField> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const field = await CustomField.findOne({ _id: id, workspaceId: wsId });
    if (!field) throw new NotFoundError('Custom field not found');

    if (data.name && data.name.trim()) {
      field.name = data.name.trim();
      field.key = data.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    }
    if (data.type) field.type = data.type;
    if (data.description !== undefined) field.description = data.description;

    await field.save();
    return field;
  }

  async deleteCustomField(workspaceId: string, id: string): Promise<boolean> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const field = await CustomField.findOne({ _id: id, workspaceId: wsId });
    if (!field) throw new NotFoundError('Custom field not found');

    await field.deleteOne();
    return true;
  }
}

export const customFieldService = new CustomFieldService();
