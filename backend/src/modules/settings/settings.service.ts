import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../../models/User.js';
import { AuditLog } from '../../models/AuditLog.js';
import { Notification } from '../../models/Notification.js';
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
}

export const settingsService = new SettingsService();

