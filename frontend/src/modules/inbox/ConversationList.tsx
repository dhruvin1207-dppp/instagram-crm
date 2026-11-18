import React, { useState } from 'react';
import { Search, Filter, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { Conversation, ConversationStatus } from '../../types';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatTimeAgo, cn } from '../../lib/utils';

export interface ConversationListProps {
  conversations: Conversation[];
  selectedConversationId: string | null;
  onSelect: (conversation: Conversation) => void;
  isLoading: boolean;
  filterStatus: string;
  onFilterChange: (status: string) => void;
  searchTerm: string;
  onSearchChange: (search: string) => void;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  selectedConversationId,
  onSelect,
  isLoading,
  filterStatus,
  onFilterChange,
  searchTerm,
  onSearchChange,
}) => {
  const filterTabs = [
    { id: 'all', label: 'All' },
    { id: 'my_leads', label: 'My Leads' },
    { id: 'unassigned', label: 'Unassigned' },
    { id: 'follow_up', label: 'Follow-Ups' },
    { id: 'unread', label: 'Unread' },
    { id: 'open', label: 'Open' },
    { id: 'resolved', label: 'Resolved' },
  ];

  return (
    <div className="flex flex-col h-full border-r border-charcoal-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 select-none">
      {/* Top Header & Search */}
      <div className="p-3.5 border-b border-charcoal-100 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-charcoal-900 dark:text-white tracking-tight">
            Instagram Inbox
          </h2>
          <span className="text-xs font-semibold text-charcoal-400">
            {conversations.length} threads
          </span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-charcoal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by username or message..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 text-charcoal-800 dark:text-white rounded-xl pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink transition-colors"
          />
        </div>

        {/* Status Pill Filters */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onFilterChange(tab.id)}
              className={cn(
                'px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap',
                filterStatus === tab.id
                  ? 'bg-charcoal-900 text-white dark:bg-white dark:text-charcoal-900'
                  : 'text-charcoal-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-800'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Thread List */}
      <div className="flex-1 overflow-y-auto divide-y divide-charcoal-100 dark:divide-slate-800/80">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-xs font-semibold text-charcoal-700 dark:text-slate-300">
              No conversations found
            </p>
            <p className="text-[11px] text-charcoal-400 mt-1">
              Try adjusting your filter or search keywords.
            </p>
          </div>
        ) : (
          conversations.map((conv, idx) => {
            const isSelected = selectedConversationId === conv._id;
            const contact = conv.contactId;
            const convKey = conv._id || (conv as any).id || `conv-${idx}`;

            return (
              <div
                key={convKey}
                onClick={() => onSelect(conv)}
                className={cn(
                  'flex items-start gap-3 p-3.5 transition-all cursor-pointer relative group',
                  isSelected
                    ? 'bg-gray-50 dark:bg-slate-800/80 border-l-4 border-brand-pink pl-2.5'
                    : 'hover:bg-gray-50/60 dark:hover:bg-slate-800/40'
                )}
              >
                {/* Avatar with optional unread ping */}
                <div className="relative shrink-0">
                  <Avatar
                    src={contact?.profilePictureUrl}
                    name={contact?.username || 'User'}
                    username={contact?.username}
                    size="md"
                    withGradientRing={conv.unreadCount > 0}
                  />
                  {conv.unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-brand-pink rounded-full border-2 border-white dark:border-slate-900" />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span
                      className={cn(
                        'text-xs font-semibold truncate',
                        conv.unreadCount > 0
                          ? 'text-charcoal-900 dark:text-white font-bold'
                          : 'text-charcoal-800 dark:text-slate-200'
                      )}
                    >
                      @{contact?.username || 'instagram_user'}
                    </span>
                    <span className="text-[10px] text-charcoal-400 shrink-0">
                      {formatTimeAgo(conv.lastMessageAt)}
                    </span>
                  </div>

                  <p
                    className={cn(
                      'text-xs truncate max-w-[210px]',
                      conv.unreadCount > 0
                        ? 'text-charcoal-900 dark:text-white font-medium'
                        : 'text-charcoal-500 dark:text-slate-400'
                    )}
                  >
                    {conv.lastMessageSender === 'user' && (
                      <span className="text-charcoal-400 mr-1">You:</span>
                    )}
                    {conv.lastMessagePreview || 'New message'}
                  </p>

                  {/* Footnote details */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="text-[10px] font-medium text-charcoal-400 truncate max-w-[120px]">
                      via @{conv.instagramAccountId?.username}
                    </span>
                    {conv.assignedTo && (
                      <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-charcoal-600 dark:text-slate-300 px-1.5 py-0.5 rounded font-medium truncate max-w-[95px]">
                        👤 {conv.assignedTo.name}
                      </span>
                    )}
                    {conv.followUpDate && conv.followUpStatus !== 'completed' && (
                      new Date(conv.followUpDate) < new Date() ? (
                        <span className="text-[10px] text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5 text-rose-600" /> Overdue
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-700 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5 text-amber-600" /> Follow-up
                        </span>
                      )
                    )}
                    {conv.status === 'resolved' && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Resolved
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

