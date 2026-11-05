import mongoose from 'mongoose';
import { Conversation } from '../../models/Conversation.js';
import { Message } from '../../models/Message.js';
import { Comment } from '../../models/Comment.js';
import { Contact } from '../../models/Contact.js';
import { AutomationExecution } from '../../models/AutomationExecution.js';

export class AnalyticsService {
  async getOverview(workspaceId: string, days = 7, instagramAccountId?: string) {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const baseFilter: any = {
      workspaceId: wsId,
      createdAt: { $gte: startDate },
    };

    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      baseFilter.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
    }

    // 1. Conversations trend grouped by day
    const conversationTrends = await Conversation.aggregate([
      { $match: baseFilter },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // 2. Incoming vs Outgoing messages
    const messageStats = await Message.aggregate([
      {
        $match: {
          workspaceId: wsId,
          sentAt: { $gte: startDate },
          ...(instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)
            ? { instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId) }
            : {}),
        },
      },
      {
        $group: {
          _id: '$senderType',
          count: { $sum: 1 },
        },
      },
    ]);

    let incomingMessages = 0;
    let outgoingMessages = 0;
    for (const stat of messageStats) {
      if (stat._id === 'contact') incomingMessages = stat.count;
      if (stat._id === 'user') outgoingMessages = stat.count;
    }

    // 3. Comments trend
    const commentTrends = await Comment.aggregate([
      {
        $match: {
          workspaceId: wsId,
          postedAt: { $gte: startDate },
          ...(instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)
            ? { instagramAccountId: new mongoose.Types.ObjectId(instagramAccountId) }
            : {}),
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$postedAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // 4. Contact growth
    const newContacts = await Contact.countDocuments({
      workspaceId: wsId,
      createdAt: { $gte: startDate },
    });

    // 5. Automation execution stats
    const executionStats = await AutomationExecution.aggregate([
      {
        $match: {
          workspaceId: wsId,
          startedAt: { $gte: startDate },
        },
      },
      {
        $group: {
          _id: '$executionStatus',
          count: { $sum: 1 },
          avgDuration: { $avg: '$durationMs' },
        },
      },
    ]);

    return {
      periodDays: days,
      metrics: {
        totalNewConversations: conversationTrends.reduce((sum, d) => sum + d.count, 0),
        incomingMessages,
        outgoingMessages,
        totalMessages: incomingMessages + outgoingMessages,
        newContacts,
        responseRatePercent:
          incomingMessages > 0
            ? Math.min(100, Math.round((outgoingMessages / incomingMessages) * 100))
            : 100,
      },
      conversationTrends: conversationTrends.map((d) => ({ date: d._id, count: d.count })),
      commentTrends: commentTrends.map((d) => ({ date: d._id, count: d.count })),
      executionStats,
    };
  }
}

export const analyticsService = new AnalyticsService();

