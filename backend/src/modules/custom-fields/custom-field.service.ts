import mongoose from 'mongoose';
import { CustomField, ICustomField, CustomFieldType } from '../../models/CustomField.js';
import { Contact } from '../../models/Contact.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

const DEFAULT_WORKSPACE_FIELDS: Array<{ name: string; type: CustomFieldType; options?: string[] }> = [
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
    let fields = await CustomField.find({ workspaceId: wsId, isActive: { $ne: false } }).sort({ createdAt: 1 });

    // Seed default fields for the workspace if none exist yet
    if (fields.length === 0) {
      try {
        const seeded = DEFAULT_WORKSPACE_FIELDS.map((f) => ({
          workspaceId: wsId,
          name: f.name,
          type: f.type,
          options: f.options || [],
          isActive: true,
          key: f.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''),
        }));
        await CustomField.insertMany(seeded, { ordered: false });
      } catch {
        // Ignore duplicate key errors if already seeded concurrently
      }
      fields = await CustomField.find({ workspaceId: wsId, isActive: { $ne: false } }).sort({ createdAt: 1 });
    }

    return fields;
  }

  async getCustomFieldById(workspaceId: string, id: string): Promise<ICustomField> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const field = await CustomField.findOne({ _id: id, workspaceId: wsId });
    if (!field) throw new NotFoundError('Custom field not found');
    return field;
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
      options?: string[];
      isActive?: boolean;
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
      if (existing.isActive === false) {
        existing.isActive = true;
        if (data.type) existing.type = data.type;
        if (data.options) existing.options = data.options;
        await existing.save();
      }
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
      options: Array.isArray(data.options) ? data.options : [],
      isActive: data.isActive ?? true,
      description: data.description?.trim(),
      defaultValue: data.defaultValue,
    });
  }

  async updateCustomField(
    workspaceId: string,
    id: string,
    data: { name?: string; type?: CustomFieldType; description?: string; options?: string[]; isActive?: boolean }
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
    if (data.options !== undefined && Array.isArray(data.options)) field.options = data.options;
    if (data.isActive !== undefined) field.isActive = data.isActive;

    await field.save();
    return field;
  }

  async deleteCustomField(workspaceId: string, id: string): Promise<boolean> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const field = await CustomField.findOne({ _id: id, workspaceId: wsId });
    if (!field) throw new NotFoundError('Custom field not found');

    // Soft-deactivate to prevent breaking historical logs/automations while hiding from active lists
    field.isActive = false;
    await field.save();
    return true;
  }

  async evaluateCustomFieldCondition(
    workspaceId: string,
    contactId: string,
    condition: any
  ): Promise<{ matched: boolean; evaluated: boolean; unavailable?: boolean; value?: any }> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const contact = await Contact.findOne({ _id: contactId, workspaceId: wsId });
    if (!contact) {
      throw new NotFoundError('Contact not found');
    }

    let fieldDoc: ICustomField | null = null;
    const fieldIdOrKey = condition.customFieldId || condition.field || condition.id;

    if (fieldIdOrKey && mongoose.Types.ObjectId.isValid(fieldIdOrKey)) {
      fieldDoc = await CustomField.findOne({ _id: fieldIdOrKey, workspaceId: wsId });
    }
    if (!fieldDoc && condition.field) {
      fieldDoc = await CustomField.findOne({
        workspaceId: wsId,
        $or: [{ name: condition.field }, { key: condition.field }],
      });
    }

    const fieldKey = fieldDoc?.key || condition.field;
    const fieldName = fieldDoc?.name || condition.name || condition.field;
    const fieldType = (fieldDoc?.type || condition.dataType || condition.customFieldType || 'text').toLowerCase();
    const op = (condition.operator || 'is').toLowerCase().trim();

    // Stored custom field value lookup
    const rawVal =
      (fieldDoc?._id ? contact.customFields?.[fieldDoc._id.toString()] : undefined) ??
      (fieldKey ? contact.customFields?.[fieldKey] : undefined) ??
      (fieldName ? contact.customFields?.[fieldName] : undefined) ??
      contact.customFields?.[condition.field];

    return this.evaluateFieldLogic(fieldType, op, rawVal, condition);
  }

  evaluateFieldLogic(
    fieldType: string,
    op: string,
    rawVal: any,
    condition: any
  ): { matched: boolean; evaluated: boolean; unavailable?: boolean; value?: any } {
    // 1. Text Fields
    if (fieldType === 'text') {
      const valStr = rawVal !== null && rawVal !== undefined ? String(rawVal).trim() : '';
      const isUnknown = valStr.length === 0;

      if (op === 'is_unknown' || op === 'is unknown' || op === 'unknown') {
        return { matched: isUnknown, evaluated: true, value: rawVal };
      }
      if (op === 'has_any_value' || op === 'has any value') {
        return { matched: !isUnknown, evaluated: true, value: rawVal };
      }

      const caseSensitive = Boolean(condition.caseSensitive);
      const targetVal = condition.value !== null && condition.value !== undefined ? String(condition.value).trim() : '';
      const a = caseSensitive ? valStr : valStr.toLowerCase();
      const b = caseSensitive ? targetVal : targetVal.toLowerCase();

      let matched = false;
      if (op === 'is' || op === '==' || op === '===') {
        matched = !isUnknown && a === b;
      } else if (op === "isn't" || op === 'isnt' || op === 'is_not' || op === '!=') {
        matched = isUnknown || a !== b;
      } else if (op === 'contains') {
        matched = !isUnknown && a.includes(b);
      } else if (op === 'doesnt_contain' || op === "doesn't contain" || op === 'does_not_contain') {
        matched = isUnknown || !a.includes(b);
      } else if (op === 'begins_with' || op === 'begins with' || op === 'starts_with') {
        matched = !isUnknown && a.startsWith(b);
      } else {
        matched = !isUnknown && a === b;
      }

      return { matched, evaluated: true, value: rawVal };
    }

    // 2. Number Fields
    if (fieldType === 'number') {
      const isCountAvailable =
        rawVal !== undefined && rawVal !== null && rawVal !== '' && !isNaN(Number(rawVal));

      if (!isCountAvailable) {
        let matched = false;
        if (op === 'is_unknown' || op === 'is unknown' || op === 'unknown') {
          matched = true;
        } else if (op === 'has_any_value' || op === 'has any value') {
          matched = false;
        }
        return {
          matched,
          evaluated: true,
          unavailable: !matched && !['is_unknown', 'is unknown', 'has_any_value', 'has any value'].includes(op),
          value: null,
        };
      }

      const numVal = Number(rawVal);
      const target = Number(condition.value) || 0;
      let matched = false;

      if (op === 'is_unknown' || op === 'is unknown' || op === 'unknown') {
        matched = false;
      } else if (op === 'has_any_value' || op === 'has any value') {
        matched = true;
      } else if (op === 'greater_than' || op === 'greater than' || op === '>') {
        matched = numVal > target;
      } else if (op === 'greater_than_or_equal' || op === 'greater than or equal' || op === '>=') {
        matched = numVal >= target;
      } else if (op === 'less_than' || op === 'less than' || op === '<') {
        matched = numVal < target;
      } else if (op === 'less_than_or_equal' || op === 'less than or equal' || op === '<=') {
        matched = numVal <= target;
      } else if (op === 'is_exactly' || op === 'is exactly' || op === 'is' || op === '==' || op === '===') {
        matched = numVal === target;
      } else if (op === "isn't" || op === 'isnt' || op === 'is_not' || op === '!=') {
        matched = numVal !== target;
      } else {
        matched = numVal === target;
      }

      return { matched, evaluated: true, value: numVal };
    }

    // 3. Date / DateTime Fields
    if (fieldType === 'date' || fieldType === 'datetime') {
      const dateVal = rawVal ? new Date(rawVal) : null;
      const hasValidDate = dateVal instanceof Date && !isNaN(dateVal.getTime());

      if (!hasValidDate) {
        let matched = false;
        if (op === 'is_unknown' || op === 'is unknown' || op === 'unknown') {
          matched = true;
        } else if (op === 'has_any_value' || op === 'has any value') {
          matched = false;
        }
        return {
          matched,
          evaluated: true,
          unavailable: !matched && !['is_unknown', 'is unknown', 'has_any_value', 'has any value'].includes(op),
          value: null,
        };
      }

      if (op === 'is_unknown' || op === 'is unknown' || op === 'unknown') {
        return { matched: false, evaluated: true, value: dateVal.toISOString() };
      }
      if (op === 'has_any_value' || op === 'has any value') {
        return { matched: true, evaluated: true, value: dateVal.toISOString() };
      }

      let matched = false;
      const isRelative =
        condition.dateType === 'relative' ||
        op === 'less_than' ||
        op === 'less than' ||
        op === 'more_than' ||
        op === 'more than';

      if (isRelative) {
        const amount = Math.max(0, Number(condition.timeAmount) || 24);
        const unit = (condition.timeUnit || 'hours').toLowerCase();
        const unitMs =
          unit === 'minutes' ? 60 * 1000 : unit === 'days' ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000;
        const durationMs = amount * unitMs;
        const elapsedMs = Date.now() - dateVal.getTime();

        if (op === 'less_than' || op === 'less than') {
          matched = elapsedMs < durationMs;
        } else if (op === 'more_than' || op === 'more than') {
          matched = elapsedMs > durationMs;
        } else if (op === 'after') {
          matched = dateVal.getTime() > (Date.now() - durationMs);
        } else if (op === 'before') {
          matched = dateVal.getTime() < (Date.now() - durationMs);
        } else if (op === 'on') {
          const targetDate = new Date(Date.now() - durationMs);
          matched = dateVal.toDateString() === targetDate.toDateString();
        }
      } else {
        const targetDate = condition.value ? new Date(condition.value) : null;
        if (!targetDate || isNaN(targetDate.getTime())) {
          matched = false;
        } else if (op === 'after') {
          matched = dateVal.getTime() > targetDate.getTime();
        } else if (op === 'before') {
          matched = dateVal.getTime() < targetDate.getTime();
        } else if (op === 'on') {
          matched = dateVal.toDateString() === targetDate.toDateString();
        } else if (op === 'less_than' || op === 'less than') {
          matched = dateVal.getTime() > targetDate.getTime();
        } else if (op === 'more_than' || op === 'more than') {
          matched = dateVal.getTime() < targetDate.getTime();
        }
      }

      return { matched, evaluated: true, value: dateVal.toISOString() };
    }

    // 4. Boolean Fields
    if (fieldType === 'boolean') {
      if (rawVal === null || rawVal === undefined || rawVal === '') {
        let matched = false;
        if (op === 'is_unknown' || op === 'is unknown' || op === 'unknown') {
          matched = true;
        } else if (op === 'has_any_value' || op === 'has any value') {
          matched = false;
        }
        return {
          matched,
          evaluated: true,
          unavailable: !matched && !['is_unknown', 'is unknown', 'has_any_value', 'has any value'].includes(op),
          value: null,
        };
      }

      const boolVal = Boolean(rawVal === true || rawVal === 'true' || rawVal === 'yes');
      const targetBool = Boolean(
        condition.value === true ||
        condition.value === 'yes' ||
        condition.value === 'Yes' ||
        condition.value === 'true'
      );

      let matched = false;
      if (op === 'is_unknown' || op === 'is unknown' || op === 'unknown') {
        matched = false;
      } else if (op === 'has_any_value' || op === 'has any value') {
        matched = true;
      } else if (op === 'is' || op === '==' || op === '===') {
        matched = boolVal === targetBool;
      } else if (op === "isn't" || op === 'isnt' || op === 'is_not' || op === '!=') {
        matched = boolVal !== targetBool;
      } else {
        matched = boolVal === targetBool;
      }

      return { matched, evaluated: true, value: boolVal };
    }

    // 5. Dropdown / Select Fields
    if (fieldType === 'dropdown' || fieldType === 'select') {
      const valStr = rawVal !== null && rawVal !== undefined ? String(rawVal).trim() : '';
      const isUnknown = valStr.length === 0;

      if (op === 'is_unknown' || op === 'is unknown' || op === 'unknown') {
        return { matched: isUnknown, evaluated: true, value: rawVal };
      }
      if (op === 'has_any_value' || op === 'has any value') {
        return { matched: !isUnknown, evaluated: true, value: rawVal };
      }

      const targetVal = condition.value !== null && condition.value !== undefined ? String(condition.value).trim() : '';
      let matched = false;

      if (op === 'is' || op === '==' || op === '===') {
        matched = !isUnknown && valStr.toLowerCase() === targetVal.toLowerCase();
      } else if (op === "isn't" || op === 'isnt' || op === 'is_not' || op === '!=') {
        matched = isUnknown || valStr.toLowerCase() !== targetVal.toLowerCase();
      } else {
        matched = !isUnknown && valStr.toLowerCase() === targetVal.toLowerCase();
      }

      return { matched, evaluated: true, value: rawVal };
    }

    // 6. Multi-select Fields
    if (fieldType === 'multiselect' || fieldType === 'multi_select') {
      let storedArr: string[] = [];
      if (Array.isArray(rawVal)) {
        storedArr = rawVal.map((v: any) => String(v).trim().toLowerCase());
      } else if (typeof rawVal === 'string' && rawVal.trim()) {
        storedArr = rawVal.split(',').map((v: string) => v.trim().toLowerCase());
      }

      const isUnknown = storedArr.length === 0;

      if (op === 'is_unknown' || op === 'is unknown' || op === 'unknown') {
        return { matched: isUnknown, evaluated: true, value: rawVal };
      }
      if (op === 'has_any_value' || op === 'has any value') {
        return { matched: !isUnknown, evaluated: true, value: rawVal };
      }

      // Convert target value to array
      let targets: string[] = [];
      if (Array.isArray(condition.value)) {
        targets = condition.value.map((v: any) => String(v).trim().toLowerCase());
      } else if (typeof condition.value === 'string' && condition.value.trim()) {
        targets = condition.value.split(',').map((v: string) => v.trim().toLowerCase());
      }

      let matched = false;
      if (op === 'contains') {
        // Stored items contain target(s)
        matched = targets.length > 0 && targets.some((t) => storedArr.includes(t));
      } else if (op === 'doesnt_contain' || op === "doesn't contain") {
        matched = targets.length === 0 || !targets.some((t) => storedArr.includes(t));
      } else if (op === 'contains_any_of' || op === 'contains any of') {
        matched = targets.some((t) => storedArr.includes(t));
      } else if (op === 'contains_all_of' || op === 'contains all of') {
        matched = targets.length > 0 && targets.every((t) => storedArr.includes(t));
      } else {
        matched = targets.some((t) => storedArr.includes(t));
      }

      return { matched, evaluated: true, value: rawVal };
    }

    return { matched: false, evaluated: true, value: rawVal };
  }
}

export const customFieldService = new CustomFieldService();
