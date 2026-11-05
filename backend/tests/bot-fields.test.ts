import { describe, it, expect, beforeEach, vi } from 'vitest';
import mongoose from 'mongoose';
import { BotField } from '../src/models/BotField.js';
import { BotFieldValue } from '../src/models/BotFieldValue.js';
import { BotFieldExecutionLog } from '../src/models/BotFieldExecutionLog.js';
import { botFieldService } from '../src/modules/bot-fields/bot-field.service.js';

describe('Bot Fields - Creation, Validation & Execution Engine', () => {
  const workspaceId = new mongoose.Types.ObjectId().toString();
  const userId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Field Normalization & Creation', () => {
    it('should correctly normalize field names to snake_case keys', () => {
      expect(botFieldService.normalizeKey('Product Quantity')).toBe('product_quantity');
      expect(botFieldService.normalizeKey('Order # Status!!')).toBe('order_status');
      expect(botFieldService.normalizeKey('  Total Revenue 2026 ')).toBe('total_revenue_2026');
    });

    it('should validate and cast values strictly according to field type', () => {
      // Number
      expect(botFieldService.validateAndCastValue('number', '42')).toBe(42);
      expect(botFieldService.validateAndCastValue('number', 100)).toBe(100);
      expect(() => botFieldService.validateAndCastValue('number', 'not-a-number')).toThrow(/Invalid number value/);

      // Boolean
      expect(botFieldService.validateAndCastValue('boolean', 'true')).toBe(true);
      expect(botFieldService.validateAndCastValue('boolean', 'false')).toBe(false);
      expect(botFieldService.validateAndCastValue('boolean', '1')).toBe(true);
      expect(botFieldService.validateAndCastValue('boolean', '0')).toBe(false);
      expect(() => botFieldService.validateAndCastValue('boolean', 'maybe')).toThrow(/Invalid boolean value/);

      // Date
      expect(botFieldService.validateAndCastValue('date', '2026-11-04')).toBe('2026-11-04');
      expect(() => botFieldService.validateAndCastValue('date', 'invalid-date')).toThrow(/Invalid date format/);

      // DateTime
      const dt = '2026-11-04T10:00:00.000Z';
      expect(botFieldService.validateAndCastValue('datetime', dt)).toBe(dt);
      expect(() => botFieldService.validateAndCastValue('datetime', 'not-a-date')).toThrow(/Invalid date & time format/);

      // Text
      expect(botFieldService.validateAndCastValue('text', 12345)).toBe('12345');
      expect(botFieldService.validateAndCastValue('text', 'VIP Customer')).toBe('VIP Customer');
    });

    it('should resolve dynamic template variables in text values', () => {
      const context = {
        contact: {
          firstName: 'Sarah',
          lastName: 'Connor',
          email: 'sarah@sky.net',
          phone: '+15551234567',
        },
        variables: {
          order_id: 'ORD-999',
        },
      };

      const resolved = botFieldService.resolveDynamicVariables(
        'Hello {{contact.first_name}} {{contact.last_name}}! Order: {{order_id}}',
        context
      );
      expect(resolved).toBe('Hello Sarah Connor! Order: ORD-999');
    });
  });

  describe('2. Execution Flow with Set Bot Field', () => {
    it('should execute Set Bot Field and log previous and new values', async () => {
      const mockField = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Product Quantity',
        key: 'product_quantity',
        type: 'number',
        folder: 'Bot Fields',
        defaultValue: 0,
      };

      vi.spyOn(BotField, 'findOne').mockResolvedValue(mockField as any);
      vi.spyOn(BotFieldValue, 'findOne').mockResolvedValue({
        value: 10,
      } as any);
      vi.spyOn(BotFieldValue, 'findOneAndUpdate').mockResolvedValue({
        value: 15,
      } as any);
      vi.spyOn(BotFieldExecutionLog, 'create').mockResolvedValue({} as any);

      const result = await botFieldService.executeSetBotField({
        workspaceId,
        automationId: new mongoose.Types.ObjectId().toString(),
        nodeId: 'node_action_1',
        actionId: 'act_1',
        botFieldId: mockField._id.toString(),
        value: '15',
      });

      expect(result.success).toBe(true);
      expect(result.previousValue).toBe(10);
      expect(result.newValue).toBe(15);
      expect(result.botFieldName).toBe('Product Quantity');
      expect(BotFieldExecutionLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          botFieldName: 'Product Quantity',
          previousValue: 10,
          newValue: 15,
          status: 'success',
        })
      );
    });

    it('should record failure when value fails type validation', async () => {
      const mockField = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Inventory Count',
        key: 'inventory_count',
        type: 'number',
        folder: 'Bot Fields',
      };

      vi.spyOn(BotField, 'findOne').mockResolvedValue(mockField as any);
      vi.spyOn(BotFieldExecutionLog, 'create').mockResolvedValue({} as any);

      const result = await botFieldService.executeSetBotField({
        workspaceId,
        automationId: new mongoose.Types.ObjectId().toString(),
        nodeId: 'node_action_2',
        actionId: 'act_2',
        botFieldId: mockField._id.toString(),
        value: 'invalid_number_string',
      });

      expect(result.success).toBe(false);
      expect(result.errorMessage).toMatch(/Invalid number value/);
      expect(BotFieldExecutionLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'failed',
          errorMessage: expect.stringMatching(/Invalid number value/),
        })
      );
    });
  });
});

