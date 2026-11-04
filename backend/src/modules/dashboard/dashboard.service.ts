import mongoose from 'mongoose';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { Contact } from '../../models/Contact.js';
import { Conversation } from '../../models/Conversation.js';
import { Message } from '../../models/Message.js';
import { Comment } from '../../models/Comment.js';
import { Automation } from '../../models/Automation.js';
import { EngagementEvent } from '../../models/EngagementEvent.js';
import { AutomationExecution } from '../../models/AutomationExecution.js';

export class DashboardService {
  async getSummary(workspaceId: string, instagramAccountId?: string) {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const filter: any = { workspaceId: wsId };
    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      filter.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
    }

    const [
      connectedAccountsCount,
      accountsStatusList,
      totalContacts,
      openConversations,
      unreadConversations,
      unreadMessagesCount,
      commentsReceived,
      activeAutomations,
    ] = await Promise.all([
      InstagramAccount.countDocuments({ workspaceId: wsId }),
      InstagramAccount.find({ workspaceId: wsId }).select('accountName username connectionStatus webhookVerificationStatus'),
      Contact.countDocuments(filter),
      Conversation.countDocuments({ ...filter, status: 'open' }),
      Conversation.countDocuments({ ...filter, unreadCount: { $gt: 0 } }),
      Message.countDocuments({ ...filter, deliveryStatus: { $in: ['sent', 'delivered'] }, senderType: 'contact' }),
      Comment.countDocuments(filter),
      Automation.countDocuments({ workspaceId: wsId, status: 'active' }),
    ]);

    const healthyAccounts = accountsStatusList.filter((a) => a.connectionStatus === 'connected').length;

    return {
      connectedAccounts: connectedAccountsCount,
      healthyAccounts,
      totalContacts,
      openConversations,
      unreadConversations,
      totalUnreadCount: unreadMessagesCount,
      commentsReceived,
      activeAutomations,
      accountsHealth: accountsStatusList.map((a) => ({
        id: a._id,
        name: a.accountName,
        username: a.username,
        status: a.connectionStatus,
        webhookStatus: a.webhookVerificationStatus,
      })),
    };
  }

  async getRecentActivity(workspaceId: string, instagramAccountId?: string) {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const filter: any = { workspaceId: wsId };
    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      filter.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
    }

    const [recentConversations, latestComments, recentEvents, recentExecutions] =
      await Promise.all([
        Conversation.find(filter)
          .populate('contactId', 'username fullName profilePictureUrl')
          .populate('instagramAccountId', 'username')
          .sort({ lastMessageAt: -1 })
          .limit(5),
        Comment.find(filter)
          .populate('instagramAccountId', 'username')
          .sort({ postedAt: -1 })
          .limit(5),
        EngagementEvent.find(filter)
          .populate('instagramAccountId', 'username')
          .sort({ occurredAt: -1 })
          .limit(6),
        AutomationExecution.find({ workspaceId: wsId })
          .populate('automationId', 'name')
          .sort({ startedAt: -1 })
          .limit(5),
      ]);

    return {
      recentConversations,
      latestComments,
      recentEvents,
      recentExecutions,
    };
  }
}

export const dashboardService = new DashboardService();

