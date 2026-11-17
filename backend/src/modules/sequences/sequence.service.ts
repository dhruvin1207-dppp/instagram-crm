import mongoose from 'mongoose';
import {
  Sequence,
  SequenceMessage,
  SequenceEnrollment,
  SequenceExecution,
  ISequence,
  ISequenceMessage,
  ISequenceMessageSchedule,
  ISequenceEnrollment,
  ISequenceExecution,
  SequenceScheduleUnit,
  SequenceStatus,
} from '../../models/Sequence.js';
import { Workspace } from '../../models/Workspace.js';
import { Automation } from '../../models/Automation.js';
import { Contact, IContact } from '../../models/Contact.js';
import { Conversation } from '../../models/Conversation.js';
import { Message } from '../../models/Message.js';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { instagramAccountService } from '../instagram-accounts/instagram-account.service.js';
import { MetaApiService } from '../../services/meta-api.service.js';
import { automationService } from '../automation/automation.service.js';
import { socketService } from '../../config/socket.js';
import { logger } from '../../utils/logger.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

export class SequenceService {
  private pollTimer: NodeJS.Timeout | null = null;
  private isProcessing = false;

  constructor() {
    this.startScheduler();
  }

  /**
   * Starts background polling loop for scheduled sequence executions
   */
  public startScheduler(): void {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(() => {
      this.processDueExecutions().catch((err) => {
        logger.error(`[SequenceScheduler] Error in processDueExecutions: ${err.message}`);
      });
    }, 5000);

    if (this.pollTimer && typeof this.pollTimer.unref === 'function') {
      this.pollTimer.unref();
    }
    logger.info('[SequenceScheduler] Persistent sequence scheduler started (5s loop)');
  }

  public stopScheduler(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  /**
   * Converts value & unit to delayMinutes
   */
  public calculateDelayMinutes(type: 'immediately' | 'delay', value: number, unit: SequenceScheduleUnit): number {
    if (type === 'immediately') return 0;
    const v = Math.max(1, Number(value) || 1);
    if (unit === 'minutes') return v;
    if (unit === 'hours') return v * 60;
    if (unit === 'days') return v * 1440;
    return 1440;
  }

  /**
   * Extracts localized date/time parts in the given IANA timezone
   */
  public getTimezoneParts(date: Date, timezone: string = 'Asia/Kolkata') {
    const tz = timezone || 'Asia/Kolkata';
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        weekday: 'long',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
        hourCycle: 'h23',
      }).formatToParts(date);

      const p: Record<string, string> = {};
      for (const part of parts) {
        p[part.type] = part.value;
      }

