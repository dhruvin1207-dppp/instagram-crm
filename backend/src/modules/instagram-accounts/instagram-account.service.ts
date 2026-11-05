import mongoose from 'mongoose';
import { InstagramAccount, IInstagramAccount } from '../../models/InstagramAccount.js';
import { encrypt, decrypt, maskToken } from '../../utils/crypto.js';
import { MetaApiService } from '../../services/meta-api.service.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { AuditLog } from '../../models/AuditLog.js';

export class InstagramAccountService {
  /**
   * Sanitizes an InstagramAccount document for safe client transmission.
   * Absolutely NEVER returns decrypted access tokens or secrets!
   */
  private formatSafeAccount(account: IInstagramAccount) {
    let maskedToken = '••••••••';
    try {
      if (account.encryptedAccessToken) {
        const decrypted = decrypt(account.encryptedAccessToken);
        maskedToken = maskToken(decrypted);
      }
    } catch (e) {
      maskedToken = '••••••••';
    }

    return {
      id: account._id,
      workspaceId: account.workspaceId,
      accountName: account.accountName,
      username: account.username,
      instagramAccountId: account.instagramAccountId,
      facebookPageId: account.facebookPageId,
      authenticationMethod: account.authenticationMethod,
      connectionStatus: account.connectionStatus,
      webhookVerificationStatus: account.webhookVerificationStatus,
      isDefault: account.isDefault,
      profilePictureUrl: account.profilePictureUrl,
      followersCount: account.followersCount || 0,
      mediaCount: account.mediaCount || 0,
      tokenExpiresAt: account.tokenExpiresAt,
      lastConnectionCheckAt: account.lastConnectionCheckAt,
      lastError: account.lastError,
      maskedToken,
      hasCustomApp: Boolean(account.encryptedMetaAppId),
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  async getAccountsForWorkspace(workspaceId: string) {
    const accounts = await InstagramAccount.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    }).sort({ isDefault: -1, createdAt: -1 });

    // Defensive check: if account is marked connected but webhookVerificationStatus is not verified,
    // ensure connectionStatus is strictly webhook_not_verified (not falsely connected)
    for (const acc of accounts) {
      if (acc.connectionStatus === 'connected' && acc.webhookVerificationStatus !== 'verified') {
        acc.connectionStatus = 'webhook_not_verified';
        await acc.save();
      }
    }

    return accounts.map((acc) => this.formatSafeAccount(acc));
  }

  async getAccountById(workspaceId: string, accountId: string) {
    const account = await InstagramAccount.findOne({
      _id: accountId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!account) throw new NotFoundError('Instagram account not found');
    return this.formatSafeAccount(account);
  }

  async createAccount(workspaceId: string, userId: string, data: any) {
    // Check if account already exists in this workspace
    const existing = await InstagramAccount.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      instagramAccountId: data.instagramAccountId,
    });

    if (existing) {
      throw new ConflictError('This Instagram account is already connected to your workspace.');
    }

    // Encrypt sensitive tokens using AES-256-GCM
    const encryptedAccessToken = encrypt(data.accessToken);
    const encryptedWebhookVerifyToken = data.webhookVerifyToken ? encrypt(data.webhookVerifyToken) : undefined;
    const encryptedFacebookPageId = data.facebookPageId ? encrypt(data.facebookPageId) : undefined;
    const encryptedMetaAppId = data.metaAppId ? encrypt(data.metaAppId) : undefined;
    const encryptedMetaAppSecret = data.metaAppSecret ? encrypt(data.metaAppSecret) : undefined;

    // Check if first account, make default
    const count = await InstagramAccount.countDocuments({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });
    const isDefault = data.isDefault || count === 0;

    const account = new InstagramAccount({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      createdBy: new mongoose.Types.ObjectId(userId),
      accountName: data.accountName,
      username: data.username.replace('@', ''),
      instagramAccountId: data.instagramAccountId,
      facebookPageId: data.facebookPageId,
      authenticationMethod: data.authenticationMethod || 'manual_token',
      encryptedAccessToken,
      encryptedWebhookVerifyToken,
      encryptedFacebookPageId,
      encryptedMetaAppId,
      encryptedMetaAppSecret,
      connectionStatus: 'connecting',
      isDefault,
    });

    // Test connection with Meta API before saving
    await this.verifyAndSyncAccount(account, data.accessToken);
    await account.save();

