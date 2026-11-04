import React from 'react';
import { Workflow, Play, Pause, ChevronRight, Zap, Clock } from 'lucide-react';
import { Automation } from '../../types';
import { Card } from '../../components/ui/Card';
import { Switch } from '../../components/ui/Switch';
import { AutomationStatusBadge } from './AutomationStatusBadge';
import { formatTimeAgo } from '../../lib/utils';

export interface AutomationCardProps {
  automation: Automation;
  onToggle: (automation: Automation) => void;
  onSelect: (automation: Automation) => void;
}

export const AutomationCard: React.FC<AutomationCardProps> = ({
  automation,
  onToggle,
  onSelect,
}) => {
  const triggerLabels: Record<string, string> = {
    new_message: 'Trigger: New Instagram Message',
    new_comment: 'Trigger: New Post / Reel Comment',
    keyword_match: 'Trigger: Keyword Match',
    story_mention: 'Trigger: Story Mention',
    manual_trigger: 'Trigger: Manual Trigger',
  };

  return (
    <Card
      hoverEffect
      className="flex flex-col justify-between space-y-4 cursor-pointer group"
      onClick={() => onSelect(automation)}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-pink-50 dark:bg-pink-950/40 text-brand-pink flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-charcoal-900 dark:text-white group-hover:text-brand-pink transition-colors">
                {automation.name}
              </h3>
              <span className="text-[10px] text-charcoal-400">
                {automation.instagramAccountId
                  ? `@${automation.instagramAccountId.username}`
                  : 'All Accounts in Workspace'}
              </span>
            </div>
          </div>

          <div onClick={(e) => e.stopPropagation()}>
            <Switch
              checked={automation.status === 'active'}
              onChange={() => onToggle(automation)}
            />
          </div>
        </div>

        {automation.description && (
          <p className="text-xs text-charcoal-500 dark:text-slate-400 line-clamp-2 mb-3">
            {automation.description}
          </p>
        )}

        <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-charcoal-100 dark:border-slate-800 text-[11px] space-y-1">
          <div className="flex items-center justify-between font-semibold text-charcoal-700 dark:text-slate-300">
            <span>{triggerLabels[automation.triggerType] || automation.triggerType}</span>
            <span className="text-charcoal-400">
              {automation.actions?.length || 0} configured action(s)
            </span>
          </div>

          {automation.triggerConfiguration?.keywords &&
            automation.triggerConfiguration.keywords.length > 0 && (
              <div className="text-charcoal-400 text-[10px] truncate">
                Keywords:{' '}
                <span className="font-mono text-brand-pink">
                  {automation.triggerConfiguration.keywords.join(', ')}
                </span>
              </div>
            )}
        </div>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-charcoal-100 dark:border-slate-800 text-[11px] text-charcoal-400">
        <div className="flex items-center gap-2">
          <AutomationStatusBadge status={automation.status} />
          <span>{automation.executionCount || 0} runs</span>
        </div>

        <div className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>
            {automation.lastExecutedAt
              ? `Run ${formatTimeAgo(automation.lastExecutedAt)}`
              : 'Never executed'}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-charcoal-400 ml-1 group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>
    </Card>
  );
};

