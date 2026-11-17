import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../../models/User.js';
import { Workspace } from '../../models/Workspace.js';
import { AuditLog } from '../../models/AuditLog.js';
import { Notification } from '../../models/Notification.js';
import { ApiKey, generateRandom64HexKey } from '../../models/ApiKey.js';
import { redisService } from '../../services/redis.service.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

export class SettingsService {
  async updateProfile(userId: string, data: { name?: string; avatarUrl?: string; currentPassword?: string; newPassword?: string }) {
    const user = await User.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    if (data.name) user.name = data.name;
    if (data.avatarUrl !== undefined) user.avatarUrl = data.avatarUrl;

    if (data.newPassword) {
      if (!data.currentPassword) {
        throw new BadRequestError('Current password is required to set a new password');
      }
      const isValid = await user.comparePassword(data.currentPassword);
      if (!isValid) {
        throw new BadRequestError('Current password is incorrect');
      }
      const salt = await bcrypt.genSalt(12);
      user.passwordHash = await bcrypt.hash(data.newPassword, salt);
    }

    await user.save();

    return {
      id: user._id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
    };
  }

  async getAuditLogs(workspaceId: string, limit = 50) {
    return AuditLog.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    })
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit);
  }

  async getNotifications(workspaceId: string, userId: string) {
    return Notification.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      $or: [{ userId: new mongoose.Types.ObjectId(userId) }, { userId: null }, { userId: { $exists: false } }],
    })
      .sort({ createdAt: -1 })
      .limit(30);
  }

  async markNotificationRead(workspaceId: string, notificationId: string) {
    const notif = await Notification.findOneAndUpdate(
      { _id: notificationId, workspaceId: new mongoose.Types.ObjectId(workspaceId) },
      { isRead: true },
      { new: true }
    );
    if (!notif) throw new NotFoundError('Notification not found');
    return notif;
  }

  async getApiKeys(workspaceId: string) {
    const keys = await ApiKey.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    }).sort({ createdAt: -1 });

    // If workspace has no API key yet, automatically generate an initial active 64-hex API key
    if (keys.length === 0) {
      const newKey = generateRandom64HexKey();
      const initialKey = await ApiKey.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        name: 'Default Third-Party API Key',
        key: newKey,
        keyPrefix: newKey.substring(0, 8),
        isActive: true,
      });
      return [initialKey];
    }

    return keys;
  }

  async createApiKey(workspaceId: string, userId?: string, name?: string) {
    const key = generateRandom64HexKey();
    const apiKey = await ApiKey.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      name: name?.trim() || 'Third-Party Integration Key',
      key,
      keyPrefix: key.substring(0, 8),
      isActive: true,
      createdBy: userId && mongoose.Types.ObjectId.isValid(userId) ? new mongoose.Types.ObjectId(userId) : undefined,
    });

    return apiKey;
  }

  async deleteApiKey(workspaceId: string, keyId: string) {
    const apiKey = await ApiKey.findOneAndDelete({
      _id: keyId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!apiKey) throw new NotFoundError('API Key not found');

    // Flush Redis cache for this key
    redisService.del(`apikey:${apiKey.key}`).catch(() => {});

    return { success: true, message: 'API key revoked successfully' };
  }

  async regenerateApiKey(workspaceId: string, keyId: string) {
    const apiKey = await ApiKey.findOne({
      _id: keyId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!apiKey) throw new NotFoundError('API Key not found');

    // Flush old key from cache
    redisService.del(`apikey:${apiKey.key}`).catch(() => {});

    const newKey = generateRandom64HexKey();
    apiKey.key = newKey;
    apiKey.keyPrefix = newKey.substring(0, 8);
    apiKey.isActive = true;
    await apiKey.save();

    return apiKey;
  }

  async getWhatsAppConfig(workspaceId: string) {
    const ws = await Workspace.findById(workspaceId);
    if (!ws) throw new NotFoundError('Workspace not found');
    const key = ws.settings?.whatsappApiKey || '';
    return {
      whatsappApiKey: key,
      isConfigured: Boolean(key && key.trim().length > 0),
    };
  }

  async updateWhatsAppConfig(workspaceId: string, whatsappApiKey: string) {
    const ws = await Workspace.findById(workspaceId);
    if (!ws) throw new NotFoundError('Workspace not found');

    const trimmedKey = (whatsappApiKey || '').trim();
    if (trimmedKey && !trimmedKey.startsWith('ic_')) {
      throw new BadRequestError('WhatsApp API Key must start with "ic_"');
    }

    if (!ws.settings) {
      (ws as any).settings = {};
    }
    ws.settings.whatsappApiKey = trimmedKey;
    await ws.save();

    return {
      whatsappApiKey: ws.settings.whatsappApiKey,
      isConfigured: Boolean(trimmedKey.length > 0),
    };
  }
}

export const settingsService = new SettingsService();

