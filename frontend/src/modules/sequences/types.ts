export type SequenceStatus = 'active' | 'draft' | 'paused';
export type SequenceScheduleUnit = 'minutes' | 'hours' | 'days';
export type SequenceScheduleType = 'immediately' | 'delay';
export type SequenceSendingMode = 'any_time' | 'send_between';

export interface SequenceMessageSchedule {
  type: SequenceScheduleType;
  value: number;
  unit: SequenceScheduleUnit;
  delayMinutes: number;
  sendingMode: SequenceSendingMode;
  startTime: string;
  endTime: string;
  allowedDays: string[];
  timezone?: string;
}

export interface SequenceMessage {
  _id: string;
  sequenceId: string;
  position: number;
  title: string;
  schedule: SequenceMessageSchedule;
  replyMode: 'workflow' | 'message';
  workflowId?: {
    _id: string;
    name: string;
    status: string;
    triggerType: string;
  } | string;
  messageText?: string;
  enabled: boolean;
  status: SequenceStatus;
  stats: {
    sent: number;
    delivered: number;
    clicks: number;
    openRate: number;
    ctr: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Sequence {
  _id: string;
  workspaceId: string;
  userId: string;
  instagramAccountId?: string;
  name: string;
  status: SequenceStatus;
  messageCount: number;
  subscriberCount: number;
  stats: {
    subscribers: number;
    messages: number;
    openRate: number;
    ctr: number;
  };
  createdAt: string;
  updatedAt: string;
}

