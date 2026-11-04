import React from 'react';
import { Search, Filter, X, RefreshCw } from 'lucide-react';

interface AdsResponseFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  campaignId: string;
  onCampaignChange: (value: string) => void;
  adId: string;
  onAdChange: (value: string) => void;
  leadStatus: string;
  onLeadStatusChange: (value: string) => void;
  readStatus: 'all' | 'read' | 'unread';
  onReadStatusChange: (value: 'all' | 'read' | 'unread') => void;
  campaigns: Array<{ id: string; name: string }>;
  ads: Array<{ id: string; name: string; campaignId: string }>;
  onClearFilters: () => void;
  hasActiveFilters: boolean;
}

export const AdsResponseFilters: React.FC<AdsResponseFiltersProps> = ({
  search,
  onSearchChange,
  campaignId,
  onCampaignChange,
  adId,
  onAdChange,
  leadStatus,
  onLeadStatusChange,
  readStatus,
  onReadStatusChange,
  campaigns,
  ads,
  onClearFilters,
  hasActiveFilters,
}) => {
  const filteredAds = campaignId && campaignId !== 'all'
    ? ads.filter((a) => a.campaignId === campaignId)
    : ads;

  return (
    <div className="space-y-2">
      {/* Search Bar */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by username, customer, text, or ad..."
          className="w-full pl-8.5 pr-8 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Dropdown Filters Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Campaign Filter */}
        <select
          value={campaignId}
          onChange={(e) => onCampaignChange(e.target.value)}
          className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[150px] truncate"
        >
          <option value="all">All Campaigns</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        {/* Ad Filter */}
        <select
          value={adId}
          onChange={(e) => onAdChange(e.target.value)}
          className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[140px] truncate"
        >
          <option value="all">All Ads</option>
          {filteredAds.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>

        {/* Lead Status Filter */}
        <select
          value={leadStatus}
          onChange={(e) => onLeadStatusChange(e.target.value)}
          className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="all">All Statuses</option>
          <option value="new">New</option>
          <option value="unread">Unread</option>
          <option value="replied">Replied</option>
          <option value="interested">Interested</option>
          <option value="qualified">Qualified</option>
          <option value="converted">Converted</option>
          <option value="lost">Lost</option>
        </select>

        {/* Read / Unread Status */}
        <select
          value={readStatus}
          onChange={(e) => onReadStatusChange(e.target.value as any)}
          className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="all">All Read States</option>
          <option value="unread">Unread Only</option>
          <option value="read">Read Only</option>
        </select>

        {/* Clear Filters */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  );
};

