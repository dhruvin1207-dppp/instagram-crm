import { describe, it, expect, beforeEach, vi, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { Automation } from '../src/models/Automation.js';
import { AutomationPause } from '../src/models/AutomationPause.js';
import { Contact } from '../src/models/Contact.js';
import { conversionEventService, META_STANDARD_CONVERSION_EVENTS } from '../src/services/conversion-event.service.js';
import { automationPauseService } from '../src/modules/automation/automation-pause.service.js';
import { dynamicRequestService } from '../src/services/dynamic-request.service.js';
import { automationService } from '../src/modules/automation/automation.service.js';
import { delaySchedulerService } from '../src/services/delay-scheduler.service.js';

describe('Extended Actions: Make External Request, Log Conversion Event & Pause All Automations', () => {
  const workspaceId = new mongoose.Types.ObjectId().toString();
  const userId = new mongoose.Types.ObjectId().toString();
  const instagramAccountId = new mongoose.Types.ObjectId().toString();
  const automationId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(() => {
    delaySchedulerService.stop();
  });

  describe('1. Conversion Event Service', () => {
    it('should return standard Meta Conversion Events', () => {
      const events = conversionEventService.getStandardEvents();
      expect(Array.isArray(events)).toBe(true);
      expect(events.length).toBeGreaterThanOrEqual(15);
      const names = events.map((e) => e.name);
      expect(names).toContain('Purchase');
      expect(names).toContain('Lead');
      expect(names).toContain('CompleteRegistration');
      expect(names).toContain('Contact');
      expect(names).toContain('AddToCart');
    });

    it('should interpolate contact variables into event properties', () => {
      const context = {
        contact: {
          id: 'contact_123',
          email: 'test@example.com',
          firstName: 'John',
        },
        'contact.id': 'contact_123',
        'contact.email': 'test@example.com',
        'contact.first_name': 'John',
      };

      const result = conversionEventService.interpolate(
        'order_{{contact.id}}_{{contact.first_name}}',
        context
      );
      expect(result).toBe('order_contact_123_John');
    });

    it('should log conversion event with deduplication ID and hash user data', async () => {
      const res = await conversionEventService.logConversionEvent({
        workspaceId,
        automationId,
        nodeId: 'node_test_conv',
        eventName: 'Purchase',
        eventId: 'purchase_unique_999',
        eventValue: 149.99,
        currency: 'USD',
        context: {
          contact: {
            _id: new mongoose.Types.ObjectId(),
            email: 'buyer@example.com',
            firstName: 'Sarah',
            lastName: 'Connor',
            phone: '+15551234567',
          },
        },
      });

      expect(res.success).toBe(true);
      expect(res.eventName).toBe('Purchase');
      expect(res.eventId).toBe('purchase_unique_999');
      expect(res.eventValue).toBe(149.99);
      expect(res.currency).toBe('USD');
    });

    it('should fail if event name is missing or blank', async () => {
      await expect(
        conversionEventService.logConversionEvent({
          workspaceId,
          eventName: '   ',
        })
      ).rejects.toThrow(/Event name is required/);
    });
  });

  describe('2. Automation Pause Service', () => {
    it('should calculate proper resume dates for all duration intervals', () => {
      const now = Date.now();

      const d30 = automationPauseService.calculateResumeDate('30_minutes');
      expect(d30).not.toBeNull();
      expect(d30!.getTime() - now).toBeGreaterThanOrEqual(29 * 60 * 1000);
      expect(d30!.getTime() - now).toBeLessThanOrEqual(31 * 60 * 1000);

      const d1h = automationPauseService.calculateResumeDate('1_hour');
      expect(d1h!.getTime() - now).toBeGreaterThanOrEqual(59 * 60 * 1000);

      const d3h = automationPauseService.calculateResumeDate('3_hours');
      expect(d3h!.getTime() - now).toBeGreaterThanOrEqual(2.9 * 3600 * 1000);

      const d6h = automationPauseService.calculateResumeDate('6_hours');
      expect(d6h!.getTime() - now).toBeGreaterThanOrEqual(5.9 * 3600 * 1000);

      const d12h = automationPauseService.calculateResumeDate('12_hours');
      expect(d12h!.getTime() - now).toBeGreaterThanOrEqual(11.9 * 3600 * 1000);

      const d1d = automationPauseService.calculateResumeDate('1_day');
      expect(d1d!.getTime() - now).toBeGreaterThanOrEqual(23.9 * 3600 * 1000);

      const dForever = automationPauseService.calculateResumeDate('forever');
      expect(dForever).toBeNull();
    });

    it('should pause active automations and save AutomationPause record', async () => {
      const autoId1 = new mongoose.Types.ObjectId();
      const autoId2 = new mongoose.Types.ObjectId();

      vi.spyOn(Automation, 'find').mockResolvedValue([
        { _id: autoId1, name: 'Welcome Auto' },
        { _id: autoId2, name: 'Reel Lead Auto' },
      ] as any);

      const updateManySpy = vi.spyOn(Automation, 'updateMany').mockResolvedValue({
        acknowledged: true,
        modifiedCount: 2,
        matchedCount: 2,
        upsertedCount: 0,
        upsertedId: null,
      });

      const pauseId = new mongoose.Types.ObjectId();
      vi.spyOn(AutomationPause, 'create').mockResolvedValue({
        _id: pauseId,
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        pauseDuration: '3_hours',
        status: 'active',
      } as any);

      const res = await automationPauseService.pauseAllAutomations({
        workspaceId,
        userId,
        instagramAccountId,
        automationId,
        pauseDuration: '3_hours',
      });

      expect(updateManySpy).toHaveBeenCalledWith(
        { _id: { $in: [autoId1, autoId2] } },
        { $set: { status: 'paused' } }
      );
      expect(res.pausedCount).toBe(2);
      expect(res.pauseDuration).toBe('3_hours');
      expect(res.status).toBe('active');
    });

    it('should resume expired pauses and set automations back to active', async () => {
      const autoId1 = new mongoose.Types.ObjectId();
      const pauseRecord = {
        _id: new mongoose.Types.ObjectId(),
        status: 'active',
        resumeAt: new Date(Date.now() - 1000),
        affectedAutomationIds: [autoId1],
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(AutomationPause, 'find').mockResolvedValue([pauseRecord] as any);
      const updateManySpy = vi.spyOn(Automation, 'updateMany').mockResolvedValue({
        acknowledged: true,
        modifiedCount: 1,
        matchedCount: 1,
        upsertedCount: 0,
        upsertedId: null,
      });

      const count = await automationPauseService.checkAndResumeExpiredPauses();
      expect(count).toBe(1);
      expect(updateManySpy).toHaveBeenCalledWith(
        { _id: { $in: [autoId1] }, status: 'paused' },
        { $set: { status: 'active' } }
      );
      expect(pauseRecord.status).toBe('resumed');
      expect(pauseRecord.save).toHaveBeenCalled();
    });
  });

  describe('3. Engine Execution of Action Node Types', () => {
    it('should execute make_external_request action in automation workflow', async () => {
      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Dynamic Request Automation',
        nodes: [
          {
            id: 'node_actions_req',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_req_1',
                  type: 'make_external_request',
                  config: {
                    method: 'POST',
                    url: 'https://api.example.com/webhook',
                    bodyFields: [{ key: 'order_id', value: '1001' }],
                  },
                },
              ],
            },
          },
        ],
        edges: [],
      };

      const mockContact = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        username: 'coder_pro',
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);
      vi.spyOn(dynamicRequestService, 'executeRequest').mockResolvedValue({
        success: true,
        statusCode: 200,
        statusText: 'OK',
        executionTimeMs: 120,
        headers: {},
        data: { message: 'received' },
        mappedVariables: { tracking_code: 'TRK999' },
      });

      const execution: any = {
        collectedData: {},
        actionsExecuted: [],
      };

      const accountDoc = {
        _id: new mongoose.Types.ObjectId(instagramAccountId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      };

      await (automationService as any).executeNode({
        node: mockAutomation.nodes[0],
        automation: mockAutomation,
        account: accountDoc,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_99' },
        execution,
      });

      expect(execution.actionsExecuted).toHaveLength(1);
      expect(execution.actionsExecuted[0].actionType).toBe('make_external_request');
      expect(execution.actionsExecuted[0].status).toBe('success');
      expect(execution.actionsExecuted[0].output.statusCode).toBe(200);
      expect(execution.collectedData.tracking_code).toBe('TRK999');
    });

    it('should execute log_conversion_event action in automation workflow', async () => {
      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Conversion Automation',
        nodes: [
          {
            id: 'node_actions_conv',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_conv_1',
                  type: 'log_conversion_event',
                  config: {
                    eventName: 'Purchase',
                    eventValue: '89.90',
                    currency: 'USD',
                  },
                },
              ],
            },
          },
        ],
        edges: [],
      };

      const mockContact = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        username: 'test_shopper',
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);

      vi.spyOn(conversionEventService, 'logConversionEvent').mockResolvedValue({
        success: true,
        eventName: 'Purchase',
        eventId: 'evt_123',
        eventValue: 89.9,
        currency: 'USD',
        sentToMeta: false,
        timestamp: new Date(),
      });

      const execution: any = {
        collectedData: {},
        actionsExecuted: [],
      };

      const accountDoc = {
        _id: new mongoose.Types.ObjectId(instagramAccountId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      };

      await (automationService as any).executeNode({
        node: mockAutomation.nodes[0],
        automation: mockAutomation,
        account: accountDoc,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_99', userName: 'test_shopper' },
        execution,
      });

      expect(execution.actionsExecuted).toHaveLength(1);
      expect(execution.actionsExecuted[0].actionType).toBe('log_conversion_event');
      expect(execution.actionsExecuted[0].status).toBe('success');
      expect(execution.actionsExecuted[0].output.eventName).toBe('Purchase');
    });

    it('should execute pause_all_automations action in automation workflow', async () => {
      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Pause Automation',
        nodes: [
          {
            id: 'node_actions_pause',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_pause_1',
                  type: 'pause_all_automations',
                  config: {
                    pauseDuration: '6_hours',
                  },
                },
              ],
            },
          },
        ],
        edges: [],
      };

      const mockContact = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        username: 'vip_user',
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);

      vi.spyOn(automationPauseService, 'pauseAllAutomations').mockResolvedValue({
        pauseId: 'pause_123',
        pausedCount: 3,
        affectedAutomationIds: ['id1', 'id2', 'id3'],
        pauseDuration: '6_hours',
        resumeAt: new Date(Date.now() + 6 * 3600 * 1000),
        status: 'active',
      });

      const execution: any = {
        collectedData: {},
        actionsExecuted: [],
      };

      const accountDoc = {
        _id: new mongoose.Types.ObjectId(instagramAccountId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      };

      await (automationService as any).executeNode({
        node: mockAutomation.nodes[0],
        automation: mockAutomation,
        account: accountDoc,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_vip' },
        execution,
      });

      expect(execution.actionsExecuted).toHaveLength(1);
      expect(execution.actionsExecuted[0].actionType).toBe('pause_all_automations');
      expect(execution.actionsExecuted[0].status).toBe('success');
      expect(execution.actionsExecuted[0].output.pausedCount).toBe(3);
    });
  });
});