      return {
        weekday: (p.weekday || 'monday').toLowerCase(),
        year: parseInt(p.year, 10),
        month: parseInt(p.month, 10),
        day: parseInt(p.day, 10),
        hour: parseInt(p.hour, 10),
        minute: parseInt(p.minute, 10),
        second: parseInt(p.second, 10),
      };
    } catch {
      // Fallback to UTC if timezone is invalid
      return {
        weekday: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][date.getUTCDay()],
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
        hour: date.getUTCHours(),
        minute: date.getUTCMinutes(),
        second: date.getUTCSeconds(),
      };
    }
  }

  /**
   * Constructs a UTC Date object representing a specified date/time in the target timezone
   */
  public makeDateInTimezone(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    second: number,
    timezone: string = 'Asia/Kolkata'
  ): Date {
    const tz = timezone || 'Asia/Kolkata';
    try {
      const d = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(d);

      const p: Record<string, string> = {};
      parts.forEach((x) => (p[x.type] = x.value));
      const tzDateAsUtc = Date.UTC(
        parseInt(p.year, 10),
        parseInt(p.month, 10) - 1,
        parseInt(p.day, 10),
        parseInt(p.hour, 10),
        parseInt(p.minute, 10),
        parseInt(p.second, 10)
      );
      const offsetMs = tzDateAsUtc - d.getTime();
      return new Date(d.getTime() - offsetMs);
    } catch {
      return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    }
  }

  /**
   * Resolves workspace default timezone
   */
  public async getWorkspaceTimezone(workspaceId: string): Promise<string> {
    try {
      const ws = await Workspace.findById(workspaceId).select('timezone');
      return ws?.timezone || 'Asia/Kolkata';
    } catch {
      return 'Asia/Kolkata';
    }
  }

  /**
   * Determines if a specific date/time satisfies the schedule's weekday and time window rules
   */
  public isEligibleNow(
    date: Date,
    schedule: ISequenceMessageSchedule,
    timezone: string = 'Asia/Kolkata'
  ): boolean {
    const tz = schedule.timezone || timezone || 'Asia/Kolkata';
    const parts = this.getTimezoneParts(date, tz);
    const allowedDays =
      schedule.allowedDays && schedule.allowedDays.length > 0
        ? schedule.allowedDays.map((d) => d.toLowerCase())
        : ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

    if (!allowedDays.includes(parts.weekday)) {
      return false;
    }

    if (schedule.sendingMode !== 'send_between') {
      return true;
    }

    const [startH, startM] = (schedule.startTime || '08:00').split(':').map(Number);
    const [endH, endM] = (schedule.endTime || '22:00').split(':').map(Number);
    const startMinutes = (startH || 0) * 60 + (startM || 0);
    const endMinutes = (endH || 0) * 60 + (endM || 0);
    const currMinutes = parts.hour * 60 + parts.minute;

    if (startMinutes <= endMinutes) {
      // Standard daytime window
      return currMinutes >= startMinutes && currMinutes <= endMinutes;
    } else {
      // Midnight crossing window
      return currMinutes >= startMinutes || currMinutes <= endMinutes;
    }
  }

  /**
   * Calculates the exact next eligible send time honoring minimum delay, weekdays, and time window
   */
  public calculateNextEligibleSendTime(
    baseDate: Date,
    schedule: ISequenceMessageSchedule,
    timezone: string = 'Asia/Kolkata'
  ): Date {
    const tz = schedule.timezone || timezone || 'Asia/Kolkata';
    const delayMinutes = schedule.type === 'immediately' ? 0 : schedule.delayMinutes || 0;
    let candidate = new Date(baseDate.getTime() + delayMinutes * 60 * 1000);

    const sendingMode = schedule.sendingMode || 'any_time';
    const allowedDays =
      schedule.allowedDays && schedule.allowedDays.length > 0
        ? schedule.allowedDays.map((d) => d.toLowerCase())
        : ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

    const [startH, startM] = (schedule.startTime || '08:00').split(':').map(Number);
    const [endH, endM] = (schedule.endTime || '22:00').split(':').map(Number);
    const startMinutes = (startH || 0) * 60 + (startM || 0);
    const endMinutes = (endH || 0) * 60 + (endM || 0);

    for (let dayOffset = 0; dayOffset < 30; dayOffset++) {
      const checkParts = this.getTimezoneParts(candidate, tz);
      const isDayAllowed = allowedDays.includes(checkParts.weekday);
      const currMinutes = checkParts.hour * 60 + checkParts.minute;

      if (sendingMode === 'any_time') {
        if (isDayAllowed) {
          return candidate;
        }
        // Advance to 00:00:00 of next day
        candidate = this.makeDateInTimezone(checkParts.year, checkParts.month, checkParts.day + 1, 0, 0, 0, tz);
        continue;
      }

      // sendingMode === 'send_between'
      const isWindowOvernight = startMinutes > endMinutes;

      if (isDayAllowed) {
        if (!isWindowOvernight) {
          if (currMinutes < startMinutes) {
            // Before window starts today -> snap to window start today
            return this.makeDateInTimezone(checkParts.year, checkParts.month, checkParts.day, startH, startM, 0, tz);
          } else if (currMinutes <= endMinutes) {
            // Inside window today
            return candidate;
          }
          // After window today -> fall through to advance to tomorrow
        } else {
          // Window crosses midnight (e.g. 22:00 to 04:00)
          if (currMinutes >= startMinutes || currMinutes <= endMinutes) {
            return candidate;
          } else if (currMinutes < startMinutes) {
            return this.makeDateInTimezone(checkParts.year, checkParts.month, checkParts.day, startH, startM, 0, tz);
          }
        }
      }

      // Day not allowed or past today's window -> advance to tomorrow at startTime
      candidate = this.makeDateInTimezone(checkParts.year, checkParts.month, checkParts.day + 1, startH, startM, 0, tz);
    }

    return candidate;
  }

  // -------------------------------------------------------------
  // Sequence CRUD
  // -------------------------------------------------------------

  async getSequences(workspaceId: string, search?: string): Promise<ISequence[]> {
    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };
    if (search && search.trim()) {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    const sequences = await Sequence.find(query).sort({ updatedAt: -1 });

    // Sync message count and subscriber count for accurate display
    for (const seq of sequences) {
      const msgCount = await SequenceMessage.countDocuments({ sequenceId: seq._id });
      const subCount = await SequenceEnrollment.countDocuments({ sequenceId: seq._id });
      if (seq.messageCount !== msgCount || seq.subscriberCount !== subCount) {
        seq.messageCount = msgCount;
        seq.subscriberCount = subCount;
        seq.stats.messages = msgCount;
        seq.stats.subscribers = subCount;
        await seq.save();
      }
    }

    return sequences;
  }

  async getSequenceById(workspaceId: string, id: string): Promise<ISequence> {
    const sequence = await Sequence.findOne({
      _id: new mongoose.Types.ObjectId(id),
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });
    if (!sequence) {
      throw new NotFoundError('Sequence not found');
    }
    return sequence;
  }

  async createSequence(
    workspaceId: string,
    userId: string,
    name: string,
    instagramAccountId?: string
  ): Promise<ISequence> {
    if (!name || !name.trim()) {
      throw new BadRequestError('Sequence name is required');
    }

    const sequence = await Sequence.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
      instagramAccountId: instagramAccountId ? new mongoose.Types.ObjectId(instagramAccountId) : undefined,
      name: name.trim(),
      status: 'active',
      messageCount: 0,
      subscriberCount: 0,
      stats: {
        subscribers: 0,
        messages: 0,
        openRate: 0,
        ctr: 0,
      },
    });

    logger.info(`[SequenceService] Created sequence "${sequence.name}" (${sequence._id})`);
    return sequence;
  }

  async renameSequence(workspaceId: string, id: string, name: string): Promise<ISequence> {
    if (!name || !name.trim()) {
      throw new BadRequestError('Sequence name cannot be empty');
    }
    const sequence = await this.getSequenceById(workspaceId, id);
    sequence.name = name.trim();
    await sequence.save();
    return sequence;
  }

  async updateSequence(workspaceId: string, id: string, data: Partial<ISequence>): Promise<ISequence> {
    const sequence = await this.getSequenceById(workspaceId, id);
    if (data.name !== undefined) {
      if (!data.name.trim()) throw new BadRequestError('Sequence name cannot be empty');
      sequence.name = data.name.trim();
    }
    if (data.status !== undefined) {
      sequence.status = data.status;
    }
    await sequence.save();
    logger.info(`[SequenceService] Updated sequence "${sequence.name}" (${sequence._id}), status: ${sequence.status}`);
    return sequence;
  }

  async toggleSequence(workspaceId: string, id: string, status?: SequenceStatus): Promise<ISequence> {
    const sequence = await this.getSequenceById(workspaceId, id);
    const newStatus: SequenceStatus = status || (sequence.status === 'active' ? 'paused' : 'active');
    sequence.status = newStatus;
    await sequence.save();
    logger.info(`[SequenceService] Toggled sequence "${sequence.name}" (${sequence._id}) to status: ${newStatus}`);
    return sequence;
  }

  async deleteSequence(workspaceId: string, id: string): Promise<{ deleted: boolean }> {
    const sequence = await this.getSequenceById(workspaceId, id);

    // Cancel pending executions
    await SequenceExecution.updateMany(
      { sequenceId: sequence._id, status: 'pending' },
      { $set: { status: 'skipped', error: 'Sequence deleted' } }
    );

    // Delete sequence messages & enrollments
    await SequenceMessage.deleteMany({ sequenceId: sequence._id });
    await SequenceEnrollment.deleteMany({ sequenceId: sequence._id });

    // Delete sequence itself
    await Sequence.deleteOne({ _id: sequence._id });

    logger.info(`[SequenceService] Deleted sequence ${sequence.name} (${sequence._id})`);
    return { deleted: true };
  }

  async duplicateSequence(workspaceId: string, userId: string, id: string): Promise<ISequence> {
    const original = await this.getSequenceById(workspaceId, id);
    const newSeq = await this.createSequence(
      workspaceId,
      userId,
      `${original.name} (Copy)`,
      original.instagramAccountId?.toString()
    );

    const originalMessages = await SequenceMessage.find({ sequenceId: original._id }).sort({ position: 1 });
    for (const msg of originalMessages) {
      await SequenceMessage.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
        sequenceId: newSeq._id,
        position: msg.position,
        title: msg.title,
        schedule: msg.schedule,
        replyMode: msg.replyMode,
        workflowId: msg.workflowId,
        messageText: msg.messageText,
        enabled: msg.enabled,
        status: msg.status,
        stats: { sent: 0, delivered: 0, clicks: 0, openRate: 0, ctr: 0 },
      });
    }

    newSeq.messageCount = originalMessages.length;
    newSeq.stats.messages = originalMessages.length;
    await newSeq.save();

    return newSeq;
  }

  // -------------------------------------------------------------
  // Sequence Messages CRUD
  // -------------------------------------------------------------

  async getMessages(workspaceId: string, sequenceId: string): Promise<any[]> {
    await this.getSequenceById(workspaceId, sequenceId);
    return SequenceMessage.find({
      sequenceId: new mongoose.Types.ObjectId(sequenceId),
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    })
      .sort({ position: 1 })
      .populate('workflowId', 'name status triggerType');
  }

  async addMessage(
    workspaceId: string,
    userId: string,
    sequenceId: string,
    data: Partial<ISequenceMessage>
  ): Promise<ISequenceMessage> {
    const sequence = await this.getSequenceById(workspaceId, sequenceId);
    const existingCount = await SequenceMessage.countDocuments({ sequenceId: sequence._id });
    const position = existingCount + 1;
    const wsTimezone = await this.getWorkspaceTimezone(workspaceId);

    const scheduleType = data.schedule?.type || 'delay';
    const scheduleValue = data.schedule?.value !== undefined ? Number(data.schedule.value) : 1;
    const scheduleUnit = data.schedule?.unit || 'days';
    const delayMinutes = this.calculateDelayMinutes(scheduleType, scheduleValue, scheduleUnit);
    const sendingMode = data.schedule?.sendingMode || 'any_time';
    const startTime = data.schedule?.startTime || '08:00';
    const endTime = data.schedule?.endTime || '22:00';
    const allowedDays =
      data.schedule?.allowedDays && data.schedule.allowedDays.length > 0
        ? data.schedule.allowedDays.map((d: string) => d.toLowerCase())
        : ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const timezone = data.schedule?.timezone || wsTimezone;

    const message = await SequenceMessage.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
      sequenceId: sequence._id,
      position,
      title: data.title || `Sequence Message ${position}`,
      schedule: {
        type: scheduleType,
        value: scheduleValue,
        unit: scheduleUnit,
        delayMinutes,
        sendingMode,
        startTime,
        endTime,
        allowedDays,
        timezone,
      },
      replyMode: data.replyMode || 'message',
      workflowId: data.workflowId,
      messageText: data.messageText || '',
      enabled: data.enabled !== undefined ? Boolean(data.enabled) : false,
      status: data.status || (data.enabled ? 'active' : 'draft'),
      stats: { sent: 0, delivered: 0, clicks: 0, openRate: 0, ctr: 0 },
    });

    sequence.messageCount = position;
    sequence.stats.messages = position;
    await sequence.save();

    logger.info(`[SequenceService] Added message #${position} to sequence "${sequence.name}"`);
    return message;
  }

  async updateMessage(
    workspaceId: string,
    sequenceId: string,
    messageId: string,
    data: any
  ): Promise<ISequenceMessage> {
    const message = await SequenceMessage.findOne({
      _id: new mongoose.Types.ObjectId(messageId),
      sequenceId: new mongoose.Types.ObjectId(sequenceId),
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!message) {
      throw new NotFoundError('Sequence message not found');
    }

    if (data.title !== undefined) message.title = data.title;
    if (data.replyMode !== undefined) message.replyMode = data.replyMode;
    if (data.workflowId !== undefined) message.workflowId = data.workflowId;
    if (data.messageText !== undefined) message.messageText = data.messageText;

    if (data.schedule) {
      const type = data.schedule.type || message.schedule?.type || 'delay';
      const value = data.schedule.value !== undefined ? Math.max(1, Number(data.schedule.value)) : (message.schedule?.value ?? 1);
      const unit = data.schedule.unit || message.schedule?.unit || 'days';

      if (type === 'delay' && (isNaN(value) || value < 1)) {
        throw new BadRequestError('Delay value must be at least 1');
      }

      const delayMinutes = this.calculateDelayMinutes(type, value, unit);
      const sendingMode = data.schedule.sendingMode || message.schedule?.sendingMode || 'any_time';
      const startTime = data.schedule.startTime || message.schedule?.startTime || '08:00';
      const endTime = data.schedule.endTime || message.schedule?.endTime || '22:00';

      let allowedDays = data.schedule.allowedDays || message.schedule?.allowedDays;
      if (!allowedDays || allowedDays.length === 0) {
        throw new BadRequestError('At least one day must be selected');
      }
      allowedDays = allowedDays.map((d: string) => d.toLowerCase());

      const wsTimezone = await this.getWorkspaceTimezone(workspaceId);
      const timezone = data.schedule.timezone || message.schedule?.timezone || wsTimezone;

      message.schedule = {
        type,
        value,
        unit,
        delayMinutes,
        sendingMode,
        startTime,
        endTime,
        allowedDays,
        timezone,
      };

      // Recalculate pending executions safely without touching delivered executions
      const pendingExecutions = await SequenceExecution.find({
        sequenceMessageId: message._id,
        status: 'pending',
      });

      for (const exec of pendingExecutions) {
        const enrollment = await SequenceEnrollment.findById(exec.enrollmentId);
        if (!enrollment || enrollment.status !== 'active') {
          exec.status = 'skipped';
          exec.error = 'Enrollment inactive or cancelled';
          await exec.save();
          continue;
        }

        let baseDate = enrollment.enrolledAt;
        if (message.position > 1) {
          const prevDelivered = await SequenceExecution.findOne({
            enrollmentId: enrollment._id,
            sequenceId: message.sequenceId,
            status: 'delivered',
          }).sort({ executedAt: -1 });

          if (prevDelivered) {
            baseDate = prevDelivered.executedAt || prevDelivered.scheduledAt || enrollment.enrolledAt;
          }
        }

        const newScheduledAt = this.calculateNextEligibleSendTime(baseDate, message.schedule, timezone);
        exec.scheduledAt = newScheduledAt;
        await exec.save();

        if (enrollment.nextExecutionAt) {
          enrollment.nextExecutionAt = newScheduledAt;
          await enrollment.save();
        }
      }

      logger.info(
        `[SequenceService] Updated schedule for Msg #${message.position} in sequence ${sequenceId}. Recalculated ${pendingExecutions.length} pending executions.`
      );
    }

    if (data.enabled !== undefined) {
      message.enabled = Boolean(data.enabled);
      message.status = message.enabled ? 'active' : 'paused';

      // If disabled, cancel pending executions for this message
      if (!message.enabled) {
        await SequenceExecution.updateMany(
          { sequenceMessageId: message._id, status: 'pending' },
          { $set: { status: 'skipped', error: 'Message disabled by user' } }
        );
      }
    }

    if (data.status !== undefined) message.status = data.status;

    await message.save();
    return message;
  }

  async toggleMessage(
    workspaceId: string,
    sequenceId: string,
    messageId: string,
    enabled: boolean
  ): Promise<ISequenceMessage> {
    return this.updateMessage(workspaceId, sequenceId, messageId, { enabled });
  }

  async deleteMessage(
    workspaceId: string,
    sequenceId: string,
    messageId: string
  ): Promise<{ deleted: boolean }> {
    const message = await SequenceMessage.findOne({
      _id: new mongoose.Types.ObjectId(messageId),
      sequenceId: new mongoose.Types.ObjectId(sequenceId),
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!message) {
      throw new NotFoundError('Sequence message not found');
    }

    // Cancel pending executions
    await SequenceExecution.updateMany(
      { sequenceMessageId: message._id, status: 'pending' },
      { $set: { status: 'skipped', error: 'Message deleted' } }
    );

    await SequenceMessage.deleteOne({ _id: message._id });

    // Re-order remaining messages
    const remaining = await SequenceMessage.find({ sequenceId: new mongoose.Types.ObjectId(sequenceId) }).sort({
      position: 1,
    });
    for (let i = 0; i < remaining.length; i++) {
      remaining[i].position = i + 1;
      await remaining[i].save();
    }

    const sequence = await Sequence.findById(sequenceId);
    if (sequence) {
      sequence.messageCount = remaining.length;
      sequence.stats.messages = remaining.length;
      await sequence.save();
    }

    return { deleted: true };
  }

  // -------------------------------------------------------------
  // Enrollment & Execution Engine
  // -------------------------------------------------------------

  async enrollContact(
    workspaceId: string,
    userId: string,
    sequenceId: string,
    contactId: string,
    instagramAccountId?: string
  ): Promise<ISequenceEnrollment> {
    const sequence = await this.getSequenceById(workspaceId, sequenceId);

    // Prevent duplicate active enrollment
    let enrollment = await SequenceEnrollment.findOne({
      sequenceId: sequence._id,
      contactId: new mongoose.Types.ObjectId(contactId),
    });

    if (enrollment && enrollment.status === 'active') {
      logger.info(`[SequenceService] Contact ${contactId} is already actively enrolled in sequence "${sequence.name}"`);
      return enrollment;
    }

    if (!enrollment) {
      enrollment = await SequenceEnrollment.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
        instagramAccountId: instagramAccountId ? new mongoose.Types.ObjectId(instagramAccountId) : sequence.instagramAccountId,
        sequenceId: sequence._id,
        contactId: new mongoose.Types.ObjectId(contactId),
        enrolledAt: new Date(),
        currentMessageIndex: 0,
        status: 'active',
      });
    } else {
      enrollment.status = 'active';
      enrollment.currentMessageIndex = 0;
      enrollment.enrolledAt = new Date();
      await enrollment.save();
    }

    // Update sequence subscriber count
    const totalSubs = await SequenceEnrollment.countDocuments({ sequenceId: sequence._id, status: 'active' });
    sequence.subscriberCount = totalSubs;
    sequence.stats.subscribers = totalSubs;
    await sequence.save();

    // Schedule the first enabled message
    const firstMessage = await SequenceMessage.findOne({
      sequenceId: sequence._id,
      position: 1,
      enabled: true,
    });

    if (firstMessage) {
      const wsTimezone = await this.getWorkspaceTimezone(workspaceId);
      const scheduledAt = this.calculateNextEligibleSendTime(
        enrollment.enrolledAt,
        firstMessage.schedule,
        firstMessage.schedule?.timezone || wsTimezone
      );

      await SequenceExecution.create({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
        sequenceId: sequence._id,
        sequenceMessageId: firstMessage._id,
        enrollmentId: enrollment._id,
        contactId: new mongoose.Types.ObjectId(contactId),
        scheduledAt,
        status: 'pending',
        idempotencyKey: `seq_${sequence._id}_${enrollment._id}_${firstMessage._id}`,
      });

      enrollment.nextExecutionAt = scheduledAt;
      await enrollment.save();

      logger.info(
        `[SequenceService] Enrolled contact ${contactId} into sequence "${sequence.name}", scheduled Msg #1 for ${scheduledAt.toISOString()}`
      );
    } else {
      logger.info(`[SequenceService] Enrolled contact ${contactId}, but no active initial message found in sequence.`);
    }

    return enrollment;
  }

  /**
   * Durable execution loop: processes pending sequence jobs whose scheduledAt <= now
   */
  async processDueExecutions(): Promise<void> {
    if (this.isProcessing) return;
    if (mongoose.connection.readyState !== 1) return;
    this.isProcessing = true;

    try {
      const now = new Date();

      // Atomically find one pending job due for execution
      const job = await SequenceExecution.findOneAndUpdate(
        {
          status: 'pending',
          scheduledAt: { $lte: now },
        },
        {
          $set: { status: 'processing' },
        },
        { new: true }
      );

      if (!job) {
        this.isProcessing = false;
        return;
      }

      logger.info(`[SequenceExecution] Processing job ${job._id} for sequence ${job.sequenceId}`);

      const [sequence, sequenceMessage, enrollment, contact] = await Promise.all([
        Sequence.findById(job.sequenceId),
        SequenceMessage.findById(job.sequenceMessageId),
        SequenceEnrollment.findById(job.enrollmentId),
        Contact.findById(job.contactId),
      ]);

      if (!sequence || !sequenceMessage || !enrollment || !contact) {
        job.status = 'skipped';
        job.error = 'Missing sequence, message, enrollment, or contact record';
        await job.save();
        this.isProcessing = false;
        return;
      }

      if (sequence.status !== 'active') {
        logger.info(`[SequenceExecution] Sequence "${sequence.name}" is ${sequence.status}. Pausing execution.`);
        job.status = 'pending';
        job.scheduledAt = new Date(Date.now() + 60 * 1000); // Check again in 1 minute
        await job.save();
        this.isProcessing = false;
        return;
      }

      if (enrollment.status !== 'active') {
        job.status = 'skipped';
        job.error = `Enrollment status is ${enrollment.status}`;
        await job.save();
        this.isProcessing = false;
        return;
      }

      if (!sequenceMessage.enabled) {
        job.status = 'skipped';
        job.error = 'Sequence message is currently disabled';
        await job.save();
        this.isProcessing = false;
        return;
      }

      // Check duplicate delivery / idempotency
      const alreadyDelivered = await SequenceExecution.findOne({
        enrollmentId: job.enrollmentId,
        sequenceMessageId: job.sequenceMessageId,
        status: 'delivered',
      });

      if (alreadyDelivered) {
        logger.warn(`[SequenceExecution] Job ${job._id} already delivered. Skipping duplicate.`);
        job.status = 'skipped';
        job.error = 'Message already delivered to contact';
        await job.save();
        this.isProcessing = false;
        return;
      }

      // Recheck weekdays and time window before sending
      const wsTimezone = await this.getWorkspaceTimezone(sequence.workspaceId.toString());
      const msgTz = sequenceMessage.schedule?.timezone || wsTimezone;
      const isEligibleNow = this.isEligibleNow(now, sequenceMessage.schedule, msgTz);

      if (!isEligibleNow) {
        const nextEligible = this.calculateNextEligibleSendTime(now, sequenceMessage.schedule, msgTz);
        logger.info(
          `[SequenceExecution] Message "${sequenceMessage.title}" not eligible right now (outside weekday/time window in ${msgTz}). Rescheduling to ${nextEligible.toISOString()}`
        );
        job.status = 'pending';
        job.scheduledAt = nextEligible;
        await job.save();

        if (enrollment) {
          enrollment.nextExecutionAt = nextEligible;
          await enrollment.save();
        }

        this.isProcessing = false;
        return;
      }

      // Resolve Instagram Account
      const accountId =
        enrollment.instagramAccountId?.toString() ||
        sequence.instagramAccountId?.toString() ||
        contact.instagramAccountId?.toString();

      if (!accountId) {
        job.status = 'failed';
        job.error = 'No connected Instagram Account found for recipient';
        await job.save();
        this.isProcessing = false;
        return;
      }

      // Check Instagram 24-hr messaging window
      const lastContactMsg = await Message.findOne({
        contactId: contact._id,
        senderType: 'contact',
      }).sort({ createdAt: -1 });

      const lastInteractionTime = lastContactMsg?.createdAt?.getTime() || contact.lastInteractionAt?.getTime() || 0;
      const isWithin24h = Date.now() - lastInteractionTime <= 24 * 60 * 60 * 1000;

      if (!isWithin24h) {
        logger.warn(
          `[SequenceExecution] Contact ${contact.username} outside 24-hr Meta messaging window. Pausing delivery.`
        );
        job.status = 'failed';
        job.error = 'Recipient is outside Meta 24-hour standard messaging window';
        await job.save();
        this.isProcessing = false;
        return;
      }

      // Execute Message / Workflow
      let deliverySuccess = false;

      if (sequenceMessage.replyMode === 'workflow' && sequenceMessage.workflowId) {
        const workflow = await Automation.findById(sequenceMessage.workflowId);
        if (workflow) {
          await automationService.executeAutomation(workflow, accountId, {
            contactId: contact._id.toString(),
            contactUsername: contact.username,
            contactIgsid: contact.instagramScopedId,
            sequenceId: sequence._id.toString(),
          });
          deliverySuccess = true;
        }
      } else if (sequenceMessage.messageText) {
        // Send direct text message
        const replyText = sequenceMessage.messageText
          .replace(/\{\{\s*first_name\s*\}\}/gi, contact.firstName || 'there')
          .replace(/\{\{\s*username\s*\}\}/gi, `@${contact.username}`)
          .replace(/\{\{\s*full_name\s*\}\}/gi, contact.fullName || 'friend');

        let sentMid: string | undefined;
        try {
          const account = await InstagramAccount.findById(accountId);
          if (!account) {
            throw new Error(`Connected Instagram account ${accountId} not found`);
          }
          const officialAccountId = account.instagramAccountId || account.facebookPageId;
          if (!officialAccountId) {
            throw new Error(`Connected Instagram account ${account.username} is missing Meta instagramAccountId`);
          }
          const token = await instagramAccountService.getDecryptedToken(accountId);
          const metaService = new MetaApiService(token);
          const dmRes = await metaService.sendDirectMessage(officialAccountId, contact.instagramScopedId, replyText);
          sentMid = dmRes?.message_id;
          deliverySuccess = true;
        } catch (dmErr: any) {
          logger.warn(`[SequenceExecution] Meta API DM send failed: ${dmErr.message}. Creating internal message.`);
          deliverySuccess = false;
        }

        // Find or create conversation
        let conversation = await Conversation.findOne({
          workspaceId: sequence.workspaceId,
          contactId: contact._id,
        });

        if (!conversation) {
          conversation = await Conversation.create({
            workspaceId: sequence.workspaceId,
            instagramAccountId: new mongoose.Types.ObjectId(accountId),
            contactId: contact._id,
            participantIgsid: contact.instagramScopedId,
            status: 'open',
            lastMessagePreview: replyText,
            lastMessageAt: new Date(),
            lastMessageSender: 'user',
          });
        }

        const newMsg = await Message.create({
          workspaceId: sequence.workspaceId,
          instagramAccountId: new mongoose.Types.ObjectId(accountId),
          conversationId: conversation._id,
          contactId: contact._id,
          senderType: 'user',
          instagramMessageId: sentMid || `seq_${Date.now()}`,
          messageType: 'text',
          text: replyText,
          deliveryStatus: sentMid ? 'delivered' : 'sent',
          isEcho: false,
          sentAt: new Date(),
        });

        conversation.lastMessagePreview = replyText;
        conversation.lastMessageAt = new Date();
        conversation.lastMessageSender = 'user';
        await conversation.save();

        socketService.emitToWorkspace(sequence.workspaceId.toString(), 'message:new', newMsg);
      }

      if (deliverySuccess) {
        job.status = 'delivered';
        job.executedAt = new Date();
        await job.save();

        // Update message statistics
        sequenceMessage.stats.sent = (sequenceMessage.stats.sent || 0) + 1;
        sequenceMessage.stats.delivered = (sequenceMessage.stats.delivered || 0) + 1;
        await sequenceMessage.save();

        enrollment.currentMessageIndex += 1;
        enrollment.lastExecutedMessageId = sequenceMessage._id;
        enrollment.lastExecutedAt = new Date();

        // Find the next enabled message in the sequence
        const nextMessage = await SequenceMessage.findOne({
          sequenceId: sequence._id,
          position: { $gt: sequenceMessage.position },
          enabled: true,
        }).sort({ position: 1 });

        if (nextMessage) {
          const wsTimezone = await this.getWorkspaceTimezone(sequence.workspaceId.toString());
          const nextScheduledAt = this.calculateNextEligibleSendTime(
            new Date(),
            nextMessage.schedule,
            nextMessage.schedule?.timezone || wsTimezone
          );

          await SequenceExecution.create({
            workspaceId: sequence.workspaceId,
            userId: sequence.userId,
            sequenceId: sequence._id,
            sequenceMessageId: nextMessage._id,
            enrollmentId: enrollment._id,
            contactId: contact._id,
            scheduledAt: nextScheduledAt,
            status: 'pending',
            idempotencyKey: `seq_${sequence._id}_${enrollment._id}_${nextMessage._id}`,
          });

          enrollment.nextExecutionAt = nextScheduledAt;
          await enrollment.save();

          logger.info(
            `[SequenceExecution] Scheduled next message #${nextMessage.position} for contact ${contact.username} at ${nextScheduledAt.toISOString()}`
          );
        } else {
          enrollment.status = 'completed';
          enrollment.nextExecutionAt = undefined;
          await enrollment.save();
          logger.info(`[SequenceExecution] Sequence "${sequence.name}" completed for contact ${contact.username}`);
        }
      }
    } catch (err: any) {
      logger.error(`[SequenceExecution] Unexpected execution error: ${err.message}`);
    } finally {
      this.isProcessing = false;
    }
  }
}

export const sequenceService = new SequenceService();

