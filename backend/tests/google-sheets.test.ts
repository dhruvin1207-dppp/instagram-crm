import { describe, it, expect, beforeEach, vi, afterAll } from 'vitest';
import mongoose from 'mongoose';
import {
  googleSheetsService,
  columnToLetter,
} from '../src/services/google-sheets.service.js';
import { GoogleAccount } from '../src/models/GoogleAccount.js';
import { Contact } from '../src/models/Contact.js';
import { automationService } from '../src/modules/automation/automation.service.js';
import { delaySchedulerService } from '../src/services/delay-scheduler.service.js';

describe('Google Sheets Integration & Automation Action Nodes', () => {
  const workspaceId = new mongoose.Types.ObjectId().toString();
  const userId = new mongoose.Types.ObjectId().toString();
  const instagramAccountId = new mongoose.Types.ObjectId().toString();
  const automationId = new mongoose.Types.ObjectId().toString();
  const contactId = new mongoose.Types.ObjectId().toString();

  const mockContact = {
    _id: new mongoose.Types.ObjectId(contactId),
    workspaceId: new mongoose.Types.ObjectId(workspaceId),
    instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId),
    username: 'growth_lead',
    fullName: 'Jane Doe',
    firstName: 'Jane',
    lastName: 'Doe',
    email: 'jane@example.com',
    phone: '+15551234567',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(() => {
    delaySchedulerService.stop();
  });

  describe('1. Column Index to Letter Conversion', () => {
    it('should accurately convert 0-indexed column integers to spreadsheet column letters', () => {
      expect(columnToLetter(0)).toBe('A');
      expect(columnToLetter(1)).toBe('B');
      expect(columnToLetter(25)).toBe('Z');
      expect(columnToLetter(26)).toBe('AA');
      expect(columnToLetter(27)).toBe('AB');
      expect(columnToLetter(51)).toBe('AZ');
      expect(columnToLetter(52)).toBe('BA');
    });
  });

  describe('2. OAuth 2.0 Connection Management', () => {
    it('should generate valid OAuth URL with encoded state containing userId and workspaceId', async () => {
      vi.spyOn(googleSheetsService as any, 'getEffectiveCredentials').mockResolvedValue({
        clientId: 'mock_test_client_id.apps.googleusercontent.com',
        clientSecret: 'mock_test_secret',
      });
      const res = await googleSheetsService.getAuthUrl(userId, workspaceId);
      expect(res.isConfigured).toBe(true);
      expect(res.authUrl).toContain('state=');
      // Extract state
      const stateMatch = res.authUrl.match(/state=([^&]+)/);
      expect(stateMatch).not.toBeNull();
      const decodedState = JSON.parse(Buffer.from(stateMatch![1], 'base64url').toString('utf8'));
      expect(decodedState.userId).toBe(userId);
      expect(decodedState.workspaceId).toBe(workspaceId);
    });

    it('should connect account, store encrypted tokens, and return connection details', async () => {
      const statePayload = Buffer.from(JSON.stringify({ userId, workspaceId })).toString('base64url');

      const mockDoc = {
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
        email: 'growth.studio@gmail.com',
        name: 'Growth Creators Studio',
        picture: 'https://lh3.googleusercontent.com/a/default-user',
        status: 'connected',
        updatedAt: new Date(),
      };

      vi.spyOn(GoogleAccount, 'findOneAndUpdate').mockResolvedValue(mockDoc as any);
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(mockDoc as any);

      const account = await googleSheetsService.handleOAuthCallback('mock_code', statePayload, true);
      expect(account.email).toBe('growth.studio@gmail.com');

      const conn = await googleSheetsService.getConnection(userId, workspaceId);
      expect(conn.connected).toBe(true);
      expect(conn.email).toBe('growth.studio@gmail.com');
      expect(conn.name).toBe('Growth Creators Studio');
    });

    it('should connect custom Google account directly by email', async () => {
      const mockCustomDoc = {
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
        email: 'marketing@mybusiness.com',
        name: 'Marketing Team',
        status: 'connected',
        updatedAt: new Date(),
      };
      vi.spyOn(GoogleAccount, 'findOneAndUpdate').mockResolvedValue(mockCustomDoc as any);

      const acc = await googleSheetsService.connectCustomAccount({
        userId,
        workspaceId,
        email: 'marketing@mybusiness.com',
        name: 'Marketing Team',
      });
      expect(acc.email).toBe('marketing@mybusiness.com');
      expect(acc.name).toBe('Marketing Team');
    });

    it('should disconnect account and set status to revoked', async () => {
      vi.spyOn(GoogleAccount, 'updateOne').mockResolvedValue({ modifiedCount: 1 } as any);
      const res = await googleSheetsService.disconnect(userId, workspaceId);
      expect(res).toBe(true);
    });
  });

  describe('3. Listing Spreadsheets, Worksheets & Column Headers', () => {
    it('should list user spreadsheets', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);
      const list = await googleSheetsService.listSpreadsheets(userId, workspaceId);
      expect(Array.isArray(list)).toBe(true);
      expect(list.length).toBeGreaterThan(0);
      expect(list[0]).toHaveProperty('id');
      expect(list[0]).toHaveProperty('name');
    });

    it('should list worksheets for a given spreadsheetId', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);
      const worksheets = await googleSheetsService.listWorksheets(userId, workspaceId, 'mock_sheet_1');
      expect(Array.isArray(worksheets)).toBe(true);
      expect(worksheets.length).toBeGreaterThan(0);
      expect(worksheets[0].title).toBe('Summary');
    });

    it('should fetch column header titles from row 1 of worksheet', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);
      const headers = await googleSheetsService.getWorksheetHeaders(
        userId,
        workspaceId,
        'mock_sheet_1',
        'Summary'
      );
      expect(Array.isArray(headers)).toBe(true);
      expect(headers).toContain('Settings');
      expect(headers).toContain('Value');
      expect(headers).toContain('Full Name');
      expect(headers).toContain('Email');
    });
  });

  describe('4. Google Sheets Actions Operations', () => {
    it('Action 1 (Insert Row): should append a new row matching headers', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);

      const insertRes = await googleSheetsService.insertRow({
        userId,
        workspaceId,
        spreadsheetId: 'mock_sheet_1',
        sheetName: 'Summary',
        rowData: {
          Settings: 'Enterprise Plan',
          Value: '999',
          'Full Name': 'Super User',
          Email: 'superuser@enterprise.com',
          Phone: '+1000999888',
        },
      });

      expect(insertRes.success).toBe(true);
      expect(insertRes.updatedRows).toBe(1);
      expect(insertRes.updatedRange).toContain('Summary!');
    });

    it('Action 2 (Get Row by Value): should lookup row by search column and value', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);

      const searchRes = await googleSheetsService.getRowByValue({
        userId,
        workspaceId,
        spreadsheetId: 'mock_sheet_1',
        sheetName: 'Summary',
        searchColumn: 'Email',
        searchValue: 'jane@example.com',
        matchType: 'exact',
      });

      expect(searchRes.success).toBe(true);
      expect(searchRes.found).toBe(true);
      expect(searchRes.rowData).toBeDefined();
      expect(searchRes.rowData!['Full Name']).toBe('Jane Doe');
      expect(searchRes.rowData!['Value']).toBe('199');
    });

    it('Action 2 (Get Row by Value): should return found=false when value is not in sheet', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);

      const notFoundRes = await googleSheetsService.getRowByValue({
        userId,
        workspaceId,
        spreadsheetId: 'mock_sheet_1',
        sheetName: 'Summary',
        searchColumn: 'Email',
        searchValue: 'nonexistent@nowhere.com',
      });

      expect(notFoundRes.success).toBe(true);
      expect(notFoundRes.found).toBe(false);
    });

    it('Action 3 (Update Row): should find row and update mapped columns while preserving existing ones', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);

      const updateRes = await googleSheetsService.updateRow({
        userId,
        workspaceId,
        spreadsheetId: 'mock_sheet_1',
        sheetName: 'Summary',
        searchColumn: 'Email',
        searchValue: 'alex@example.com',
        columnUpdates: {
          Value: '599',
          'Settings': 'Pro Plan Updated',
        },
      });

      expect(updateRes.success).toBe(true);
      expect(updateRes.updated).toBe(true);
      expect(updateRes.rowIndex).toBe(3); // alex was in row 3
    });
  });

  describe('5. Automation Workflow Execution Engine Integration', () => {
    it('should execute google_sheets_insert_row in actionNode and interpolate CRM variables', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);
      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);

      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'GSheets Insert Flow',
        nodes: [
          {
            id: 'node_gsheets_insert',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_insert',
                  type: 'google_sheets_insert_row',
                  config: {
                    spreadsheetId: 'mock_sheet_1',
                    sheetName: 'Summary',
                    mappings: [
                      { sheetColumn: 'Full Name', value: '{{contact.full_name}}' },
                      { sheetColumn: 'Email', value: '{{contact.email}}' },
                      { sheetColumn: 'Settings', value: 'Auto Registered' },
                      { sheetColumn: 'Value', value: '100' },
                    ],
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
        account: {
          _id: new mongoose.Types.ObjectId(instagramAccountId),
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
        },
        metaApiService: null,
        eventData: {
          contactIgsid: 'igsid_jane',
          userName: 'Jane Doe',
          text: 'Hello',
        },
        execution,
      });

      const actionExec = execution.actionsExecuted.find(
        (a: any) => a.actionType === 'google_sheets_insert_row'
      );
      expect(actionExec).toBeDefined();
      expect(actionExec?.status).toBe('success');
    });

    it('should execute google_sheets_get_row and expose sheet row data as variables downstream', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);
      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);

      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'GSheets Get Flow',
        nodes: [
          {
            id: 'node_gsheets_get',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_get',
                  type: 'google_sheets_get_row',
                  config: {
                    spreadsheetId: 'mock_sheet_1',
                    sheetName: 'Summary',
                    searchColumn: 'Email',
                    searchValue: '{{contact.email}}',
                    matchType: 'exact',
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
        account: {
          _id: new mongoose.Types.ObjectId(instagramAccountId),
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
        },
        metaApiService: null,
        eventData: {
          contactIgsid: 'igsid_jane',
          userName: 'Jane Doe',
          text: 'Check plan',
        },
        execution,
      });

      const actionExec = execution.actionsExecuted.find(
        (a: any) => a.actionType === 'google_sheets_get_row'
      );
      expect(actionExec).toBeDefined();
      expect(actionExec?.status).toBe('success');

      // Check exposed row variables
      expect(execution.collectedData).toBeDefined();
      expect(execution.collectedData['google_sheets.row.Full Name']).toBe('Jane Doe');
      expect(execution.collectedData['google_sheets.row.Value']).toBe('199');
    });

    it('should execute google_sheets_update_row and update mapped values', async () => {
      vi.spyOn(GoogleAccount, 'findOne').mockResolvedValue(null);
      vi.spyOn(Contact, 'findOne').mockResolvedValue(mockContact as any);
      vi.spyOn(Contact, 'findById').mockResolvedValue(mockContact as any);

      const mockAutomation = {
        _id: new mongoose.Types.ObjectId(automationId),
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'GSheets Update Flow',
        nodes: [
          {
            id: 'node_gsheets_update',
            type: 'actionNode',
            data: {
              actions: [
                {
                  id: 'act_update',
                  type: 'google_sheets_update_row',
                  config: {
                    spreadsheetId: 'mock_sheet_1',
                    sheetName: 'Summary',
                    searchColumn: 'Email',
                    searchValue: 'jane@example.com',
                    columnMappings: {
                      Value: '299',
                      Settings: 'Plan Upgraded',
                    },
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
        account: {
          _id: new mongoose.Types.ObjectId(instagramAccountId),
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
        },
        metaApiService: null,
        eventData: {
          contactIgsid: 'igsid_jane',
          userName: 'Jane Doe',
          text: 'Upgrade plan',
        },
        execution,
      });

      const actionExec = execution.actionsExecuted.find(
        (a: any) => a.actionType === 'google_sheets_update_row'
      );
      expect(actionExec).toBeDefined();
      expect(actionExec?.status).toBe('success');
    });
  });

});
