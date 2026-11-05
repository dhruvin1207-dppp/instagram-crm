import mongoose from 'mongoose';
import { AutomationExecution } from '../models/AutomationExecution.js';
import { automationPauseService } from '../modules/automation/automation-pause.service.js';
import { logger } from '../utils/logger.js';

export interface ScheduleDelayParams {
  executionId: string;
  automationId: string;
  nodeId: string;
  blockIndex: number;
  delaySeconds: number;
  contactId?: string;
  contactIgsid?: string;
  workspaceId: string;
  instagramAccountId: string;
  eventData?: any;
}

export class DelaySchedulerService {
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;
  private resumeHandler: ((executionId: string) => Promise<void>) | null = null;

  constructor() {
    this.start();
  }

  /**
   * Register the callback handler for resuming delayed executions
   */
  public registerResumeHandler(handler: (executionId: string) => Promise<void>): void {
    this.resumeHandler = handler;
  }

  /**
   * Start polling loop for pending delayed executions
   */
  public start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.pollAndResume();
    }, 1000);
    if (this.timer && typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
    logger.info('[DelayScheduler] Started persistent delay polling loop (1s interval)');
  }

  /**
   * Stop polling loop (used in tests or server shutdown)
   */
  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      logger.info('[DelayScheduler] Stopped delay polling loop');
    }
  }

  /**
   * Schedule a delay for an active automation execution
   */
  async scheduleDelay(params: ScheduleDelayParams): Promise<Date> {
    const {
      executionId,
      automationId,
      nodeId,
      blockIndex,
      delaySeconds,
      contactId,
      contactIgsid,
      workspaceId,
      instagramAccountId,
      eventData,
    } = params;

    const resumeAt = new Date(Date.now() + Math.max(1, delaySeconds) * 1000);

    await AutomationExecution.findByIdAndUpdate(executionId, {
      executionStatus: 'delayed',
      pausedNodeId: nodeId,
      pausedStepData: {
        type: 'delay',
        nodeId,
        blockIndex,
        delaySeconds,
        resumeAt,
        automationId,
        workspaceId,
        instagramAccountId,
        contactId,
        contactIgsid,
        eventData,
      },
    });

    logger.info(
      `[DelayScheduler] Scheduled delay of ${delaySeconds}s for execution ${executionId} (node: ${nodeId}, block: ${blockIndex}, resumeAt: ${resumeAt.toISOString()})`
    );

    return resumeAt;
  }

  /**
   * Atomically poll for any delayed executions whose resumeAt timestamp has passed
   */
  private async pollAndResume(): Promise<void> {
    if (this.isProcessing) return;
    if (mongoose.connection.readyState !== 1) return;
    this.isProcessing = true;

    try {
      const now = new Date();

      // Check and auto-resume any expired automation pauses
      try {
        await automationPauseService.checkAndResumeExpiredPauses();
      } catch (pauseErr: any) {
        logger.error(`[DelayScheduler] Error checking expired automation pauses: ${pauseErr.message}`);
      }

      // Find one due execution and atomically lock it by transitioning to 'resuming'
      // This prevents race conditions, duplicate execution, and safely handles server restarts
      const job = await AutomationExecution.findOneAndUpdate(
        {
          executionStatus: 'delayed',
          'pausedStepData.resumeAt': { $lte: now },
        },
        {
          $set: { executionStatus: 'resuming' },
        },
        { new: true }
      );

      if (job) {
        logger.info(
          `[DelayScheduler] Resuming execution ${job._id} (node ${job.pausedNodeId}, block ${job.pausedStepData?.blockIndex})`
        );

        if (this.resumeHandler) {
          try {
            await this.resumeHandler(job._id.toString());
          } catch (resumeErr: any) {
            logger.error(
              `[DelayScheduler] Error resuming execution ${job._id}: ${resumeErr.message}`
            );
            await AutomationExecution.findByIdAndUpdate(job._id, {
              executionStatus: 'failed',
              sanitizedError: `Delay resume failed: ${resumeErr.message}`,
            });
          }
        }
      }
    } catch (err: any) {
      logger.error(`[DelayScheduler] Poll error: ${err.message}`);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Cancel a pending delay
   */
  async cancelDelay(executionId: string): Promise<boolean> {
    const res = await AutomationExecution.findOneAndUpdate(
      {
        _id: executionId,
        executionStatus: 'delayed',
      },
      {
        $set: {
          executionStatus: 'skipped',
          completedAt: new Date(),
        },
      }
    );
    return Boolean(res);
  }
}

export const delaySchedulerService = new DelaySchedulerService();
