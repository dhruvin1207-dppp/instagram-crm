import { describe, it, expect, vi, afterEach } from 'vitest';
import mongoose from 'mongoose';
import { Automation } from '../src/models/Automation.js';
import { AutomationExecution } from '../src/models/AutomationExecution.js';
import { Contact } from '../src/models/Contact.js';
import { InstagramAccount } from '../src/models/InstagramAccount.js';
import { automationService } from '../src/modules/automation/automation.service.js';

describe('Start Automation Node - Execution, Loops & Safeguards', () => {
  const workspaceId = new mongoose.Types.ObjectId().toString();
  const accountId = new mongoose.Types.ObjectId().toString();
  const parentAutoId = new mongoose.Types.ObjectId().toString();
  const childAutoId = new mongoose.Types.ObjectId().toString();
  const grandchildAutoId = new mongoose.Types.ObjectId().toString();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Validation & Publishing Requirements', () => {
    it('should reject execution if child automation is in draft or unpublished', async () => {
      const parentAuto = {
        _id: new mongoose.Types.ObjectId(parentAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Parent Automation',
        status: 'active',
        triggerType: 'new_message',
        nodes: [
          {
            id: 'node_start_auto',
            type: 'startAutomationNode',
            data: {
              selectedAutomationId: childAutoId,
              executionMode: 'wait',
            },
          },
        ],
        edges: [],
      };

      const childDraftAuto = {
        _id: new mongoose.Types.ObjectId(childAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Draft Child Automation',
        status: 'draft', // Draft! Not published
        nodes: [],
        edges: [],
      };

      vi.spyOn(Automation, 'findOne').mockImplementation((query: any) => {
        if (query._id?.toString() === childAutoId) {
          return Promise.resolve(childDraftAuto as any);
        }
        return Promise.resolve(parentAuto as any);
      });

      const parentExecution = new AutomationExecution({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        automationId: new mongoose.Types.ObjectId(parentAutoId),
        executionStatus: 'running',
        actionsExecuted: [],
        executionChain: [parentAutoId],
      });

      const account = {
        _id: new mongoose.Types.ObjectId(accountId),
        encryptedAccessToken: 'mock_token',
      };

      const result = await (automationService as any).executeNode({
        node: parentAuto.nodes[0],
        automation: parentAuto as any,
        account,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_123' },
        execution: parentExecution,
      });

      expect(result.paused).toBe(false);
      expect(parentExecution.actionsExecuted.length).toBe(1);
      expect(parentExecution.actionsExecuted[0].actionType).toBe('start_automation');
      expect(parentExecution.actionsExecuted[0].status).toBe('failed');
      expect(parentExecution.actionsExecuted[0].error).toContain('must be published/active');
    });

    it('should record failure if child automation does not exist', async () => {
      const parentAuto = {
        _id: new mongoose.Types.ObjectId(parentAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Parent Automation',
        status: 'active',
        triggerType: 'new_message',
        nodes: [
          {
            id: 'node_start_auto',
            type: 'startAutomationNode',
            data: {
              selectedAutomationId: 'non_existent_id',
              executionMode: 'wait',
            },
          },
        ],
        edges: [],
      };

      vi.spyOn(Automation, 'findOne').mockResolvedValue(null);

      const parentExecution = new AutomationExecution({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        automationId: new mongoose.Types.ObjectId(parentAutoId),
        executionStatus: 'running',
        actionsExecuted: [],
        executionChain: [parentAutoId],
      });

      const account = {
        _id: new mongoose.Types.ObjectId(accountId),
        encryptedAccessToken: 'mock_token',
      };

      const result = await (automationService as any).executeNode({
        node: parentAuto.nodes[0],
        automation: parentAuto as any,
        account,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_123' },
        execution: parentExecution,
      });

      expect(result.paused).toBe(false);
      expect(parentExecution.actionsExecuted[0].status).toBe('failed');
      expect(parentExecution.actionsExecuted[0].error).toContain('not found');
    });
  });

  describe('2. Infinite Loop & Circular Dependency Prevention', () => {
    it('should detect direct cycle (A -> B -> A) and immediately halt execution', async () => {
      const parentAuto = {
        _id: new mongoose.Types.ObjectId(parentAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Automation A',
        status: 'active',
        nodes: [
          {
            id: 'node_start_auto',
            type: 'startAutomationNode',
            data: {
              selectedAutomationId: parentAutoId, // Attempts to call itself or an ancestor!
              executionMode: 'wait',
            },
          },
        ],
        edges: [],
      };

      vi.spyOn(Automation, 'findOne').mockResolvedValue(parentAuto as any);

      const parentExecution = new AutomationExecution({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        automationId: new mongoose.Types.ObjectId(parentAutoId),
        executionStatus: 'running',
        actionsExecuted: [],
        executionChain: [parentAutoId], // parentAutoId is already in the executionChain
      });

      const account = {
        _id: new mongoose.Types.ObjectId(accountId),
        encryptedAccessToken: 'mock_token',
      };

      const result = await (automationService as any).executeNode({
        node: parentAuto.nodes[0],
        automation: parentAuto as any,
        account,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_123' },
        execution: parentExecution,
      });

      expect(result.paused).toBe(false);
      expect(parentExecution.actionsExecuted[0].status).toBe('failed');
      expect(parentExecution.actionsExecuted[0].error).toContain('Circular automation dependency detected');
    });

    it('should enforce maximum nesting depth limit of 5 to protect system', async () => {
      const parentAuto = {
        _id: new mongoose.Types.ObjectId(parentAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Deep Nested Automation',
        status: 'active',
        nodes: [
          {
            id: 'node_start_auto',
            type: 'startAutomationNode',
            data: {
              selectedAutomationId: childAutoId,
              executionMode: 'wait',
            },
          },
        ],
        edges: [],
      };

      const childAuto = {
        _id: new mongoose.Types.ObjectId(childAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Deep Child',
        status: 'active',
      };

      vi.spyOn(Automation, 'findOne').mockResolvedValue(childAuto as any);

      // Already at chain length of 5
      const deepChain = ['id1', 'id2', 'id3', 'id4', 'id5'];
      const parentExecution = new AutomationExecution({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        automationId: new mongoose.Types.ObjectId(parentAutoId),
        executionStatus: 'running',
        actionsExecuted: [],
        executionChain: deepChain,
      });

      const account = {
        _id: new mongoose.Types.ObjectId(accountId),
        encryptedAccessToken: 'mock_token',
      };

      const result = await (automationService as any).executeNode({
        node: parentAuto.nodes[0],
        automation: parentAuto as any,
        account,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_123' },
        execution: parentExecution,
      });

      expect(result.paused).toBe(false);
      expect(parentExecution.actionsExecuted[0].status).toBe('failed');
      expect(parentExecution.actionsExecuted[0].error).toContain('Maximum nested automation depth limit reached');
    });
  });

  describe('3. Execution Modes (Wait vs Independent)', () => {
    it('should pause parent when executionMode is "wait" and initiate child execution', async () => {
      const parentAuto = {
        _id: new mongoose.Types.ObjectId(parentAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Order Confirmation Flow',
        status: 'active',
        nodes: [
          {
            id: 'node_start_auto_1',
            type: 'startAutomationNode',
            data: {
              selectedAutomationId: childAutoId,
              executionMode: 'wait',
            },
          },
        ],
        edges: [
          {
            id: 'e1',
            source: 'node_start_auto_1',
            target: 'node_thank_you',
            sourceHandle: 'output',
          },
        ],
      };

      const childAuto = {
        _id: new mongoose.Types.ObjectId(childAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Generate Invoice Flow',
        status: 'active',
        nodes: [],
        edges: [],
      };

      vi.spyOn(Automation, 'findOne').mockResolvedValue(childAuto as any);
      vi.spyOn(AutomationExecution.prototype, 'save').mockResolvedValue(true as any);
      const childSpy = vi.spyOn(automationService as any, 'executeChildAutomation').mockResolvedValue(undefined);

      const parentExecution = new AutomationExecution({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        automationId: new mongoose.Types.ObjectId(parentAutoId),
        executionStatus: 'running',
        actionsExecuted: [],
        executionChain: [parentAutoId],
      });

      const account = {
        _id: new mongoose.Types.ObjectId(accountId),
        encryptedAccessToken: 'mock_token',
      };

      const result = await (automationService as any).executeNode({
        node: parentAuto.nodes[0],
        automation: parentAuto as any,
        account,
        metaApiService: null,
        eventData: { contactIgsid: 'customer_igsid_99' },
        execution: parentExecution,
      });

      // Must pause parent
      expect(result.paused).toBe(true);
      expect(parentExecution.executionStatus).toBe('waiting_for_child');
      expect(parentExecution.childAutomationId?.toString()).toBe(childAutoId);
      expect(childSpy).toHaveBeenCalledTimes(1);
    });

    it('should not pause parent when executionMode is "independent"', async () => {
      const parentAuto = {
        _id: new mongoose.Types.ObjectId(parentAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Parent Flow',
        status: 'active',
        nodes: [
          {
            id: 'node_start_auto_2',
            type: 'startAutomationNode',
            data: {
              selectedAutomationId: childAutoId,
              executionMode: 'independent',
            },
          },
        ],
        edges: [],
      };

      const childAuto = {
        _id: new mongoose.Types.ObjectId(childAutoId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Background Sync Flow',
        status: 'active',
      };

      vi.spyOn(Automation, 'findOne').mockResolvedValue(childAuto as any);
      vi.spyOn(AutomationExecution.prototype, 'save').mockResolvedValue(true as any);
      const childSpy = vi.spyOn(automationService as any, 'executeChildAutomation').mockResolvedValue(undefined);

      const parentExecution = new AutomationExecution({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        automationId: new mongoose.Types.ObjectId(parentAutoId),
        executionStatus: 'running',
        actionsExecuted: [],
        executionChain: [parentAutoId],
      });

      const account = {
        _id: new mongoose.Types.ObjectId(accountId),
        encryptedAccessToken: 'mock_token',
      };

      const result = await (automationService as any).executeNode({
        node: parentAuto.nodes[0],
        automation: parentAuto as any,
        account,
        metaApiService: null,
        eventData: { contactIgsid: 'customer_igsid_99' },
        execution: parentExecution,
      });

      // Independent does NOT pause parent
      expect(result.paused).toBe(false);
      expect(parentExecution.actionsExecuted[0].output.mode).toBe('independent');
    });
  });

  describe('4. Dependency Analysis & Tree Check', () => {
    it('should analyze dependencies and detect circular references', async () => {
      const autoA = {
        _id: new mongoose.Types.ObjectId(parentAutoId),
        name: 'Flow A',
        status: 'active',
        nodes: [
          {
            type: 'startAutomationNode',
            data: { selectedAutomationId: childAutoId },
          },
        ],
      };

      const autoB = {
        _id: new mongoose.Types.ObjectId(childAutoId),
        name: 'Flow B',
        status: 'active',
        nodes: [
          {
            type: 'startAutomationNode',
            data: { selectedAutomationId: parentAutoId }, // Cycle back to A!
          },
        ],
      };

      vi.spyOn(Automation, 'findOne').mockImplementation((query: any) => {
        if (query._id?.toString() === childAutoId) {
          return Promise.resolve(autoB as any);
        }
        return Promise.resolve(autoA as any);
      });

      const result = await automationService.getAutomationDependencies(workspaceId, parentAutoId);

      expect(result.hasCircularDependency).toBe(true);
      expect(result.cyclePath.length).toBeGreaterThan(1);
    });
  });
});

