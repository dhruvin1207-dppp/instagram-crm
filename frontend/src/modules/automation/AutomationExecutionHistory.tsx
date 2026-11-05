import React from 'react';
import { CheckCircle2, XCircle, Clock, AlertCircle } from 'lucide-react';
import { AutomationExecution } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { formatDateTime, formatTimeAgo } from '../../lib/utils';

export interface AutomationExecutionHistoryProps {
  executions: AutomationExecution[];
  isLoading: boolean;
}

export const AutomationExecutionHistory: React.FC<AutomationExecutionHistoryProps> = ({
  executions,
  isLoading,
}) => {
  if (isLoading) {
    return <div className="p-4 text-xs text-charcoal-400">Loading execution runs...</div>;
  }

  if (executions.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-charcoal-400">
        No execution history yet. Runs will appear here when events match this automation's trigger.
      </div>
    );
  }

  return (
    <div className="divide-y divide-charcoal-100 dark:divide-slate-800 text-xs">
      {executions.map((exec) => (
        <div key={exec._id} className="py-3 px-1 space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {exec.executionStatus === 'completed' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
              )}
              <span className="font-semibold text-charcoal-900 dark:text-white">
                {exec.triggerEventSummary || 'Trigger event processed'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Badge
                variant={exec.executionStatus === 'completed' ? 'success' : 'danger'}
                size="sm"
              >
                {exec.executionStatus}
              </Badge>
              <span className="text-[10px] text-charcoal-400">
                {formatTimeAgo(exec.startedAt)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-charcoal-500 dark:text-slate-400 pl-6">
            <span>
              Actions executed:{' '}
              {exec.actionsExecuted?.map((a) => a.actionType).join(', ') || 'None'}
            </span>
            {exec.durationMs && <span>{exec.durationMs}ms</span>}
          </div>

          {exec.sanitizedError && (
            <div className="ml-6 p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px]">
              Error: {exec.sanitizedError}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

