import { describe, it, expect, beforeEach, vi, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { Conversation } from '../src/models/Conversation.js';
import { Contact } from '../src/models/Contact.js';
import { WorkspaceMember } from '../src/models/WorkspaceMember.js';
import { Notification } from '../src/models/Notification.js';
import { socketService } from '../src/config/socket.js';
import { automationService } from '../src/modules/automation/automation.service.js';
import { delaySchedulerService } from '../src/services/delay-scheduler.service.js';

describe('Inbox Actions: Mark Open, Mark Closed, Assign Conversation & Notify Assignees', () => {
  const workspaceId = new mongoose.Types.ObjectId().toString();
  const instagramAccountId = new mongoose.Types.ObjectId().toString();
  const automationId = new mongoose.Types.ObjectId().toString();
  const contactId = new mongoose.Types.ObjectId().toString();

  const mockContact = {
    _id: new mongoose.Types.ObjectId(contactId),
    workspaceId: new mongoose.Types.ObjectId(workspaceId),
    instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
    username: 'johndoe_ig',
    fullName: 'John Doe',
  };

  const accountDoc = {
    _id: new mongoose.Types.ObjectId(instagramAccountId),
    workspaceId: new mongoose.Types.ObjectId(workspaceId),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(socketService, 'emitToWorkspace').mockReturnValue();
    vi.spyOn(socketService, 'emitToUser').mockReturnValue();
  });

  afterAll(() => {
    delaySchedulerService.stop();
  });

  describe('1. Mark Conversation as Open', () => {
    it('should update an existing closed conversation to open status and emit socket event', async () => {
      const convDoc = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        contactId: new mongoose.Types.ObjectId(contactId),
        status: 'resolved',
        updatedAt: new Date(),
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);
      vi.spyOn(Conversation, 'findOne').mockResolvedValue(convDoc as any);

      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Inbox Open Flow',
        nodes: [
          {
            id: 'node_inbox_open',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_open_1',
                  type: 'mark_conversation_open',
                  config: {},
                },
              ],
            },
          },
        ],
        edges: [],
      };

      const execution: any = {
        collectedData: {},
        actionsExecuted: [],
      };

      await (automationService as any).executeNode({
        node: mockAutomation.nodes[0],
        automation: mockAutomation,
        account: accountDoc,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_open_1', userName: 'John Doe' },
        execution,
      });

      expect(convDoc.status).toBe('open');
      expect(convDoc.save).toHaveBeenCalled();
      expect(socketService.emitToWorkspace).toHaveBeenCalledWith(
        workspaceId,
        'conversation:updated',
        convDoc
      );
      expect(execution.actionsExecuted).toHaveLength(1);
      expect(execution.actionsExecuted[0].actionType).toBe('mark_conversation_open');
      expect(execution.actionsExecuted[0].status).toBe('success');
      expect(execution.actionsExecuted[0].output.status).toBe('open');
    });

    it('should create conversation with open status if none exists for contact', async () => {
      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);
      vi.spyOn(Conversation, 'findOne').mockResolvedValue(null);

      const createdConv = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        status: 'open',
        updatedAt: new Date(),
        save: vi.fn().mockResolvedValue(true),
      };
      vi.spyOn(Conversation, 'create').mockResolvedValue(createdConv as any);

      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Auto Create Flow',
        nodes: [
          {
            id: 'node_inbox_open_new',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_open_2',
                  type: 'mark_conversation_open',
                  config: {},
                },
              ],
            },
          },
        ],
        edges: [],
      };

      const execution: any = {
        collectedData: {},
        actionsExecuted: [],
      };

      await (automationService as any).executeNode({
        node: mockAutomation.nodes[0],
        automation: mockAutomation,
        account: accountDoc,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_new_user' },
        execution,
      });

      expect(Conversation.create).toHaveBeenCalled();
      expect(execution.actionsExecuted[0].status).toBe('success');
    });
  });

  describe('2. Mark Conversation as Closed', () => {
    it('should update open conversation to resolved/closed status without deleting messages', async () => {
      const convDoc = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        contactId: new mongoose.Types.ObjectId(contactId),
        status: 'open',
        updatedAt: new Date(),
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);
      vi.spyOn(Conversation, 'findOne').mockResolvedValue(convDoc as any);

      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Inbox Close Flow',
        nodes: [
          {
            id: 'node_inbox_close',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_close_1',
                  type: 'mark_conversation_closed',
                  config: {},
                },
              ],
            },
          },
        ],
        edges: [],
      };

      const execution: any = {
        collectedData: {},
        actionsExecuted: [],
      };

      await (automationService as any).executeNode({
        node: mockAutomation.nodes[0],
        automation: mockAutomation,
        account: accountDoc,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_close_1' },
        execution,
      });

      expect(convDoc.status).toBe('resolved');
      expect(convDoc.save).toHaveBeenCalled();
      expect(socketService.emitToWorkspace).toHaveBeenCalledWith(
        workspaceId,
        'conversation:updated',
        convDoc
      );
      expect(execution.actionsExecuted[0].actionType).toBe('mark_conversation_closed');
      expect(execution.actionsExecuted[0].status).toBe('success');
    });
  });

  describe('3. Assign Conversation', () => {
    it('should assign conversation to valid active workspace member and emit socket', async () => {
      const agentUserId = new mongoose.Types.ObjectId();
      const convDoc = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        assignedTo: undefined as any,
        updatedAt: new Date(),
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);
      vi.spyOn(Conversation, 'findOne').mockResolvedValue(convDoc as any);

      // Verify active membership
      vi.spyOn(WorkspaceMember, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: agentUserId,
        status: 'active',
      } as any);

      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Assign Agent Flow',
        nodes: [
          {
            id: 'node_assign_agent',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_assign_1',
                  type: 'assign_conversation',
                  config: {
                    assignedTo: agentUserId.toString(),
                    assigneeName: 'Aakash Jain',
                  },
                },
              ],
            },
          },
        ],
        edges: [],
      };

      const execution: any = {
        collectedData: {},
        actionsExecuted: [],
      };

      await (automationService as any).executeNode({
        node: mockAutomation.nodes[0],
        automation: mockAutomation,
        account: accountDoc,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_assign_1' },
        execution,
      });

      expect(convDoc.assignedTo.toString()).toBe(agentUserId.toString());
      expect(convDoc.save).toHaveBeenCalled();
      expect(socketService.emitToWorkspace).toHaveBeenCalledWith(
        workspaceId,
        'conversation:updated',
        convDoc
      );
      expect(execution.actionsExecuted[0].actionType).toBe('assign_conversation');
      expect(execution.actionsExecuted[0].status).toBe('success');
      expect(execution.actionsExecuted[0].output.assigneeName).toBe('Aakash Jain');
    });
  });

  describe('4. Notify Assignees', () => {
    it('should notify selected team members with interpolated text and inbox link', async () => {
      const recipient1 = new mongoose.Types.ObjectId();
      const recipient2 = new mongoose.Types.ObjectId();

      const convDoc = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);
      vi.spyOn(Conversation, 'findOne').mockResolvedValue(convDoc as any);

      vi.spyOn(WorkspaceMember, 'find').mockReturnValue({
        select: vi.fn().mockResolvedValue([
          { userId: recipient1 },
          { userId: recipient2 },
        ]),
      } as any);

      const notifCreateSpy = vi.spyOn(Notification, 'create').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
      } as any);

      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Notify Flow',
        nodes: [
          {
            id: 'node_notify_assignees',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_notify_1',
                  type: 'notify_assignees',
                  config: {
                    notificationText: 'Full Name just triggered the VIP notification!',
                    viewInInbox: true,
                    wholeTeam: false,
                    recipients: [recipient1.toString(), recipient2.toString()],
                  },
                },
              ],
            },
          },
        ],
        edges: [],
      };

      const execution: any = {
        collectedData: {},
        actionsExecuted: [],
      };

      await (automationService as any).executeNode({
        node: mockAutomation.nodes[0],
        automation: mockAutomation,
        account: accountDoc,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_notif_1', userName: 'John Doe' },
        execution,
      });

      expect(notifCreateSpy).toHaveBeenCalledTimes(2);
      expect(notifCreateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          title: 'New Instagram Activity',
          message: 'John Doe just triggered the VIP notification!',
          link: `/inbox?conversationId=${convDoc._id}`,
        })
      );
      expect(socketService.emitToUser).toHaveBeenCalledTimes(2);
      expect(socketService.emitToWorkspace).toHaveBeenCalled();
      expect(execution.actionsExecuted[0].actionType).toBe('notify_assignees');
      expect(execution.actionsExecuted[0].status).toBe('success');
      expect(execution.actionsExecuted[0].output.recipientCount).toBe(2);
    });

    it('should notify whole team when wholeTeam is enabled', async () => {
      const u1 = new mongoose.Types.ObjectId();
      const u2 = new mongoose.Types.ObjectId();
      const u3 = new mongoose.Types.ObjectId();

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);
      vi.spyOn(Conversation, 'findOne').mockResolvedValue(null);

      vi.spyOn(WorkspaceMember, 'find').mockReturnValue({
        select: vi.fn().mockResolvedValue([
          { userId: u1 },
          { userId: u2 },
          { userId: u3 },
        ]),
      } as any);

      const notifCreateSpy = vi.spyOn(Notification, 'create').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
      } as any);

      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Whole Team Flow',
        nodes: [
          {
            id: 'node_notify_team',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_notify_team_1',
                  type: 'notify_assignees',
                  config: {
                    notificationText: 'New lead arrived for the whole team!',
                    viewInInbox: false,
                    wholeTeam: true,
                    recipients: [],
                  },
                },
              ],
            },
          },
        ],
        edges: [],
      };

      const execution: any = {
        collectedData: {},
        actionsExecuted: [],
      };

      await (automationService as any).executeNode({
        node: mockAutomation.nodes[0],
        automation: mockAutomation,
        account: accountDoc,
        metaApiService: null,
        eventData: { contactIgsid: 'igsid_lead' },
        execution,
      });

      expect(notifCreateSpy).toHaveBeenCalledTimes(3);
      expect(execution.actionsExecuted[0].output.recipientCount).toBe(3);
      expect(execution.actionsExecuted[0].output.link).toBeUndefined();
    });
  });
});

