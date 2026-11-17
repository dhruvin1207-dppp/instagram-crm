import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  X,
  Search,
  Zap,
  Filter,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ArrowRight,
  GitBranch,
  Clock,
  ChevronRight,
  Layers,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { PickAutomationItem } from '../types';

interface PickAutomationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (automationId: string, automationName: string) => void;
  selectedAutomationId?: string;
  triggerConstraint?: string;
}

export const PickAutomationModal: React.FC<PickAutomationModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  selectedAutomationId,
  triggerConstraint,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [triggerFilter, setTriggerFilter] = useState<string>(triggerConstraint || 'all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [activeSelectedId, setActiveSelectedId] = useState<string | null>(selectedAutomationId || null);

  const { data: automations = [], isLoading } = useQuery<PickAutomationItem[]>({
    queryKey: ['basic-automation-pick-list', searchTerm, triggerFilter, statusFilter],
    queryFn: async () => {
      const res = await api.get('/basic-automations/pick-list', {
        params: {
          search: searchTerm,
          triggerFilter,
          statusFilter,
        },
      });
      return res.data?.data || [];
    },
    enabled: isOpen,
  });

  if (!isOpen) return null;

  const selectedAutomation = automations.find((a) => a.id === activeSelectedId);

  const handleConfirm = () => {
    if (selectedAutomation && selectedAutomation.isCompatible) {
      onSelect(selectedAutomation.id, selectedAutomation.name);
      onClose();
    }
  };

  const formatTriggerLabel = (type: string) => {
    const t = (type || '').toLowerCase();
    if (t.includes('comment')) return 'Instagram Comment';
    if (t.includes('story')) return 'Story Mention';
    if (t.includes('message') || t.includes('dm')) return 'Instagram Direct Message';
    return type || 'Custom Trigger';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-5 h-5 text-blue-600" />
              <span>Pick Automation</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a published automation workflow to trigger from this basic automation.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by automation name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={triggerFilter}
              onChange={(e) => setTriggerFilter(e.target.value)}
              className="text-xs px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">Any Trigger</option>
              <option value="instagram_dm">Instagram DM</option>
              <option value="instagram_comment">Instagram Comment</option>
              <option value="story_mention">Story Mention</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">Any Trigger States</option>
              <option value="active">Active (Published)</option>
              <option value="draft">Draft</option>
              <option value="paused">Paused</option>
            </select>
          </div>
        </div>

        {/* Content split into Left Table + Right Preview */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[380px]">
          {/* Table List (7 cols) */}
          <div className="md:col-span-7 border-r border-slate-200 dark:border-slate-800 overflow-y-auto">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading automations...</div>
            ) : automations.length === 0 ? (
              <div className="p-12 text-center">
                <Layers className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No automations found
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Try adjusting your search or trigger filter.
                </p>
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/30 dark:bg-slate-900/30">
                    <th className="py-2.5 px-4 font-semibold">Name</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Runs</th>
                    <th className="py-2.5 px-3 font-semibold text-right">CTR</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Modified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {automations.map((auto) => {
                    const isSelected = activeSelectedId === auto.id;
                    const isCompatible = auto.isCompatible;

                    return (
                      <tr
                        key={auto.id}
                        onClick={() => setActiveSelectedId(auto.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50/80 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100 font-medium'
                            : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                        } ${!isCompatible ? 'opacity-70' : ''}`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                              }`}
                            >
                              <GitBranch className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                <span>{auto.name}</span>
                                {!isCompatible && (
                                  <span
                                    title={auto.compatibilityNote}
                                    className="px-1.5 py-0.2 text-[9px] font-medium bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded"
                                  >
                                    Draft
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {formatTriggerLabel(auto.triggerType)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-medium text-slate-600 dark:text-slate-400 text-xs">
                          {auto.runs.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-medium text-slate-600 dark:text-slate-400 text-xs">
                          {auto.ctr > 0 ? `${auto.ctr}%` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right text-[11px] text-slate-400 whitespace-nowrap">
                          {new Date(auto.updatedAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Right Preview Pane (5 cols) */}
          <div className="md:col-span-5 bg-slate-50/40 dark:bg-slate-900/30 p-5 flex flex-col justify-between overflow-y-auto">
            {selectedAutomation ? (
              <div className="space-y-4">
                {/* Header info */}
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        selectedAutomation.status === 'active'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          selectedAutomation.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                      <span>{selectedAutomation.status === 'active' ? 'Published' : selectedAutomation.status}</span>
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {selectedAutomation.name}
                  </h3>
                </div>

                {/* Compatibility Warning if Draft */}
                {!selectedAutomation.isCompatible && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      This automation is currently in <strong>Draft</strong>. Only active/published
                      automations can be triggered. Please publish it first in the Automation Builder.
                    </span>
                  </div>
                )}

                {/* Trigger Card */}
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 shadow-sm space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Trigger Configuration
                  </p>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-blue-500" />
                    <span>{formatTriggerLabel(selectedAutomation.triggerType)}</span>
                  </p>
                </div>

                {/* Steps & Nodes info */}
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 shadow-sm space-y-2">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Workflow Steps
                  </p>
                  <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-1">
                      <GitBranch className="w-3.5 h-3.5 text-slate-400" />
                      <span>{selectedAutomation.nodesCount} node(s) connected</span>
                    </div>
                  </div>

                  {selectedAutomation.firstMessagePreview && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">
                        First Message Preview
                      </p>
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-slate-800 line-clamp-3 italic">
                        "{selectedAutomation.firstMessagePreview}"
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <Layers className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Select an automation
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Click on an automation from the list to view its trigger details and message preview.
                </p>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 mt-4">
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                disabled={!selectedAutomation || !selectedAutomation.isCompatible}
                onClick={handleConfirm}
                className={`px-5 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all ${
                  selectedAutomation && selectedAutomation.isCompatible
                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                <span>Select Automation</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
