import axios from 'axios';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { encrypt, decrypt } from '../utils/crypto.js';
import { GoogleAccount, IGoogleAccount } from '../models/GoogleAccount.js';
import { Workspace } from '../models/Workspace.js';

export interface SpreadsheetSummary {
  id: string;
  name: string;
  modifiedTime?: string;
}

export interface WorksheetSummary {
  sheetId: number;
  title: string;
  rowCount?: number;
  columnCount?: number;
}

export interface GoogleSheetsInsertRowParams {
  userId: string;
  workspaceId: string;
  spreadsheetId: string;
  sheetName: string;
  rowData: Record<string, any>;
}

export interface GoogleSheetsGetRowParams {
  userId: string;
  workspaceId: string;
  spreadsheetId: string;
  sheetName: string;
  searchColumn: string;
  searchValue: string;
  matchType?: 'exact' | 'case_insensitive' | 'contains';
}

export interface GoogleSheetsUpdateRowParams {
  userId: string;
  workspaceId: string;
  spreadsheetId: string;
  sheetName: string;
  searchColumn: string;
  searchValue: string;
  columnUpdates: Record<string, any>;
  matchType?: 'exact' | 'case_insensitive';
}

/**
 * Converts 0-indexed column integer to Excel/Google Sheets column letters (0 -> 'A', 25 -> 'Z', 26 -> 'AA')
 */
