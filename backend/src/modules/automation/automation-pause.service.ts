import mongoose from 'mongoose';
import { AutomationPause, PauseDurationType } from '../../models/AutomationPause.js';
import { Automation } from '../../models/Automation.js';
import { logger } from '../../utils/logger.js';

export interface PauseAllAutomationsOptions {
  workspaceId: string;
  userId?: string;
  instagramAccountId?: string;
  automationId?: string;
  pauseDuration?: PauseDurationType | string;
  source?: string;
}

export class AutomationPauseService {
  /**
   * Convert pause duration string to expiration timestamp (Date or null for forever)
   */
  public calculateResumeDate(duration?: string): Date | null {
    const now = Date.now();
    switch (duration) {
      case '30_minutes':
      case '30 minutes':
        return new Date(now + 30 * 60 * 1000);
      case '1_hour':
      case '1 hour':
        return new Date(now + 60 * 60 * 1000);
      case '3_hours':
      case '3 hours':
        return new Date(now + 3 * 60 * 60 * 1000);
      case '6_hours':
      case '6 hours':
        return new Date(now + 6 * 60 * 60 * 1000);
      case '12_hours':
      case '12 hours':
        return new Date(now + 12 * 60 * 60 * 1000);
      case '1_day':
      case '1 day':
        return new Date(now + 24 * 60 * 60 * 1000);
      case 'forever':
      case 'Forever':
        return null;
      default:
        // Default to 1 hour if unspecified
        return new Date(now + 60 * 60 * 1000);
    }
  }

  /**
   * Pause active automations for the workspace / account and record pause log
   */
  async pauseAllAutomations(options: PauseAllAutomationsOptions) {
    const {
      workspaceId,
      userId,
      instagramAccountId,
      automationId,
      pauseDuration = '1_hour',
      source = 'workflow_action',
    } = options;

    const resumeAt = this.calculateResumeDate(pauseDuration);

    // Build filter for active automations in this workspace
    const filter: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      status: 'active',
    };

    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      filter.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
    }

    // Find all currently active automations that will be affected
    const activeAutomations = await Automation.find(filter, { _id: 1, name: 1 });
    const affectedIds = activeAutomations.map((a) => a._id);

    // Atomically update them to 'paused'
    if (affectedIds.length > 0) {
      await Automation.updateMany(
        { _id: { $in: affectedIds } },
        { $set: { status: 'paused' } }
      );
    }

    // Create pause record
    const pauseRecord = await AutomationPause.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: userId && mongoose.Types.ObjectId.isValid(userId) ? new mongoose.Types.ObjectId(userId) : undefined,
      instagramAccountId:
        instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)
          ? new mongoose.Types.ObjectId(instagramAccountId)
          : undefined,
      automationId:
        automationId && mongoose.Types.ObjectId.isValid(automationId)
          ? new mongoose.Types.ObjectId(automationId)
          : undefined,
      pauseDuration,
      pausedAt: new Date(),
      resumeAt,
      status: 'active',
      affectedAutomationIds: affectedIds,
      source,
    });

    logger.info(
      `[AutomationPause] Paused ${affectedIds.length} automations in workspace ${workspaceId}. Duration: ${pauseDuration}. ResumeAt: ${
        resumeAt ? resumeAt.toISOString() : 'Forever'
      }`
    );

    return {
      pauseId: pauseRecord._id.toString(),
      pausedCount: affectedIds.length,
      affectedAutomationIds: affectedIds.map((id) => id.toString()),
      pauseDuration,
      resumeAt,
      status: 'active',
    };
  }

  /**
   * Check for expired pauses and resume their affected automations
   */
  async checkAndResumeExpiredPauses(): Promise<number> {
    const now = new Date();

    // Find active pauses whose resumeAt <= now
    const expiredPauses = await AutomationPause.find({
      status: 'active',
      resumeAt: { $lte: now, $ne: null },
    });

    if (expiredPauses.length === 0) {
      return 0;
    }

    let totalResumed = 0;

    for (const pause of expiredPauses) {
      try {
        if (pause.affectedAutomationIds && pause.affectedAutomationIds.length > 0) {
          // Only resume those that are currently paused (avoid overwriting manually deleted or archived)
          const result = await Automation.updateMany(
            {
              _id: { $in: pause.affectedAutomationIds },
              status: 'paused',
            },
            {
              $set: { status: 'active' },
            }
          );
          totalResumed += result.modifiedCount || 0;
        }

        pause.status = 'resumed';
        pause.resumedAt = now;
        await pause.save();

        logger.info(
          `[AutomationPause] Resumed pause record ${pause._id} (${pause.affectedAutomationIds.length} automations resumed)`
        );
      } catch (err: any) {
        logger.error(`[AutomationPause] Error resuming pause ${pause._id}: ${err.message}`);
      }
    }

    return totalResumed;
  }

  /**
   * Cancel an active pause immediately and restore automations to active
   */
  async cancelPause(workspaceId: string, pauseId: string) {
    const pause = await AutomationPause.findOne({
      _id: pauseId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      status: 'active',
    });

    if (!pause) {
      return null;
    }

    if (pause.affectedAutomationIds && pause.affectedAutomationIds.length > 0) {
      await Automation.updateMany(
        {
          _id: { $in: pause.affectedAutomationIds },
          status: 'paused',
        },
        {
          $set: { status: 'active' },
        }
      );
    }

    pause.status = 'cancelled';
    pause.resumedAt = new Date();
    await pause.save();

    return pause;
  }
}

export const automationPauseService = new AutomationPauseService();

