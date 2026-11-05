import React from 'react';
import {
  Inbox,
  MessageSquare,
  MessageCircle,
  Clock,
  Sparkles,
  HelpCircle,
} from 'lucide-react';

export type CategoryTab =
  | 'all'
  | 'ad_dm'
  | 'ad_comment'
  | 'private_reply_eligible'
  | 'story_interactions'
  | 'unverified';

interface AdsResponseTabsProps {
  activeTab: CategoryTab;
  onChangeTab: (tab: CategoryTab) => void;
}

export const AdsResponseTabs: React.FC<AdsResponseTabsProps> = ({
  activeTab,
  onChangeTab,
}) => {
  const tabs = [
    { id: 'all' as CategoryTab, label: 'All Responses', icon: Inbox },
    { id: 'ad_dm' as CategoryTab, label: 'Ad DMs', icon: MessageSquare },
    { id: 'ad_comment' as CategoryTab, label: 'Ad Comments', icon: MessageCircle },
    { id: 'private_reply_eligible' as CategoryTab, label: 'Private Reply Eligible', icon: Clock },
    { id: 'story_interactions' as CategoryTab, label: 'Story Interactions', icon: Sparkles },
    { id: 'unverified' as CategoryTab, label: 'Unverified Interactions', icon: HelpCircle },
  ];

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800 scrollbar-none select-none">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              isActive
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <Icon className="w-3.5 h-3.5 stroke-[2]" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
};

