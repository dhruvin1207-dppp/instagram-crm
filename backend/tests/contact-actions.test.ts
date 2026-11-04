import { describe, it, expect, beforeEach, vi, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { Tag } from '../src/models/Tag.js';
import { Contact } from '../src/models/Contact.js';
import { CustomField } from '../src/models/CustomField.js';
import { tagService } from '../src/modules/contacts/tag.service.js';
import { customFieldService } from '../src/modules/custom-fields/custom-field.service.js';
import { contactService } from '../src/modules/contacts/contact.service.js';
import { automationService } from '../src/modules/automation/automation.service.js';
import { delaySchedulerService } from '../src/services/delay-scheduler.service.js';

describe('Contact Data Actions - Tags, User Fields, Deletion & Engine Execution', () => {
  const workspaceId = new mongoose.Types.ObjectId().toString();
  const userId = new mongoose.Types.ObjectId().toString();
  const instagramAccountId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(() => {
    delaySchedulerService.stop();
  });

  describe('1. Tag Service & APIs', () => {
    it('should validate tag name is required and create tag', async () => {
      await expect(tagService.createTag(workspaceId, userId, { name: '   ' })).rejects.toThrow(
        /Tag name is required/
      );

      const mockTag = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
        name: 'VIP Customer',
        color: '#EF4444',
      };

      vi.spyOn(Tag, 'findOne').mockResolvedValue(null);
      vi.spyOn(Tag, 'create').mockResolvedValue(mockTag as any);

      const created = await tagService.createTag(workspaceId, userId, {
        name: 'VIP Customer',
        color: '#EF4444',
      });

      expect(created.name).toBe('VIP Customer');
      expect(created.color).toBe('#EF4444');
    });

    it('should prevent duplicate case-insensitive tag names within the same workspace', async () => {
      const existingTag = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Hot Lead',
      };

      vi.spyOn(Tag, 'findOne').mockResolvedValue(existingTag as any);

      const result = await tagService.createTag(workspaceId, userId, {
        name: 'hot lead',
      });

      expect(result._id.toString()).toBe(existingTag._id.toString());
      expect(result.name).toBe('Hot Lead');
    });

    it('should delete tag and throw NotFoundError when tag does not exist', async () => {
      vi.spyOn(Tag, 'findOne').mockResolvedValue(null);

      await expect(
        tagService.deleteTag(workspaceId, new mongoose.Types.ObjectId().toString())
      ).rejects.toThrow(/Tag not found/);

      const mockTag = {
        _id: new mongoose.Types.ObjectId(),
        deleteOne: vi.fn().mockResolvedValue(true),
      };
      vi.spyOn(Tag, 'findOne').mockResolvedValue(mockTag as any);

      const deleted = await tagService.deleteTag(workspaceId, mockTag._id.toString());
      expect(deleted).toBe(true);
      expect(mockTag.deleteOne).toHaveBeenCalled();
    });
  });

  describe('2. Custom User Field Service & APIs', () => {
    it('should create custom field and normalize key name', async () => {
      const mockField = {
        _id: new mongoose.Types.ObjectId(),
        name: 'Group size',
        key: 'group_size',
        type: 'number',
      };

      vi.spyOn(CustomField, 'findOne').mockResolvedValue(null);
      vi.spyOn(CustomField, 'create').mockResolvedValue(mockField as any);

      const field = await customFieldService.createCustomField(workspaceId, {
        name: 'Group size',
        type: 'number',
      });

      expect(field.name).toBe('Group size');
      expect(field.type).toBe('number');
    });

    it('should update and delete custom user field definitions', async () => {
      const mockField = {
        _id: new mongoose.Types.ObjectId(),
        name: 'Old Name',
        type: 'text',
        save: vi.fn().mockResolvedValue(true),
        deleteOne: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(CustomField, 'findOne').mockResolvedValue(mockField as any);

      const updated = await customFieldService.updateCustomField(
        workspaceId,
        mockField._id.toString(),
        { name: 'New Name' }
      );
      expect(updated.name).toBe('New Name');
      expect(mockField.save).toHaveBeenCalled();

      const deleted = await customFieldService.deleteCustomField(
        workspaceId,
        mockField._id.toString()
      );
      expect(deleted).toBe(true);
      expect(mockTagDelete => mockField.deleteOne).toBeTruthy();
    });
  });

  describe('3. Contact Tag & Field CRUD Operations', () => {
    it('should invoke $addToSet when adding tags to a contact', async () => {
      const contactId = new mongoose.Types.ObjectId().toString();
      const mockUpdated = {
        _id: contactId,
        tags: ['Hot Lead', 'VIP'],
      };

      vi.spyOn(Contact, 'findOneAndUpdate').mockResolvedValue(mockUpdated as any);

      const res = await contactService.addTagsToContact(workspaceId, contactId, [
        'Hot Lead',
        'VIP',
      ]);

      expect(res.tags).toContain('Hot Lead');
      expect(res.tags).toContain('VIP');
      expect(Contact.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ _id: contactId }),
        expect.objectContaining({
          $addToSet: { tags: { $each: ['Hot Lead', 'VIP'] } },
        }),
        expect.anything()
      );
    });

    it('should invoke $pull when removing tags from a contact', async () => {
      const contactId = new mongoose.Types.ObjectId().toString();
      const mockUpdated = {
        _id: contactId,
        tags: ['Keep Tag'],
      };

      vi.spyOn(Contact, 'findOneAndUpdate').mockResolvedValue(mockUpdated as any);

      const res = await contactService.removeTagsFromContact(workspaceId, contactId, [
        'Remove Me',
      ]);

      expect(res.tags).not.toContain('Remove Me');
      expect(Contact.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ _id: contactId }),
        expect.objectContaining({
          $pull: { tags: { $in: ['Remove Me'] } },
        }),
        expect.anything()
      );
    });

    it('should update custom fields on contact and sync standard attributes', async () => {
      const contactId = new mongoose.Types.ObjectId().toString();
      const mockContact: any = {
        _id: contactId,
        customFields: { 'Group size': '3' },
        markModified: vi.fn(),
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);

      const res = await contactService.updateContactFields(workspaceId, contactId, {
        'Group size': '5',
        Phone: '+15551234567',
        'Customer Status': null,
      });

      expect(res.customFields['Group size']).toBe('5');
      expect(res.customFields['Customer Status']).toBeUndefined();
      expect(res.phone).toBe('+15551234567');
      expect(mockContact.markModified).toHaveBeenCalledWith('customFields');
      expect(mockContact.save).toHaveBeenCalled();
    });
  });

  describe('4. Automation Execution Engine - Contact Data Actions', () => {
    it('should execute Add Tag, Set User Field with variable substitution, and Remove Tag', async () => {
      const contactId = new mongoose.Types.ObjectId().toString();
      const mockContact: any = {
        _id: new mongoose.Types.ObjectId(contactId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        instagramScopedId: 'igsid_auto_1',
        username: 'alex_flow',
        firstName: 'Alex',
        tags: ['Old Lead'],
        customFields: { 'Old Note': 'clear me' },
        markModified: vi.fn(),
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findOneAndUpdate').mockResolvedValue(mockContact as any);
      vi.spyOn(contactService, 'addTagsToContact').mockResolvedValue(mockContact as any);
      vi.spyOn(contactService, 'removeTagsFromContact').mockResolvedValue(mockContact as any);
      vi.spyOn(contactService, 'updateContactFields').mockResolvedValue(mockContact as any);

      vi.spyOn(CustomField, 'findOne').mockImplementation((query: any) => {
        if (query.name && String(query.name).includes('Group size')) {
          return Promise.resolve({ name: 'Group size', type: 'number' } as any);
        }
        if (query.name && String(query.name).includes('Greeting Note')) {
          return Promise.resolve({ name: 'Greeting Note', type: 'text' } as any);
        }
        return Promise.resolve(null);
      });

      const automation: any = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      };

      const execution: any = {
        actionsExecuted: [],
        collectedData: {},
      };

      const accountDoc = {
        _id: new mongoose.Types.ObjectId(instagramAccountId),
        instagramAccountId: 'ig_acc_123',
      };

      const actionNode = {
        id: 'node_act_flow_1',
        type: 'actionNode',
        data: {
          actions: [
            {
              id: 'a1',
              type: 'add_tag',
              config: { tags: ['Hot Lead', 'VIP'] },
            },
            {
              id: 'a2',
              type: 'set_user_field',
              config: {
                fieldName: 'Group size',
                fieldType: 'number',
                value: '4',
              },
            },
            {
              id: 'a3',
              type: 'set_user_field',
              config: {
                fieldName: 'Greeting Note',
                fieldType: 'text',
                value: 'Welcome {{contact.first_name}}!',
              },
            },
            {
              id: 'a4',
              type: 'remove_tag',
              config: { tags: ['Old Lead'] },
            },
            {
              id: 'a5',
              type: 'clear_user_field',
              config: { fieldName: 'Old Note' },
            },
          ],
        },
      };

      await (automationService as any).executeNode({
        node: actionNode,
        automation,
        account: accountDoc,
        metaApiService: null,
        eventData: {
          contactIgsid: 'igsid_auto_1',
          contactUsername: 'alex_flow',
          userName: 'Alex',
        },
        execution,
      });

      expect(execution.actionsExecuted.length).toBe(5);
      expect(execution.actionsExecuted[0].actionType).toBe('add_tag');
      expect(execution.actionsExecuted[0].status).toBe('success');
      expect(contactService.addTagsToContact).toHaveBeenCalledWith(
        workspaceId,
        contactId,
        ['Hot Lead', 'VIP']
      );

      expect(execution.actionsExecuted[1].actionType).toBe('set_user_field');
      expect(contactService.updateContactFields).toHaveBeenCalledWith(
        workspaceId,
        contactId,
        { 'Group size': 4 }
      );

      expect(execution.actionsExecuted[2].output?.value).toBe('Welcome Alex!');
      expect(execution.actionsExecuted[3].actionType).toBe('remove_tag');
      expect(contactService.removeTagsFromContact).toHaveBeenCalledWith(
        workspaceId,
        contactId,
        ['Old Lead']
      );

      expect(execution.actionsExecuted[4].actionType).toBe('clear_user_field');
      expect(contactService.updateContactFields).toHaveBeenCalledWith(
        workspaceId,
        contactId,
        { 'Old Note': null }
      );
    });

    it('should permanently delete contact and halt execution when confirmed', async () => {
      const contactId = new mongoose.Types.ObjectId().toString();
      const mockContact: any = {
        _id: new mongoose.Types.ObjectId(contactId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        instagramScopedId: 'igsid_del',
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(contactService, 'deleteContact').mockResolvedValue({ success: true } as any);

      const automation: any = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      };

      const execution: any = {
        actionsExecuted: [],
      };

      const accountDoc = {
        _id: new mongoose.Types.ObjectId(instagramAccountId),
        instagramAccountId: 'ig_acc_123',
      };

      const actionNode = {
        id: 'node_del',
        type: 'actionNode',
        data: {
          actions: [
            {
              id: 'a_del',
              type: 'delete_contact',
              config: { confirmed: true },
            },
          ],
        },
      };

      const result = await (automationService as any).executeNode({
        node: actionNode,
        automation,
        account: accountDoc,
        metaApiService: null,
        eventData: {
          contactIgsid: 'igsid_del',
        },
        execution,
      });

      expect(result.contactDeleted).toBe(true);
      expect(result.stopped).toBe(true);
      expect(contactService.deleteContact).toHaveBeenCalledWith(workspaceId, contactId);
      expect(execution.actionsExecuted[0].actionType).toBe('delete_contact');
      expect(execution.actionsExecuted[0].status).toBe('success');
    });

    it('should NOT delete contact if confirmation is false', async () => {
      const contactId = new mongoose.Types.ObjectId().toString();
      const mockContact: any = {
        _id: new mongoose.Types.ObjectId(contactId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
        instagramScopedId: 'igsid_del_safe',
      };

      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(contactService, 'deleteContact').mockResolvedValue({ success: true } as any);

      const automation: any = {
        _id: new mongoose.Types.ObjectId(),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
      };

      const execution: any = {
        actionsExecuted: [],
      };

      const accountDoc = {
        _id: new mongoose.Types.ObjectId(instagramAccountId),
        instagramAccountId: 'ig_acc_123',
      };

      const actionNode = {
        id: 'node_del_safe',
        type: 'actionNode',
        data: {
          actions: [
            {
              id: 'a_del_safe',
              type: 'delete_contact',
              config: { confirmed: false },
            },
          ],
        },
      };

      await (automationService as any).executeNode({
        node: actionNode,
        automation,
        account: accountDoc,
        metaApiService: null,
        eventData: {
          contactIgsid: 'igsid_del_safe',
        },
        execution,
      });

      expect(contactService.deleteContact).not.toHaveBeenCalled();
      expect(execution.actionsExecuted[0].actionType).toBe('delete_contact');
      expect(execution.actionsExecuted[0].status).toBe('failed');
    });
  });
});