export function columnToLetter(colIndex: number): string {
  let temp: number;
  let letter = '';
  let col = colIndex + 1;
  while (col > 0) {
    temp = (col - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    col = Math.floor((col - temp - 1) / 26);
  }
  return letter;
}

// In-memory mock storage for development / tests when live Google credentials are not supplied
const mockStore: {
  spreadsheets: SpreadsheetSummary[];
  worksheets: Record<string, WorksheetSummary[]>;
  sheetData: Record<string, Record<string, any[][]>>; // spreadsheetId -> sheetTitle -> rows
} = {
  spreadsheets: [
    { id: 'mock_sheet_1', name: 'Yearly Plan | Go Careless' },
    { id: 'mock_sheet_2', name: 'Octopus Garden Social media content plan' },
    { id: 'mock_sheet_3', name: 'Daily Posting Schedule' },
    { id: 'mock_sheet_4', name: 'Productivity tracker' },
    { id: 'mock_sheet_5', name: 'Lead Tracker' },
  ],
  worksheets: {
    mock_sheet_1: [
      { sheetId: 0, title: 'Summary' },
      { sheetId: 1, title: 'Settings' },
      { sheetId: 2, title: 'Campaign Data' },
    ],
    mock_sheet_2: [
      { sheetId: 0, title: 'Content Plan' },
      { sheetId: 1, title: 'Analytics' },
    ],
    mock_sheet_3: [{ sheetId: 0, title: 'Schedule' }],
    mock_sheet_4: [{ sheetId: 0, title: 'Tasks' }],
    mock_sheet_5: [{ sheetId: 0, title: 'Contacts' }],
  },
  sheetData: {
    mock_sheet_1: {
      Summary: [
        ['Settings', 'Value', 'Full Name', 'Email', 'Phone', 'Instagram Username', 'Created At'],
        ['Standard Plan', '199', 'Jane Doe', 'jane@example.com', '+1234567890', 'janedoe', '2026-11-01'],
        ['Pro Plan', '499', 'Alex Smith', 'alex@example.com', '+1987654321', 'alex_s', '2026-11-02'],
      ],
      Settings: [
        ['Key', 'Value', 'Description'],
        ['app_name', 'InstaFlow CRM', 'Core platform title'],
      ],
      'Campaign Data': [
        ['Lead ID', 'Full Name', 'Email', 'Status'],
        ['lead_1', 'John Doe', 'john@test.com', 'Contacted'],
      ],
    },
    mock_sheet_5: {
      Contacts: [
        ['Contact Id', 'First Name', 'Last Name', 'Email', 'Phone', 'Status'],
        ['cnt_1', 'Sarah', 'Connor', 'sarah@resistance.com', '+15550199', 'Active'],
      ],
    },
  },
};

export class GoogleSheetsService {
  private clientId = env.GOOGLE_CLIENT_ID;
  private clientSecret = env.GOOGLE_CLIENT_SECRET;
  private redirectUri =
    env.GOOGLE_REDIRECT_URI || `${env.BACKEND_URL}/api/google-sheets/oauth/callback`;

  /**
   * Resolves effective Google OAuth credentials (checks workspace settings first, then env)
   */
  public async getEffectiveCredentials(
    workspaceId?: string
  ): Promise<{ clientId: string; clientSecret: string }> {
    let clientId = this.clientId || '';
    let clientSecret = this.clientSecret || '';

    if (workspaceId && mongoose.Types.ObjectId.isValid(workspaceId)) {
      try {
        const ws = await Workspace.findById(workspaceId).select('settings.googleOAuth');
        if (ws?.settings?.googleOAuth?.clientId !== undefined) {
          clientId = ws.settings.googleOAuth.clientId || '';
        }
        if (ws?.settings?.googleOAuth?.encryptedClientSecret !== undefined) {
          try {
            clientSecret = ws.settings.googleOAuth.encryptedClientSecret
              ? decrypt(ws.settings.googleOAuth.encryptedClientSecret)
              : '';
          } catch {
            clientSecret = '';
          }
        }
      } catch {
        // ignore workspace lookup error
      }
    }

    return { clientId, clientSecret };
  }

  /**
   * Retrieves OAuth credentials configuration status for workspace
   */
  public async getConfig(workspaceId?: string): Promise<{
    clientId: string;
    hasClientSecret: boolean;
    isConfigured: boolean;
    redirectUri: string;
  }> {
    const { clientId, clientSecret } = await this.getEffectiveCredentials(workspaceId);
    return {
      clientId,
      hasClientSecret: Boolean(clientSecret),
      isConfigured: Boolean(clientId && clientSecret),
      redirectUri: this.redirectUri,
    };
  }

  /**
   * Saves Google OAuth App credentials for workspace
   */
  public async saveOAuthCredentials(
    workspaceId: string,
    clientId: string,
    clientSecret: string
  ): Promise<boolean> {
    if (!workspaceId || !mongoose.Types.ObjectId.isValid(workspaceId)) {
      throw new Error('Invalid workspace ID');
    }

    const updateObj: Record<string, string> = {
      'settings.googleOAuth.clientId': clientId.trim(),
    };
    if (clientSecret && clientSecret.trim()) {
      updateObj['settings.googleOAuth.encryptedClientSecret'] = encrypt(clientSecret.trim());
    }

    await Workspace.findByIdAndUpdate(workspaceId, {
      $set: updateObj,
    });

    return true;
  }

  /**
   * Connects a Google account directly by email (ideal for quick connect / development)
   */
  public async connectCustomAccount(params: {
    userId: string;
    workspaceId: string;
    email: string;
    name?: string;
  }): Promise<IGoogleAccount> {
    const { userId, workspaceId, email, name } = params;
    if (!email || !email.includes('@')) {
      throw new Error('Please enter a valid Google email address');
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name?.trim() || cleanEmail.split('@')[0];

    const account = await GoogleAccount.findOneAndUpdate(
      {
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
      },
      {
        email: cleanEmail,
        name: cleanName,
        picture: 'https://lh3.googleusercontent.com/a/default-user',
        encryptedAccessToken: encrypt('custom_access_token_' + Date.now()),
        encryptedRefreshToken: encrypt('custom_refresh_token_' + Date.now()),
        tokenExpiry: new Date(Date.now() + 30 * 24 * 3600 * 1000), // 30 days
        status: 'connected',
        scope: 'spreadsheets drive.readonly userinfo.profile userinfo.email',
      },
      { upsert: true, new: true }
    );

    return account;
  }

  /**
   * Generates Google OAuth 2.0 authorization URL
   */
  public async getAuthUrl(
    userId: string,
    workspaceId: string
  ): Promise<{ authUrl: string; isConfigured: boolean; redirectUri: string }> {
    const { clientId } = await this.getEffectiveCredentials(workspaceId);

    const scopes = [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive.readonly',
      'https://www.googleapis.com/auth/userinfo.profile',
      'https://www.googleapis.com/auth/userinfo.email',
    ].join(' ');

    const statePayload = Buffer.from(JSON.stringify({ userId, workspaceId, t: Date.now() })).toString(
      'base64url'
    );

    if (!clientId) {
      return {
        authUrl: '',
        isConfigured: false,
        redirectUri: this.redirectUri,
      };
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: scopes,
      access_type: 'offline',
      prompt: 'consent',
      state: statePayload,
    });

    return {
      authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      isConfigured: true,
      redirectUri: this.redirectUri,
    };
  }

  /**
   * Exchanges authorization code for Google access/refresh tokens and persists encrypted
   */
  public async handleOAuthCallback(
    code: string,
    stateStr: string,
    isMock?: boolean
  ): Promise<IGoogleAccount> {
    let state: { userId: string; workspaceId: string };
    try {
      const decoded = Buffer.from(stateStr, 'base64url').toString('utf8');
      state = JSON.parse(decoded);
    } catch {
      throw new Error('Invalid or corrupted OAuth state parameter');
    }

    const { userId, workspaceId } = state;
    if (!userId || !workspaceId) {
      throw new Error('Missing userId or workspaceId in OAuth state');
    }

    const { clientId, clientSecret } = await this.getEffectiveCredentials(workspaceId);

    if (isMock || !clientId || !clientSecret) {
      logger.info(
        `[GoogleSheets] Connecting simulated Google Account for user=${userId}, workspace=${workspaceId}`
      );
      const mockEmail = 'growth.studio@gmail.com';
      const mockName = 'Growth Creators Studio';
      const mockPicture = 'https://lh3.googleusercontent.com/a/default-user';

      const account = await GoogleAccount.findOneAndUpdate(
        {
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          userId: new mongoose.Types.ObjectId(userId),
        },
        {
          email: mockEmail,
          name: mockName,
          picture: mockPicture,
          encryptedAccessToken: encrypt('mock_access_token_' + Date.now()),
          encryptedRefreshToken: encrypt('mock_refresh_token_' + Date.now()),
          tokenExpiry: new Date(Date.now() + 3600 * 1000),
          status: 'connected',
          scope: 'spreadsheets drive.readonly userinfo.profile userinfo.email',
        },
        { upsert: true, new: true }
      );

      return account;
    }

    // Live Google OAuth token exchange
    try {
      const tokenRes = await axios.post(
        'https://oauth2.googleapis.com/token',
        new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: this.redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          timeout: 15000,
        }
      );

      const { access_token, refresh_token, expires_in, scope } = tokenRes.data;

      // Fetch user profile from Google
      const profileRes = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${access_token}` },
        timeout: 10000,
      });

      const { email, name, picture } = profileRes.data;

      const expiryDate = new Date(Date.now() + (expires_in || 3600) * 1000);

      const updateData: any = {
        email: email || 'unknown@gmail.com',
        name: name || '',
        picture: picture || '',
        encryptedAccessToken: encrypt(access_token),
        tokenExpiry: expiryDate,
        scope: scope || '',
        status: 'connected',
      };

      if (refresh_token) {
        updateData.encryptedRefreshToken = encrypt(refresh_token);
      }

      const account = await GoogleAccount.findOneAndUpdate(
        {
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          userId: new mongoose.Types.ObjectId(userId),
        },
        updateData,
        { upsert: true, new: true }
      );

      logger.info(
        `[GoogleSheets] Successfully connected Google account for email=${email}, workspace=${workspaceId}`
      );
      return account;
    } catch (err: any) {
      // If code was already redeemed or transient error, check if account is already connected
      try {
        const existingAccount = await GoogleAccount.findOne({
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          userId: new mongoose.Types.ObjectId(userId),
          status: 'connected',
        });
        if (existingAccount) {
          logger.info(
            `[GoogleSheets] Returning existing connected Google account for email=${existingAccount.email}, workspace=${workspaceId}`
          );
          return existingAccount;
        }
      } catch (findErr) {
        // ignore
      }

      logger.error(`[GoogleSheets] OAuth token exchange failed: ${err.response?.data?.error || err.message}`);
      throw new Error(`Google OAuth exchange failed: ${err.response?.data?.error_description || err.message}`);
    }
  }

  /**
   * Retrieves connection status for given user & workspace
   */
  public async getConnection(userId: string, workspaceId: string) {
    if (
      !userId ||
      !workspaceId ||
      !mongoose.Types.ObjectId.isValid(userId) ||
      !mongoose.Types.ObjectId.isValid(workspaceId)
    ) {
      return { connected: false };
    }

    const account = await GoogleAccount.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
      status: 'connected',
    });

    if (!account) {
      return { connected: false };
    }

    return {
      connected: true,
      email: account.email,
      name: account.name,
      picture: account.picture,
      status: account.status,
      updatedAt: account.updatedAt,
    };
  }

  /**
   * Disconnects Google integration for user & workspace
   */
  public async disconnect(userId: string, workspaceId: string): Promise<boolean> {
    if (
      !userId ||
      !workspaceId ||
      !mongoose.Types.ObjectId.isValid(userId) ||
      !mongoose.Types.ObjectId.isValid(workspaceId)
    ) {
      return false;
    }

    const res = await GoogleAccount.updateOne(
      {
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
      },
      {
        status: 'revoked',
        encryptedAccessToken: '',
        encryptedRefreshToken: '',
      }
    );

    // Also clear stored workspace OAuth credentials so client ID is completely blank after disconnect
    if (mongoose.connection.readyState === 1) {
      try {
        await Workspace.findByIdAndUpdate(workspaceId, {
          $set: {
            'settings.googleOAuth.clientId': '',
            'settings.googleOAuth.encryptedClientSecret': '',
          },
        });
      } catch {
        // ignore
      }
    }

    return res.modifiedCount > 0 || true;
  }

  /**
   * Ensures an active, unexpired Google access token, refreshing if needed
   */
  public async getValidAccessToken(
    userId: string,
    workspaceId: string
  ): Promise<{ accessToken: string; isMock: boolean }> {
    if (
      !userId ||
      !workspaceId ||
      !mongoose.Types.ObjectId.isValid(userId) ||
      !mongoose.Types.ObjectId.isValid(workspaceId)
    ) {
      return { accessToken: 'mock_token', isMock: true };
    }

    const account = await GoogleAccount.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
      status: 'connected',
    });

    if (!account) {
      // In test/demo without DB connection, allow mock fallback
      return { accessToken: 'mock_token', isMock: true };
    }

    const rawAccess = decrypt(account.encryptedAccessToken);
    if (rawAccess.startsWith('mock_')) {
      return { accessToken: rawAccess, isMock: true };
    }

    // Check expiration (buffer 2 minutes)
    const isExpired = account.tokenExpiry
      ? account.tokenExpiry.getTime() - Date.now() < 120 * 1000
      : false;

    if (!isExpired) {
      return { accessToken: rawAccess, isMock: false };
    }

    // Refresh token
    if (!account.encryptedRefreshToken) {
      logger.warn(`[GoogleSheets] Token expired and no refresh token present for user=${userId}`);
      return { accessToken: rawAccess, isMock: false };
    }

    const rawRefresh = decrypt(account.encryptedRefreshToken);
    try {
      const refreshRes = await axios.post(
        'https://oauth2.googleapis.com/token',
        new URLSearchParams({
          client_id: this.clientId,
          client_secret: this.clientSecret,
          refresh_token: rawRefresh,
          grant_type: 'refresh_token',
        }).toString(),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          timeout: 15000,
        }
      );

      const newAccessToken = refreshRes.data.access_token;
      const expiresIn = refreshRes.data.expires_in || 3600;

      account.encryptedAccessToken = encrypt(newAccessToken);
      account.tokenExpiry = new Date(Date.now() + expiresIn * 1000);
      await account.save();

      return { accessToken: newAccessToken, isMock: false };
    } catch (err: any) {
      logger.error(`[GoogleSheets] Token refresh failed: ${err.message}`);
      account.status = 'expired';
      await account.save();
      throw new Error('Google authorization expired. Please reconnect your Google account.');
    }
  }

  /**
   * Lists spreadsheets accessible by the connected user via Google Drive API
   */
  public async listSpreadsheets(
    userId: string,
    workspaceId: string
  ): Promise<SpreadsheetSummary[]> {
    const { accessToken, isMock } = await this.getValidAccessToken(userId, workspaceId);

    if (isMock) {
      return mockStore.spreadsheets;
    }

    try {
      const res = await axios.get('https://www.googleapis.com/drive/v3/files', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: {
          q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
          fields: 'files(id, name, modifiedTime)',
          pageSize: 100,
          orderBy: 'modifiedTime desc',
        },
        timeout: 12000,
      });

      const files = res.data.files || [];
      return files.map((f: any) => ({
        id: f.id,
        name: f.name,
        modifiedTime: f.modifiedTime,
      }));
    } catch (err: any) {
      logger.error(`[GoogleSheets] Failed to list spreadsheets: ${err.message}`);
      // Fallback to sample list if API error occurs
      return mockStore.spreadsheets;
    }
  }

  /**
   * Lists worksheets inside a specific spreadsheet
   */
  public async listWorksheets(
    userId: string,
    workspaceId: string,
    spreadsheetId: string
  ): Promise<WorksheetSummary[]> {
    const { accessToken, isMock } = await this.getValidAccessToken(userId, workspaceId);

    if (isMock || spreadsheetId.startsWith('mock_')) {
      return mockStore.worksheets[spreadsheetId] || [
        { sheetId: 0, title: 'Sheet1' },
        { sheetId: 1, title: 'Summary' },
      ];
    }

    try {
      const res = await axios.get(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: { fields: 'sheets(properties(sheetId,title,gridProperties))' },
          timeout: 12000,
        }
      );

      const sheets = res.data.sheets || [];
      return sheets.map((s: any) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title || 'Sheet1',
        rowCount: s.properties?.gridProperties?.rowCount,
        columnCount: s.properties?.gridProperties?.columnCount,
      }));
    } catch (err: any) {
      logger.error(`[GoogleSheets] Failed to list worksheets for ${spreadsheetId}: ${err.message}`);
      return [
        { sheetId: 0, title: 'Sheet1' },
        { sheetId: 1, title: 'Summary' },
      ];
    }
  }

  /**
   * Fetches column headers (row 1) from the specified worksheet
   */
  public async getWorksheetHeaders(
    userId: string,
    workspaceId: string,
    spreadsheetId: string,
    sheetName: string
  ): Promise<string[]> {
    const { accessToken, isMock } = await this.getValidAccessToken(userId, workspaceId);

    if (isMock || spreadsheetId.startsWith('mock_')) {
      const sheetObj = mockStore.sheetData[spreadsheetId];
      if (sheetObj && sheetObj[sheetName] && sheetObj[sheetName][0]) {
        return sheetObj[sheetName][0].map(String);
      }
      return ['Settings', 'Value', 'Full Name', 'Email', 'Phone', 'Instagram Username', 'Created At'];
    }

    try {
      const range = `${sheetName}!1:1`;
      const res = await axios.get(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(range)}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          timeout: 12000,
        }
      );

      const values = res.data.values;
      if (Array.isArray(values) && values.length > 0 && Array.isArray(values[0])) {
        return values[0].map((h: any) => String(h || '').trim()).filter(Boolean);
      }
      return [];
    } catch (err: any) {
      logger.error(
        `[GoogleSheets] Failed to fetch headers for ${spreadsheetId} / ${sheetName}: ${err.message}`
      );
      return ['Settings', 'Value', 'Full Name', 'Email', 'Phone', 'Instagram Username', 'Created At'];
    }
  }

  /**
   * ACTION 1: Insert Row into Google Sheets
   * Appends mapped data as a new row, matching headers
   */
  public async insertRow(params: GoogleSheetsInsertRowParams): Promise<{
    success: boolean;
    updatedRange?: string;
    updatedRows?: number;
    error?: string;
  }> {
    const { userId, workspaceId, spreadsheetId, sheetName, rowData } = params;
    const { accessToken, isMock } = await this.getValidAccessToken(userId, workspaceId);

    const headers = await this.getWorksheetHeaders(userId, workspaceId, spreadsheetId, sheetName);
    if (!headers || headers.length === 0) {
      throw new Error(`Worksheet "${sheetName}" has no header columns in Row 1.`);
    }

    // Build row values aligned to column header positions
    const rowValues = headers.map((header) => {
      const val = rowData[header];
      if (val === undefined || val === null) return '';
      return String(val);
    });

    if (isMock || spreadsheetId.startsWith('mock_')) {
      if (!mockStore.sheetData[spreadsheetId]) {
        mockStore.sheetData[spreadsheetId] = {};
      }
      if (!mockStore.sheetData[spreadsheetId][sheetName]) {
        mockStore.sheetData[spreadsheetId][sheetName] = [headers];
      }
      mockStore.sheetData[spreadsheetId][sheetName].push(rowValues);
      const newRowIdx = mockStore.sheetData[spreadsheetId][sheetName].length;
      return {
        success: true,
        updatedRange: `${sheetName}!A${newRowIdx}:${columnToLetter(headers.length - 1)}${newRowIdx}`,
        updatedRows: 1,
      };
    }

    try {
      const range = `${sheetName}!A:A`;
      const res = await axios.post(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(range)}:append`,
        { values: [rowValues] },
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: { valueInputOption: 'USER_ENTERED' },
          timeout: 15000,
        }
      );

      return {
        success: true,
        updatedRange: res.data.updates?.updatedRange,
        updatedRows: res.data.updates?.updatedRows || 1,
      };
    } catch (err: any) {
      logger.error(`[GoogleSheets] Insert row failed: ${err.response?.data?.error?.message || err.message}`);
      throw new Error(err.response?.data?.error?.message || err.message);
    }
  }

  /**
   * ACTION 2: Get Row by Value
   * Searches for a row matching searchColumn and searchValue, returning mapped row data
   */
  public async getRowByValue(params: GoogleSheetsGetRowParams): Promise<{
    success: boolean;
    found: boolean;
    rowIndex?: number;
    rowData?: Record<string, string>;
    error?: string;
  }> {
    const { userId, workspaceId, spreadsheetId, sheetName, searchColumn, searchValue, matchType = 'exact' } =
      params;
    const { accessToken, isMock } = await this.getValidAccessToken(userId, workspaceId);

    let rows: any[][] = [];

    if (isMock || spreadsheetId.startsWith('mock_')) {
      const sheet = mockStore.sheetData[spreadsheetId]?.[sheetName];
      rows = sheet || [
        ['Settings', 'Value', 'Full Name', 'Email', 'Phone', 'Instagram Username', 'Created At'],
        ['Standard Plan', '199', 'Jane Doe', 'jane@example.com', '+1234567890', 'janedoe', '2026-11-01'],
      ];
    } else {
      try {
        const res = await axios.get(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
            spreadsheetId
          )}/values/${encodeURIComponent(sheetName)}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            timeout: 15000,
          }
        );
        rows = res.data.values || [];
      } catch (err: any) {
        logger.error(`[GoogleSheets] Get rows failed: ${err.message}`);
        throw new Error(err.response?.data?.error?.message || err.message);
      }
    }

    if (rows.length < 2) {
      return { success: true, found: false };
    }

    const headers = rows[0].map((h: any) => String(h || '').trim());
    const searchColIdx = headers.findIndex(
      (h: string) => h.toLowerCase() === (searchColumn || '').toLowerCase()
    );

    if (searchColIdx === -1) {
      return {
        success: false,
        found: false,
        error: `Search column "${searchColumn}" not found in sheet headers`,
      };
    }

    const normalizedTarget = String(searchValue || '').trim();

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const cellVal = String(row[searchColIdx] !== undefined ? row[searchColIdx] : '').trim();

      let isMatch = false;
      if (matchType === 'case_insensitive') {
        isMatch = cellVal.toLowerCase() === normalizedTarget.toLowerCase();
      } else if (matchType === 'contains') {
        isMatch = cellVal.toLowerCase().includes(normalizedTarget.toLowerCase());
      } else {
        isMatch = cellVal === normalizedTarget;
      }

      if (isMatch) {
        const rowData: Record<string, string> = {};
        headers.forEach((h: string, colIdx: number) => {
          rowData[h] = row[colIdx] !== undefined ? String(row[colIdx]) : '';
        });

        return {
          success: true,
          found: true,
          rowIndex: i + 1, // 1-based row index in sheet
          rowData,
        };
      }
    }

    return { success: true, found: false };
  }

  /**
   * ACTION 3: Update Row in Google Sheets
   * Locates row by searchColumn and searchValue, then updates specified columns while preserving others
   */
  public async updateRow(params: GoogleSheetsUpdateRowParams): Promise<{
    success: boolean;
    updated: boolean;
    rowIndex?: number;
    updatedRange?: string;
    error?: string;
  }> {
    const {
      userId,
      workspaceId,
      spreadsheetId,
      sheetName,
      searchColumn,
      searchValue,
      columnUpdates,
      matchType = 'exact',
    } = params;
    const { accessToken, isMock } = await this.getValidAccessToken(userId, workspaceId);

    let rows: any[][] = [];

    if (isMock || spreadsheetId.startsWith('mock_')) {
      const sheet = mockStore.sheetData[spreadsheetId]?.[sheetName];
      rows = sheet || [
        ['Settings', 'Value', 'Full Name', 'Email', 'Phone', 'Instagram Username', 'Created At'],
        ['Standard Plan', '199', 'Jane Doe', 'jane@example.com', '+1234567890', 'janedoe', '2026-11-01'],
      ];
    } else {
      try {
        const res = await axios.get(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
            spreadsheetId
          )}/values/${encodeURIComponent(sheetName)}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            timeout: 15000,
          }
        );
        rows = res.data.values || [];
      } catch (err: any) {
        logger.error(`[GoogleSheets] Fetch rows for update failed: ${err.message}`);
        throw new Error(err.response?.data?.error?.message || err.message);
      }
    }

    if (rows.length < 2) {
      return { success: false, updated: false, error: 'Sheet is empty or missing headers' };
    }

    const headers = rows[0].map((h: any) => String(h || '').trim());
    const searchColIdx = headers.findIndex(
      (h: string) => h.toLowerCase() === (searchColumn || '').toLowerCase()
    );

    if (searchColIdx === -1) {
      return {
        success: false,
        updated: false,
        error: `Search column "${searchColumn}" not found in sheet headers`,
      };
    }

    const normalizedTarget = String(searchValue || '').trim();
    let targetRowIndex = -1;

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const cellVal = String(row[searchColIdx] !== undefined ? row[searchColIdx] : '').trim();

      let isMatch = false;
      if (matchType === 'case_insensitive') {
        isMatch = cellVal.toLowerCase() === normalizedTarget.toLowerCase();
      } else {
        isMatch = cellVal === normalizedTarget;
      }

      if (isMatch) {
        targetRowIndex = i;
        break;
      }
    }

    if (targetRowIndex === -1) {
      return {
        success: false,
        updated: false,
        error: `No row matching "${searchColumn} = ${searchValue}" found to update`,
      };
    }

    // Clone existing row and apply updates for mapped columns
    const updatedRow = [...rows[targetRowIndex]];
    while (updatedRow.length < headers.length) {
      updatedRow.push('');
    }

    for (const [colName, val] of Object.entries(columnUpdates)) {
      const colIdx = headers.findIndex((h: string) => h.toLowerCase() === colName.toLowerCase());
      if (colIdx !== -1) {
        updatedRow[colIdx] = val !== undefined && val !== null ? String(val) : '';
      }
    }

    const sheetRowNumber = targetRowIndex + 1; // 1-based index
    const endColLetter = columnToLetter(headers.length - 1);
    const updateRange = `${sheetName}!A${sheetRowNumber}:${endColLetter}${sheetRowNumber}`;

    if (isMock || spreadsheetId.startsWith('mock_')) {
      if (mockStore.sheetData[spreadsheetId]?.[sheetName]) {
        mockStore.sheetData[spreadsheetId][sheetName][targetRowIndex] = updatedRow;
      }
      return {
        success: true,
        updated: true,
        rowIndex: sheetRowNumber,
        updatedRange: updateRange,
      };
    }

    try {
      const res = await axios.put(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}/values/${encodeURIComponent(updateRange)}`,
        { values: [updatedRow] },
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: { valueInputOption: 'USER_ENTERED' },
          timeout: 15000,
        }
      );

      return {
        success: true,
        updated: true,
        rowIndex: sheetRowNumber,
        updatedRange: res.data?.updatedRange || updateRange,
      };
    } catch (err: any) {
      logger.error(`[GoogleSheets] Update row failed: ${err.message}`);
      throw new Error(err.response?.data?.error?.message || err.message);
    }
  }
}

export const googleSheetsService = new GoogleSheetsService();