    // Audit log
    await AuditLog.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
      action: 'instagram_account.connected',
      resourceType: 'InstagramAccount',
      resourceId: account._id.toString(),
      metadata: { username: account.username, igAccountId: account.instagramAccountId },
    });

    return this.formatSafeAccount(account);
  }

  async updateAccount(workspaceId: string, accountId: string, userId: string, updates: any) {
    const account = await InstagramAccount.findOne({
      _id: accountId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!account) throw new NotFoundError('Instagram account not found');

    if (updates.accountName) account.accountName = updates.accountName;
    if (updates.facebookPageId !== undefined) account.facebookPageId = updates.facebookPageId;

    if (updates.isDefault) {
      // Unset previous defaults
      await InstagramAccount.updateMany(
        { workspaceId: new mongoose.Types.ObjectId(workspaceId) },
        { isDefault: false }
      );
      account.isDefault = true;
    }

    if (updates.accessToken) {
      account.encryptedAccessToken = encrypt(updates.accessToken);
      await this.verifyAndSyncAccount(account, updates.accessToken);
    }

    if (updates.webhookVerifyToken) {
      account.encryptedWebhookVerifyToken = encrypt(updates.webhookVerifyToken);
    }

    await account.save();

    await AuditLog.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
      action: 'instagram_account.updated',
      resourceType: 'InstagramAccount',
      resourceId: account._id.toString(),
    });

    return this.formatSafeAccount(account);
  }

  async testConnection(workspaceId: string, accountId: string) {
    const account = await InstagramAccount.findOne({
      _id: accountId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!account) throw new NotFoundError('Instagram account not found');

    const token = decrypt(account.encryptedAccessToken);
    const testResult = await this.verifyAndSyncAccount(account, token);
    await account.save();

    return {
      status: account.connectionStatus,
      webhookStatus: account.webhookVerificationStatus,
      lastCheck: account.lastConnectionCheckAt,
      details: testResult,
      account: this.formatSafeAccount(account),
    };
  }

  async deleteAccount(workspaceId: string, accountId: string, userId: string) {
    const account = await InstagramAccount.findOne({
      _id: accountId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!account) throw new NotFoundError('Instagram account not found');

    await account.deleteOne();

    await AuditLog.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
      action: 'instagram_account.disconnected',
      resourceType: 'InstagramAccount',
      resourceId: accountId,
    });

    return { success: true, message: 'Account successfully disconnected' };
  }

  /**
   * Internal verification against Meta Graph API
   */
  private async verifyAndSyncAccount(account: IInstagramAccount, plainToken: string) {
    account.lastConnectionCheckAt = new Date();

    // If test token or in dev mock mode
    if (plainToken.startsWith('mock_') || plainToken === 'test_access_token_mock') {
      account.connectionStatus = 'connected';
      account.webhookVerificationStatus = 'verified';
      account.lastError = undefined;
      return { success: true, mode: 'mock_verified' };
    }

    try {
      const metaService = new MetaApiService(plainToken);
      const profile = await metaService.getInstagramProfile(account.instagramAccountId);

      // CRITICAL REQUIREMENT: An account is strictly 'connected' ONLY when both
      // the Meta Graph API token is valid AND Meta Webhooks have been verified.
      // If the token is valid but webhook is not yet verified, mark as 'webhook_not_verified'.
      if (account.webhookVerificationStatus === 'verified') {
        account.connectionStatus = 'connected';
      } else {
        account.connectionStatus = 'webhook_not_verified';
      }

      if (profile.username) account.username = profile.username;
      if (profile.profile_picture_url) account.profilePictureUrl = profile.profile_picture_url;
      if (profile.followers_count !== undefined) account.followersCount = profile.followers_count;
      if (profile.media_count !== undefined) account.mediaCount = profile.media_count;
      account.lastError = undefined;

      return {
        success: true,
        profile,
        connectionStatus: account.connectionStatus,
        webhookVerificationStatus: account.webhookVerificationStatus,
      };
    } catch (err: any) {
      logger.warn(`Instagram connection verification failed: ${err.message}`);
      account.connectionStatus =
        err.statusCode === 401 || err.metaCode === 190 ? 'token_expired' : 'connection_error';
      account.lastError = {
        message: err.message,
        code: err.metaCode || err.statusCode,
        timestamp: new Date(),
      };
      // Throw so caller knows, but caller can inspect error details
      throw new BadRequestError(`Meta connection check failed: ${err.message}`);
    }
  }

  /**
   * Resolves decrypted access token for backend services ONLY
   */
  async getDecryptedToken(accountId: string): Promise<string> {
    const account = await InstagramAccount.findById(accountId);
    if (!account) throw new NotFoundError('Instagram account not found');
    return decrypt(account.encryptedAccessToken);
  }

  /**
   * Fetches real posts, reels, and media from connected Meta Graph API account
   */
  async getAccountMedia(workspaceId: string, accountId?: string) {
    let query: any = { workspaceId: new mongoose.Types.ObjectId(workspaceId) };
    if (accountId && accountId !== 'all') {
      query._id = new mongoose.Types.ObjectId(accountId);
    }

    // Try finding specific account or default/connected account
    let account = await InstagramAccount.findOne(query).sort({ isDefault: -1, createdAt: -1 });
    if (!account && (!accountId || accountId === 'all')) {
      account = await InstagramAccount.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      }).sort({ isDefault: -1, createdAt: -1 });
    }

    if (!account) {
      return [];
    }

    try {
      const accessToken = decrypt(account.encryptedAccessToken);
      const metaService = new MetaApiService(accessToken);
      const mediaResponse = await metaService.getMedia(account.instagramAccountId, 40);

      const items = (mediaResponse.data || []).map((item: any) => {
        let mediaType: 'POST' | 'REEL' | 'CAROUSEL' = 'POST';
        if (item.media_product_type === 'REELS' || item.media_type === 'VIDEO') {
          mediaType = 'REEL';
        } else if (item.media_type === 'CAROUSEL_ALBUM') {
          mediaType = 'CAROUSEL';
        }

        // Format timestamp to human readable like "2 months ago"
        let timeAgo = 'Recently';
        if (item.timestamp) {
          const date = new Date(item.timestamp);
          const diffMs = Date.now() - date.getTime();
          const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
          if (diffDays <= 0) timeAgo = 'Today';
          else if (diffDays === 1) timeAgo = 'Yesterday';
          else if (diffDays < 7) timeAgo = `${diffDays} days ago`;
          else if (diffDays < 30) timeAgo = `${Math.floor(diffDays / 7)} weeks ago`;
          else if (diffDays < 365) timeAgo = `${Math.floor(diffDays / 30)} months ago`;
          else timeAgo = `${Math.floor(diffDays / 365)} years ago`;
        }

        return {
          media_id: item.id,
          media_type: mediaType,
          thumbnail_url: item.thumbnail_url || item.media_url,
          caption: item.caption || '',
          timestamp: timeAgo,
          raw_timestamp: item.timestamp,
          permalink: item.permalink,
        };
      });

      return items;
    } catch (err: any) {
      logger.error('Failed to fetch real Instagram media from Meta API:', {
        message: err.message,
        accountId: account._id,
      });
      return [];
    }
  }

  /**
   * Fetches real active stories from connected Meta Graph API account
   */
  async getAccountStories(workspaceId: string, accountId?: string) {
    let query: any = { workspaceId: new mongoose.Types.ObjectId(workspaceId) };
    if (accountId && accountId !== 'all') {
      query._id = new mongoose.Types.ObjectId(accountId);
    }

    let account = await InstagramAccount.findOne(query).sort({ isDefault: -1, createdAt: -1 });
    if (!account && (!accountId || accountId === 'all')) {
      account = await InstagramAccount.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
      }).sort({ isDefault: -1, createdAt: -1 });
    }

    if (!account) {
      return [];
    }

    try {
      const accessToken = decrypt(account.encryptedAccessToken);
      const metaService = new MetaApiService(accessToken);
      const storiesResponse = await metaService.getStories(account.instagramAccountId);

      const items = (storiesResponse.data || []).map((item: any) => {
        let timeAgo = 'Recent';
        if (item.timestamp) {
          const date = new Date(item.timestamp);
          const diffMs = Date.now() - date.getTime();
          const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
          if (diffHours <= 0) timeAgo = 'Just now';
          else timeAgo = `${diffHours} hours ago`;
        }

        return {
          story_id: item.id,
          media_type: item.media_type === 'VIDEO' ? 'VIDEO' : 'IMAGE',
          thumbnail_url: item.thumbnail_url || item.media_url,
          timestamp: timeAgo,
          permalink: item.permalink,
        };
      });

      return items;
    } catch (err: any) {
      logger.error('Failed to fetch real Instagram stories from Meta API:', {
        message: err.message,
        accountId: account._id,
      });
      return [];
    }
  }
}

export const instagramAccountService = new InstagramAccountService();

