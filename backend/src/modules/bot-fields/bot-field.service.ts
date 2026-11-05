import mongoose from 'mongoose';
import { BotField, IBotField, BotFieldType } from '../../models/BotField.js';
import { BotFieldValue, IBotFieldValue } from '../../models/BotFieldValue.js';
import { BotFieldExecutionLog } from '../../models/BotFieldExecutionLog.js';
import { Automation } from '../../models/Automation.js';
import { Contact } from '../../models/Contact.js';
import { logger } from '../../utils/logger.js';

export interface CreateBotFieldInput {
  name: string;
  type: BotFieldType;
  description?: string;
  folder?: string;
  defaultValue?: any;
  instagramAccountId?: string;
}

export interface ExecuteSetBotFieldParams {
  workspaceId: string;
  automationId?: string;
  nodeId?: string;
  actionId?: string;
  contactId?: string;
  contactIgsid?: string;
  botFieldId: string;
  value: any;
  context?: {
    contact?: any;
    trigger?: any;
    variables?: Record<string, any>;
    [key: string]: any;
  };
}

export class BotFieldService {
  /**
   * Normalize field name to a snake_case key
   */
  normalizeKey(name: string): string {
    return name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  /**
   * Resolves dynamic template variables like {{contact.first_name}}, {{contact.email}}, etc.
   */
  resolveDynamicVariables(rawValue: any, context?: Record<string, any>): any {
    if (typeof rawValue !== 'string') return rawValue;

    const contact = context?.contact || {};
    const variables = context?.variables || {};

    const varMap: Record<string, any> = {
      'contact.first_name': contact.firstName || contact.first_name || '',
      'contact.last_name': contact.lastName || contact.last_name || '',
      'contact.name': contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || '',
      'contact.full_name': contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || '',
      'contact.email': contact.email || '',
      'contact.phone': contact.phone || '',
      'contact.username': contact.username || contact.handle || '',
      'contact.id': contact.id || contact._id || contact.instagramScopedId || '',
      'contact.last_text_input': contact.lastTextInput || contact.last_text_input || '',
      'current_date': new Date().toISOString().split('T')[0],
      'current_time': new Date().toLocaleTimeString(),
      ...variables,
    };

    // Replace {{key}} or {key}
    return rawValue.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key) => {
      const val = varMap[key.trim()];
      return val !== undefined && val !== null ? String(val) : '';
    });
  }

  /**
   * Validates and casts resolved values to their strict schema type
   */
  validateAndCastValue(type: BotFieldType, rawValue: any): any {
    if (rawValue === undefined || rawValue === null || rawValue === '') {
      return null;
    }

    switch (type) {
      case 'text':
        return String(rawValue);

      case 'number': {
        const num = Number(rawValue);
        if (Number.isNaN(num)) {
          throw new Error(`Invalid number value "${rawValue}" for Bot Field of type number.`);
        }
        return num;
      }

      case 'boolean': {
        if (typeof rawValue === 'boolean') return rawValue;
        const normalized = String(rawValue).trim().toLowerCase();
        if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
        if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
        throw new Error(`Invalid boolean value "${rawValue}" for Bot Field of type boolean.`);
      }

      case 'date': {
        const date = new Date(rawValue);
        if (Number.isNaN(date.getTime())) {
          throw new Error(`Invalid date format "${rawValue}" for Bot Field of type date.`);
        }
        return date.toISOString().split('T')[0];
      }

      case 'datetime': {
        const datetime = new Date(rawValue);
        if (Number.isNaN(datetime.getTime())) {
          throw new Error(`Invalid date & time format "${rawValue}" for Bot Field of type datetime.`);
        }
        return datetime.toISOString();
      }

      default:
        return rawValue;
    }
  }

  /**
   * Fetch all Bot Fields for a workspace, including their stored current values
   */
  async getBotFields(workspaceId: string, instagramAccountId?: string): Promise<any[]> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const query: any = { workspaceId: wsId };
    if (instagramAccountId && instagramAccountId !== 'all') {
      query.$or = [
        { instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId) },
        { instagramAccountId: null },
        { instagramAccountId: { $exists: false } },
      ];
    }

    const fields = await BotField.find(query).sort({ createdAt: -1 });
    const fieldIds = fields.map((f) => f._id);

    // Retrieve current values
    const values = await BotFieldValue.find({
      workspaceId: wsId,
      botFieldId: { $in: fieldIds },
    });
    const valueMap = new Map(values.map((v) => [v.botFieldId.toString(), v.value]));

    return fields.map((f) => ({
      ...f.toObject(),
      currentValue: valueMap.get(f._id.toString()) ?? f.defaultValue ?? null,
    }));
  }

  /**
   * Create a new Bot Field definition
   */
  async createBotField(workspaceId: string, userId?: string, data?: CreateBotFieldInput): Promise<IBotField> {
    if (!data?.name || !data.name.trim()) {
      throw new Error('Bot Field name is required.');
    }
    const name = data.name.trim();
    const type: BotFieldType = data.type || 'text';
    const key = this.normalizeKey(name);

    if (!key) {
      throw new Error('Bot Field name must contain valid alphanumeric characters.');
    }

    const wsId = new mongoose.Types.ObjectId(workspaceId);

    // Check for duplicate field name/key (case-insensitive)
    const existing = await BotField.findOne({
      workspaceId: wsId,
      key,
    });

    if (existing) {
      throw new Error(`A Bot Field named "${existing.name}" already exists in this workspace.`);
    }

    let parsedDefault: any = null;
    if (data.defaultValue !== undefined && data.defaultValue !== null && data.defaultValue !== '') {
      parsedDefault = this.validateAndCastValue(type, data.defaultValue);
    }

    const field = await BotField.create({
      workspaceId: wsId,
      userId: userId ? new mongoose.Types.ObjectId(userId) : undefined,
      instagramAccountId: data.instagramAccountId ? new mongoose.Types.ObjectId(data.instagramAccountId) : undefined,
      name,
      key,
      type,
      description: data.description?.trim(),
      folder: data.folder?.trim() || 'Bot Fields',
      defaultValue: parsedDefault,
    });

    // If defaultValue provided, initialize BotFieldValue
    if (parsedDefault !== null) {
      await BotFieldValue.findOneAndUpdate(
        { workspaceId: wsId, botFieldId: field._id },
        {
          workspaceId: wsId,
          userId: userId ? new mongoose.Types.ObjectId(userId) : undefined,
          instagramAccountId: data.instagramAccountId ? new mongoose.Types.ObjectId(data.instagramAccountId) : undefined,
          botFieldId: field._id,
          value: parsedDefault,
          updatedBy: 'initial_default',
        },
        { upsert: true, new: true }
      );
    }

    return field;
  }

  /**
   * Update an existing Bot Field definition
   */
  async updateBotField(
    workspaceId: string,
    id: string,
    updates: Partial<CreateBotFieldInput>
  ): Promise<IBotField> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const field = await BotField.findOne({ _id: new mongoose.Types.ObjectId(id), workspaceId: wsId });
    if (!field) {
      throw new Error(`Bot Field with ID ${id} not found.`);
    }

    if (updates.name && updates.name.trim() !== field.name) {
      const newKey = this.normalizeKey(updates.name);
      const duplicate = await BotField.findOne({
        workspaceId: wsId,
        key: newKey,
        _id: { $ne: field._id },
      });
      if (duplicate) {
        throw new Error(`A Bot Field named "${duplicate.name}" already exists.`);
      }
      field.name = updates.name.trim();
      field.key = newKey;
    }

    if (updates.type) field.type = updates.type;
    if (updates.description !== undefined) field.description = updates.description?.trim();
    if (updates.folder !== undefined) field.folder = updates.folder?.trim() || 'Bot Fields';

    if (updates.defaultValue !== undefined) {
      field.defaultValue = this.validateAndCastValue(field.type, updates.defaultValue);
    }

    await field.save();
    return field;
  }

  /**
   * Delete a Bot Field with reference validation
   */
  async deleteBotField(workspaceId: string, id: string): Promise<boolean> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const fieldId = new mongoose.Types.ObjectId(id);

    const field = await BotField.findOne({ _id: fieldId, workspaceId: wsId });
    if (!field) {
      throw new Error(`Bot Field with ID ${id} not found.`);
    }

    // Reference validation: verify whether any automation uses this botFieldId
    const referencingAutomation = await Automation.findOne({
      workspaceId: wsId,
      isTrash: { $ne: true },
      $or: [
        { 'nodes.data.actions.config.botFieldId': id },
        { 'actions.config.botFieldId': id },
      ],
    });

    if (referencingAutomation) {
      throw new Error(
        `Cannot delete Bot Field "${field.name}" because it is currently used in active automation "${referencingAutomation.name}".`
      );
    }

    await BotField.deleteOne({ _id: fieldId });
    await BotFieldValue.deleteMany({ workspaceId: wsId, botFieldId: fieldId });

    return true;
  }

  /**
   * Execute "Set Bot Field" action during workflow execution
   */
  async executeSetBotField(params: ExecuteSetBotFieldParams): Promise<{
    success: boolean;
    botFieldId: string;
    botFieldName: string;
    previousValue: any;
    newValue: any;
    errorMessage?: string;
  }> {
    const wsId = new mongoose.Types.ObjectId(params.workspaceId);
    const fieldId = new mongoose.Types.ObjectId(params.botFieldId);

    const botField = await BotField.findOne({ _id: fieldId, workspaceId: wsId });
    if (!botField) {
      const errorMsg = `Bot Field with ID ${params.botFieldId} not found in workspace.`;
      logger.error(`[BotFieldExecution] ${errorMsg}`);
      await BotFieldExecutionLog.create({
        workspaceId: wsId,
        automationId: params.automationId ? new mongoose.Types.ObjectId(params.automationId) : undefined,
        nodeId: params.nodeId,
        actionId: params.actionId,
        contactId: params.contactId ? new mongoose.Types.ObjectId(params.contactId) : undefined,
        contactIgsid: params.contactIgsid,
        botFieldId: fieldId,
        botFieldName: 'Unknown field',
        previousValue: null,
        newValue: params.value,
        status: 'failed',
        errorMessage: errorMsg,
        executedAt: new Date(),
      });
      return {
        success: false,
        botFieldId: params.botFieldId,
        botFieldName: 'Unknown field',
        previousValue: null,
        newValue: params.value,
        errorMessage: errorMsg,
      };
    }

    try {
      // 1. Resolve contact & system dynamic variables
      const resolvedValue = this.resolveDynamicVariables(params.value, params.context);

      // 2. Validate & cast against field type
      const castedValue = this.validateAndCastValue(botField.type, resolvedValue);

      // 3. Fetch previous value
      const existingValueDoc = await BotFieldValue.findOne({
        workspaceId: wsId,
        botFieldId: fieldId,
      });
      const previousValue = existingValueDoc?.value ?? botField.defaultValue ?? null;

      // 4. Save updated value to MongoDB
      await BotFieldValue.findOneAndUpdate(
        { workspaceId: wsId, botFieldId: fieldId },
        {
          workspaceId: wsId,
          botFieldId: fieldId,
          value: castedValue,
          updatedBy: params.automationId ? `automation:${params.automationId}` : 'manual_execution',
          updatedAt: new Date(),
        },
        { upsert: true, new: true }
      );

      // 5. Record execution log
      await BotFieldExecutionLog.create({
        workspaceId: wsId,
        automationId: params.automationId ? new mongoose.Types.ObjectId(params.automationId) : undefined,
        nodeId: params.nodeId,
        actionId: params.actionId,
        contactId: params.contactId ? new mongoose.Types.ObjectId(params.contactId) : undefined,
        contactIgsid: params.contactIgsid,
        botFieldId: fieldId,
        botFieldName: botField.name,
        previousValue,
        newValue: castedValue,
        status: 'success',
        executedAt: new Date(),
      });

      logger.info(
        `[BotFieldExecution] Successfully updated Bot Field "${botField.name}" (${botField._id}) from ${JSON.stringify(previousValue)} to ${JSON.stringify(castedValue)}`
      );

      return {
        success: true,
        botFieldId: botField._id.toString(),
        botFieldName: botField.name,
        previousValue,
        newValue: castedValue,
      };
    } catch (err: any) {
      logger.error(`[BotFieldExecution] Failed to set Bot Field "${botField.name}": ${err.message}`);

      await BotFieldExecutionLog.create({
        workspaceId: wsId,
        automationId: params.automationId ? new mongoose.Types.ObjectId(params.automationId) : undefined,
        nodeId: params.nodeId,
        actionId: params.actionId,
        contactId: params.contactId ? new mongoose.Types.ObjectId(params.contactId) : undefined,
        contactIgsid: params.contactIgsid,
        botFieldId: fieldId,
        botFieldName: botField.name,
        previousValue: null,
        newValue: params.value,
        status: 'failed',
        errorMessage: err.message,
        executedAt: new Date(),
      });

      return {
        success: false,
        botFieldId: botField._id.toString(),
        botFieldName: botField.name,
        previousValue: null,
        newValue: params.value,
        errorMessage: err.message,
      };
    }
  }

  /**
   * Retrieve execution logs for bot fields
   */
  async getExecutionLogs(workspaceId: string, query?: { botFieldId?: string; automationId?: string; limit?: number }) {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const filter: any = { workspaceId: wsId };
    if (query?.botFieldId) filter.botFieldId = new mongoose.Types.ObjectId(query.botFieldId);
    if (query?.automationId) filter.automationId = new mongoose.Types.ObjectId(query.automationId);

    const limit = query?.limit || 50;
    return BotFieldExecutionLog.find(filter).sort({ executedAt: -1 }).limit(limit);
  }
}

export const botFieldService = new BotFieldService();

