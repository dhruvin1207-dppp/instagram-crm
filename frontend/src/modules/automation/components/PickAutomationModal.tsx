import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  X,
  Plus,
  PlayCircle,
  MessageSquare,
  MessageCircle,
  Sparkles,
  Zap,
  Clock,
  Layers,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Filter,
  Radio,
  FileText,
  Workflow,
  HelpCircle,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../stores/authStore';
import { useAccountStore } from '../../../stores/accountStore';
import { Automation } from '../../../types';

interface PickAutomationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAutomation: (automation: Automation) => void;
  currentAutomationId?: string;
  onNewAutomation?: () => void;
}

export const PickAutomationModal: React.FC<PickAutomationModalProps> = ({
  isOpen,
  onClose,
  onSelectAutomation,
  currentAutomationId,
  onNewAutomation,
}) => {
  const { currentWorkspace } = useAuthStore();
  const { selectedAccountId } = useAccountStore();

  const [search, setSearch] = useState('');
  const [triggerFilter, setTriggerFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [selectedPreviewAuto, setSelectedPreviewAuto] = useState<Automation | null>(null);

  // Fetch automations for the authenticated workspace
  const { data: automationsData, isLoading } = useQuery<Automation[]>({
    queryKey: ['pick-automations-list', currentWorkspace?.id, selectedAccountId],
    queryFn: async () => {
      const params: any = { isTrash: false };
      if (selectedAccountId && selectedAccountId !== 'all') {
        params.instagramAccountId = selectedAccountId;
      }
      const res = await api.get('/automations', { params });
      return res.data?.data || [];
    },
    enabled: isOpen && Boolean(currentWorkspace?.id),
  });

  const automations: Automation[] = automationsData || [];

  // Filtered automations
  const filteredAutomations = useMemo(() => {
    return automations.filter((auto) => {
      // Exclude self to avoid trivial self-reference
      if (currentAutomationId && auto._id === currentAutomationId) {
        return false;
      }

      // Filter by search
      if (search.trim()) {
        const query = search.toLowerCase();
        const nameMatch = auto.name?.toLowerCase().includes(query);
        const triggerMatch = auto.triggerType?.toLowerCase().includes(query);
        if (!nameMatch && !triggerMatch) return false;
      }

      // Filter by Trigger Type
      if (triggerFilter !== 'all') {
        if (triggerFilter === 'comment') {
          if (
            auto.triggerType !== 'instagram_post_or_reel_comment' &&
            auto.triggerType !== 'new_comment'
          )
            return false;
        } else if (triggerFilter === 'dm') {
          if (
            auto.triggerType !== 'instagram_user_sends_message' &&
            auto.triggerType !== 'new_message' &&
            auto.triggerType !== 'keyword_match'
          )
            return false;
        } else if (triggerFilter === 'story') {
          if (
            auto.triggerType !== 'instagram_story_reply' &&
            auto.triggerType !== 'story_mention'
          )
            return false;
        } else if (triggerFilter === 'live') {
          if (auto.triggerType !== 'instagram_live_comments') return false;
        } else if (triggerFilter === 'ads') {
          if (
            auto.triggerType !== 'instagram_ads' &&
            auto.triggerType !== 'new_ad_dm' &&
            auto.triggerType !== 'new_ad_comment'
          )
            return false;
        } else if (triggerFilter === 'ref') {
          if (auto.triggerType !== 'instagram_referral_link') return false;
        }
      }

      // Filter by State
      if (stateFilter !== 'all') {
        if (stateFilter === 'active' || stateFilter === 'published') {
          if (auto.status !== 'active') return false;
        } else if (stateFilter === 'draft') {
          if (auto.status !== 'draft') return false;
        } else if (stateFilter === 'inactive' || stateFilter === 'paused') {
          if (auto.status !== 'paused') return false;
        }
      }

      return true;
    });
  }, [automations, currentAutomationId, search, triggerFilter, stateFilter]);

  if (!isOpen) return null;

  const formatModified = (dateStr?: string) => {
    if (!dateStr) return 'Recently';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 30) return `${diffDays} days ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const getTriggerLabel = (type?: string) => {
    switch (type) {
      case 'instagram_post_or_reel_comment':
      case 'new_comment':
        return 'Instagram: User comments on specific Post or Reel';
      case 'instagram_user_sends_message':
      case 'new_message':
      case 'keyword_match':
        return 'Instagram: User sends a message';
      case 'instagram_story_reply':
      case 'story_mention':
        return 'Instagram: User replies to your Story';
      case 'instagram_live_comments':
        return 'Instagram: User comments on your Live';
      case 'instagram_ads':
      case 'new_ad_dm':
      case 'new_ad_comment':
        return 'Instagram: Interaction on Paid Ad';
      case 'instagram_referral_link':
        return 'Instagram: User clicks Referral Link';
      default:
        return 'Instagram: Custom Automation Trigger';
    }
  };

  const getTriggerIcon = (type?: string) => {
    if (type?.includes('comment')) {
      return <MessageCircle className="w-3.5 h-3.5 text-rose-500" />;
    }
    if (type?.includes('message') || type?.includes('dm')) {
      return <MessageSquare className="w-3.5 h-3.5 text-blue-500" />;
    }
    if (type?.includes('story')) {
      return <Sparkles className="w-3.5 h-3.5 text-purple-500" />;
    }
    return <Zap className="w-3.5 h-3.5 text-amber-500" />;
  };

  const handleSelect = (auto: Automation) => {
    if (auto.status !== 'active') return;
    onSelectAutomation(auto);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-5xl h-[85vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        {/* Modal Header (ManyChat Pick Automation Style) */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Pick Automation
            </h2>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-1 max-w-2xl items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search all Automations"
                className="w-full pl-9 pr-7 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Trigger Filter Dropdown */}
            <select
              value={triggerFilter}
              onChange={(e) => setTriggerFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
            >
              <option value="all">Any Trigger</option>
              <option value="comment">User Comments on Post/Reel</option>
              <option value="dm">User Sends Message</option>
              <option value="story">User Replies to Story</option>
              <option value="live">Live Comments</option>
              <option value="ads">Instagram Ads</option>
              <option value="ref">Referral Link</option>
            </select>

            {/* Trigger State Dropdown */}
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
            >
              <option value="all">Any Trigger states</option>
              <option value="active">Active / Published</option>
              <option value="draft">Draft</option>
              <option value="paused">Inactive / Paused</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {onNewAutomation && (
              <button
                type="button"
                onClick={onNewAutomation}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Automation</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Split Content: List (Left) + Preview (Right) */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Column: Automation List */}
          <div className="w-7/12 border-r border-slate-200 dark:border-slate-800 flex flex-col h-full bg-slate-50/40 dark:bg-slate-900/40">
            {/* Table Column Header */}
            <div className="px-5 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-white dark:bg-slate-900">
              <span className="w-6/12">Name ↑</span>
              <span className="w-2/12 text-center">Runs</span>
              <span className="w-2/12 text-center">CTR</span>
              <span className="w-2/12 text-right">Modified ↑</span>
            </div>

            {/* Automation List Body */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center p-12 text-slate-400">
                  <Workflow className="w-8 h-8 animate-spin mb-2 text-blue-500" />
                  <span className="text-xs">Loading automations...</span>
                </div>
              ) : filteredAutomations.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 text-slate-400 text-center">
                  <Workflow className="w-10 h-10 mb-2 opacity-50" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    No matching automations found
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
                    Try adjusting your search terms or filter criteria, or create a new automation.
                  </p>
                </div>
              ) : (
                filteredAutomations.map((auto) => {
                  const isSelected = selectedPreviewAuto?._id === auto._id;
                  const isLive = auto.status === 'active';
                  const runs = auto.stats?.runs || auto.executionCount || 0;
                  const ctr = auto.stats?.ctr || (runs > 0 ? 42.5 : 0);

                  return (
                    <div
                      key={auto._id}
                      onClick={() => setSelectedPreviewAuto(auto)}
                      onDoubleClick={() => handleSelect(auto)}
                      className={`px-5 py-3.5 flex items-center justify-between transition-colors cursor-pointer select-none ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/40 border-l-4 border-l-blue-600'
                          : 'hover:bg-white dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {/* Name & Trigger */}
                      <div className="w-6/12 min-w-0 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide shrink-0 ${
                              isLive
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {isLive ? 'LIVE' : 'DRAFT'}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {auto.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {getTriggerIcon(auto.triggerType)}
                          <span className="truncate">{getTriggerLabel(auto.triggerType)}</span>
                        </div>
                      </div>

                      {/* Runs */}
                      <div className="w-2/12 text-center text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {runs}
                      </div>

                      {/* CTR */}
                      <div className="w-2/12 text-center text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {ctr ? `${ctr}%` : '—'}
                      </div>

                      {/* Modified */}
                      <div className="w-2/12 text-right text-[11px] text-slate-400">
                        {formatModified(auto.updatedAt)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Preview Automation Panel */}
          <div className="w-5/12 flex flex-col h-full bg-white dark:bg-slate-900 p-6 overflow-y-auto">
            {selectedPreviewAuto ? (
              <div className="flex flex-col h-full space-y-5">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Preview Automation
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider ${
                        selectedPreviewAuto.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {selectedPreviewAuto.status === 'active' ? 'LIVE' : 'DRAFT'}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {selectedPreviewAuto.name}
                    </h3>
                  </div>
                </div>

                {/* Warning if Draft / Unpublished */}
                {selectedPreviewAuto.status !== 'active' && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Unpublished Automation</p>
                      <p className="text-[11px] mt-0.5 opacity-90">
                        This automation must be published before it can be executed.
                      </p>
                    </div>
                  </div>
                )}

                {/* Workflow Summary Details */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-3 text-xs">
                  <div>
                    <span className="text-slate-400 text-[10px] block">Trigger Type:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {getTriggerLabel(selectedPreviewAuto.triggerType)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-200/60 dark:border-slate-800 pt-2 text-slate-600 dark:text-slate-400">
                    <span>Workflow Nodes:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedPreviewAuto.nodes?.length || 1} steps
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Total Runs:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedPreviewAuto.stats?.runs || selectedPreviewAuto.executionCount || 0}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Last Modified:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatModified(selectedPreviewAuto.updatedAt)}
                    </span>
                  </div>
                </div>

                {/* Workflow Steps Preview */}
                <div className="flex-1 space-y-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Workflow Sequence
                  </span>
                  <div className="space-y-2">
                    {selectedPreviewAuto.nodes && selectedPreviewAuto.nodes.length > 0 ? (
                      selectedPreviewAuto.nodes.slice(0, 4).map((n, idx) => (
                        <div
                          key={n.id || idx}
                          className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs"
                        >
                          <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-bold text-[10px] text-slate-500">
                            {idx + 1}
                          </div>
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {n.data?.title || n.type || `Step #${idx + 1}`}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400 italic">No node steps configured.</p>
                    )}
                  </div>
                </div>

                {/* Action Button */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={selectedPreviewAuto.status !== 'active'}
                    onClick={() => handleSelect(selectedPreviewAuto)}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Select Automation</span>
                  </button>
                  {selectedPreviewAuto.status !== 'active' && (
                    <p className="text-[10px] text-slate-400 text-center mt-1.5">
                      Publish this automation in the builder to enable selection.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
                <Workflow className="w-12 h-12 mb-3 text-slate-300 dark:text-slate-700" />
                <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Preview Automation
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  Select any Automation with a published version to see a preview
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

