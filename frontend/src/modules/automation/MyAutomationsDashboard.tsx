import React, { useState } from 'react';
import {
  Search,
  Plus,
  Folder as FolderIcon,
  Trash2,
  LayoutGrid,
  List,
  MoreVertical,
  ChevronDown,
  MessageCircle,
  MessageSquare,
  Video,
  Radio,
  Zap,
  Copy,
  Edit2,
  Power,
  RotateCcw,
  CheckCircle2,
  FolderInput,
} from 'lucide-react';
import { Automation, AutomationFolder } from '../../types';
import { formatTimeAgo } from '../../lib/utils';
import { api } from '../../lib/api';

interface MyAutomationsDashboardProps {
  automations: Automation[];
  folders: AutomationFolder[];
  selectedFolderId: string;
  onSelectFolder: (folderId: string) => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  triggerFilter: string;
  onTriggerFilterChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  viewMode: 'list' | 'grid';
  onToggleViewMode: () => void;
  onOpenNewAutomation: () => void;
  onOpenAutomation: (auto: Automation) => void;
  onRefresh: () => void;
  isTrashView: boolean;
  onToggleTrashView: () => void;
  isLoading?: boolean;
}

export const MyAutomationsDashboard: React.FC<MyAutomationsDashboardProps> = ({
  automations,
  folders,
  selectedFolderId,
  onSelectFolder,
  searchTerm,
  onSearchChange,
  triggerFilter,
  onTriggerFilterChange,
  statusFilter,
  onStatusFilterChange,
  viewMode,
  onToggleViewMode,
  onOpenNewAutomation,
  onOpenAutomation,
  onRefresh,
  isTrashView,
  onToggleTrashView,
  isLoading = false,
}) => {
  // New folder dialog
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);

  // Active dropdown menu for an automation row
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  // Rename dialog
  const [renameTarget, setRenameTarget] = useState<Automation | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Move to folder dialog
  const [moveTarget, setMoveTarget] = useState<Automation | null>(null);

  // Checkbox selections
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || isCreatingFolder) return;
    try {
      setIsCreatingFolder(true);
      await api.post('/automations/folders', { name: newFolderName.trim() });
      setNewFolderName('');
      setNewFolderOpen(false);
      onRefresh();
    } catch (err) {
      console.error('Failed to create folder:', err);
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const handleDuplicate = async (auto: Automation) => {
    try {
      await api.post(`/automations/${auto._id}/duplicate`);
      onRefresh();
      setMenuOpenId(null);
    } catch (err) {
      console.error('Failed to duplicate automation:', err);
    }
  };

  const handleToggleStatus = async (auto: Automation) => {
    try {
      await api.post(`/automations/${auto._id}/toggle`);
      onRefresh();
      setMenuOpenId(null);
    } catch (err) {
      console.error('Failed to toggle automation status:', err);
    }
  };

  const handleDelete = async (auto: Automation, permanent = false) => {
    if (permanent && !window.confirm('Permanently delete this automation? This cannot be undone.')) {
      return;
    }
    try {
      await api.delete(`/automations/${auto._id}?permanent=${permanent}`);
      onRefresh();
      setMenuOpenId(null);
    } catch (err) {
      console.error('Failed to delete automation:', err);
    }
  };

  const handleRestore = async (auto: Automation) => {
    try {
      await api.post(`/automations/${auto._id}/restore`);
      onRefresh();
      setMenuOpenId(null);
    } catch (err) {
      console.error('Failed to restore automation:', err);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    try {
      await api.patch(`/automations/${renameTarget._id}`, { name: renameValue.trim() });
      setRenameTarget(null);
      onRefresh();
    } catch (err) {
      console.error('Failed to rename automation:', err);
    }
  };

  const handleMoveToFolder = async (folderId: string | null) => {
    if (!moveTarget) return;
    try {
      await api.patch(`/automations/${moveTarget._id}`, { folderId });
      setMoveTarget(null);
      onRefresh();
    } catch (err) {
      console.error('Failed to move automation to folder:', err);
    }
  };

  const getTriggerIcon = (type?: string) => {
    if (!type) return <Zap className="w-3 h-3 text-amber-500" />;
    if (type.includes('comment') || type.includes('reel') || type.includes('post')) {
      return <MessageCircle className="w-3 h-3 text-rose-500" />;
    }
    if (type.includes('DM') || type.includes('message')) {
      return <MessageSquare className="w-3 h-3 text-blue-500" />;
    }
    if (type.includes('story')) {
      return <Video className="w-3 h-3 text-purple-500" />;
    }
    if (type.includes('live')) {
      return <Radio className="w-3 h-3 text-red-500" />;
    }
    return <Zap className="w-3 h-3 text-amber-500" />;
  };

  return (
    <div className="flex-1 p-6 space-y-5 overflow-y-auto max-w-7xl select-none">
      {/* 1. Header with Title & + New Automation Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isTrashView ? 'Trash' : 'My Automations'}
          </h1>
          {isTrashView && (
            <p className="text-xs text-slate-400 mt-0.5">
              Automations moved to trash can be restored or permanently removed.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isTrashView ? (
            <button
              onClick={onToggleTrashView}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-colors"
            >
              Back to My Automations
            </button>
          ) : (
            <button
              onClick={onOpenNewAutomation}
              className="px-5 py-2.5 bg-[#0090FF] hover:bg-[#0080E6] text-white font-bold rounded-xl text-xs shadow-md shadow-blue-500/25 flex items-center gap-1.5 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>New Automation</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Search Input */}
        <div className="relative min-w-[240px] flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search all Automations"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
          />
        </div>

        {/* Any Trigger Dropdown */}
        <div className="relative">
          <select
            value={triggerFilter}
            onChange={(e) => onTriggerFilterChange(e.target.value)}
            className="appearance-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 pr-8 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500 shadow-2xs font-medium cursor-pointer"
          >
            <option value="all">Any Trigger</option>
            <option value="new_comment">Post or Reel comment</option>
            <option value="new_message">DM / Direct Message</option>
            <option value="story_mention">Story reply or mention</option>
            <option value="keyword_match">Keyword match</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Any Trigger States Dropdown */}
        <div className="relative">
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="appearance-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 pr-8 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500 shadow-2xs font-medium cursor-pointer"
          >
            <option value="all">Any Trigger states</option>
            <option value="active">Live</option>
            <option value="draft">Draft</option>
            <option value="paused">Stopped</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 3. Folder Row & View Options */}
      <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800/80">
        {/* Folder pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => onSelectFolder('all')}
            className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
              selectedFolderId === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
            }`}
          >
            <span>All</span>
          </button>

          {folders.map((f) => (
            <button
              key={f._id}
              onClick={() => onSelectFolder(f._id)}
              className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
                selectedFolderId === f._id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
              }`}
            >
              <FolderIcon className="w-3.5 h-3.5 text-blue-500" />
              <span>{f.name}</span>
            </button>
          ))}

          {/* + New Folder button */}
          <button
            onClick={() => setNewFolderOpen(true)}
            className="py-1.5 px-3 rounded-lg text-xs font-semibold border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Folder</span>
          </button>
        </div>

        {/* Right tools: Trash & View Toggle */}
        <div className="flex items-center gap-3 shrink-0 text-xs">
          <button
            onClick={onToggleTrashView}
            className={`flex items-center gap-1 font-semibold transition-colors ${
              isTrashView
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Trash</span>
          </button>

          <button
            onClick={onToggleViewMode}
            className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
          >
            {viewMode === 'list' ? (
              <>
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>View as grid</span>
              </>
            ) : (
              <>
                <List className="w-3.5 h-3.5" />
                <span>View as list</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4. Automations List or Grid */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 shadow-subtle">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
          <span className="text-xs font-semibold text-slate-400">Loading automations...</span>
        </div>
      ) : automations.length === 0 ? (
        <div className="py-20 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 shadow-subtle">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 mx-auto mb-3">
            <Zap className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {isTrashView ? 'Trash is empty' : 'No automations found'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            {isTrashView
              ? 'No deleted automations currently in trash.'
              : 'Create your first Instagram automation to automatically send links, reply to comments, and nurture leads.'}
          </p>
          {!isTrashView && (
            <button
              onClick={onOpenNewAutomation}
              className="mt-4 px-4 py-2 bg-[#0090FF] hover:bg-[#0080E6] text-white font-bold rounded-xl text-xs shadow-md shadow-blue-500/20 inline-flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>+ New Automation</span>
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        /* ManyChat Table Layout */
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-subtle overflow-hidden">
          {/* Table Header */}
          <div className="grid grid-cols-12 px-5 py-3 border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-800/40">
            <div className="col-span-6 flex items-center gap-3">
              <input
                type="checkbox"
                checked={selectedIds.length === automations.length && automations.length > 0}
                onChange={(e) => {
                  if (e.target.checked) setSelectedIds(automations.map((a) => a._id));
                  else setSelectedIds([]);
                }}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
              />
              <span>Name ↕</span>
            </div>
            <div className="col-span-2 text-right">Runs</div>
            <div className="col-span-2 text-right">CTR</div>
            <div className="col-span-2 text-right">Modified ↕</div>
          </div>

          {/* Table Rows */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {automations.map((auto) => {
              const runs = auto.stats?.runs || auto.executionCount || 0;
              const ctr = auto.stats?.ctr || (runs > 0 ? 100 : 0);
              const triggerDesc =
                auto.triggerType === 'new_comment'
                  ? 'User comments on specific Post or Reel'
                  : auto.triggerType === 'new_message'
                  ? 'User sends a DM'
                  : auto.triggerType === 'story_mention'
                  ? 'User replies to a Story'
                  : 'Keyword match';

              return (
                <div
                  key={auto._id}
                  className="grid grid-cols-12 px-5 py-3.5 items-center hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors group relative"
                >
                  {/* Name, Status, Trigger */}
                  <div className="col-span-6 flex items-start gap-3 min-w-0 pr-4">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(auto._id)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedIds((prev) => [...prev, auto._id]);
                        else setSelectedIds((prev) => prev.filter((id) => id !== auto._id));
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5 mt-1 shrink-0"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        {/* Status Badge (ManyChat Style) */}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase shrink-0 ${
                            auto.status === 'active'
                              ? 'bg-[#E54D2E] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {auto.status === 'active'
                            ? '● LIVE'
                            : auto.status === 'paused'
                            ? 'STOPPED'
                            : 'DRAFT'}
                        </span>

                        <span
                          onClick={() => onOpenAutomation(auto)}
                          className="text-xs font-bold text-slate-900 dark:text-white truncate cursor-pointer hover:text-blue-600 transition-colors"
                        >
                          {auto.name}
                        </span>
                      </div>

                      {/* Trigger Subtitle */}
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="w-4 h-4 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 flex items-center justify-center shrink-0">
                          {getTriggerIcon(auto.triggerType)}
                        </div>
                        <span className="truncate">{triggerDesc}</span>
                      </div>
                    </div>
                  </div>

                  {/* Runs */}
                  <div className="col-span-2 text-right text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {runs}
                  </div>

                  {/* CTR */}
                  <div className="col-span-2 text-right text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {ctr}%
                  </div>

                  {/* Modified & Menu */}
                  <div className="col-span-2 flex items-center justify-end gap-2 text-right">
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {formatTimeAgo(auto.updatedAt)}
                    </span>

                    {/* Three-dot menu */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpenId(menuOpenId === auto._id ? null : auto._id);
                        }}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {menuOpenId === auto._id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-8 z-30 w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1 text-xs text-left animate-in fade-in zoom-in-95 duration-100"
                        >
                          {isTrashView ? (
                            <>
                              <button
                                onClick={() => handleRestore(auto)}
                                className="w-full px-3 py-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2 font-medium"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Restore</span>
                              </button>
                              <button
                                onClick={() => handleDelete(auto, true)}
                                className="w-full px-3 py-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 font-medium"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete Forever</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => {
                                  onOpenAutomation(auto);
                                  setMenuOpenId(null);
                                }}
                                className="w-full px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 font-medium"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>Open / Edit</span>
                              </button>
                              <button
                                onClick={() => {
                                  setRenameTarget(auto);
                                  setRenameValue(auto.name);
                                  setMenuOpenId(null);
                                }}
                                className="w-full px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 font-medium"
                              >
                                <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                                <span>Rename</span>
                              </button>
                              <button
                                onClick={() => handleDuplicate(auto)}
                                className="w-full px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 font-medium"
                              >
                                <Copy className="w-3.5 h-3.5 text-slate-400" />
                                <span>Duplicate</span>
                              </button>
                              <button
                                onClick={() => handleToggleStatus(auto)}
                                className="w-full px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 font-medium"
                              >
                                <Power className="w-3.5 h-3.5 text-slate-400" />
                                <span>{auto.status === 'active' ? 'Stop' : 'Set Live'}</span>
                              </button>
                              <button
                                onClick={() => {
                                  setMoveTarget(auto);
                                  setMenuOpenId(null);
                                }}
                                className="w-full px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 font-medium"
                              >
                                <FolderInput className="w-3.5 h-3.5 text-slate-400" />
                                <span>Move to folder</span>
                              </button>
                              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                              <button
                                onClick={() => handleDelete(auto, false)}
                                className="w-full px-3 py-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 font-medium"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Move to Trash</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Grid Layout */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {automations.map((auto) => {
            const runs = auto.stats?.runs || auto.executionCount || 0;
            const ctr = auto.stats?.ctr || (runs > 0 ? 100 : 0);

            return (
              <div
                key={auto._id}
                onClick={() => onOpenAutomation(auto)}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-subtle hover:shadow-md hover:border-blue-400 dark:hover:border-blue-600 transition-all cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${
                        auto.status === 'active'
                          ? 'bg-[#E54D2E] text-white'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {auto.status === 'active' ? '● LIVE' : auto.status === 'paused' ? 'STOPPED' : 'DRAFT'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatTimeAgo(auto.updatedAt)}
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors line-clamp-1 mb-2">
                    {auto.name}
                  </h4>

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-4">
                    <div className="w-4 h-4 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 flex items-center justify-center shrink-0">
                      {getTriggerIcon(auto.triggerType)}
                    </div>
                    <span className="truncate">{auto.triggerType}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <span>Runs: {runs}</span>
                  <span>CTR: {ctr}%</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Folder Modal */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleCreateFolder}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Create New Folder</h3>
            <input
              type="text"
              placeholder="e.g. Sales Funnel, Black Friday"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              autoFocus
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newFolderName.trim() || isCreatingFolder}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleRenameSubmit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Rename Automation</h3>
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              autoFocus
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!renameValue.trim()}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move to Folder Modal */}
      {moveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Move to Folder</h3>
            <p className="text-xs text-slate-400">Select a folder for "{moveTarget.name}":</p>

            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              <button
                type="button"
                onClick={() => handleMoveToFolder(null)}
                className="w-full text-left p-2 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
              >
                None (Root)
              </button>
              {folders.map((f) => (
                <button
                  key={f._id}
                  type="button"
                  onClick={() => handleMoveToFolder(f._id)}
                  className="w-full text-left p-2 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium flex items-center gap-2"
                >
                  <FolderIcon className="w-3.5 h-3.5 text-blue-500" />
                  <span>{f.name}</span>
                </button>
              ))}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setMoveTarget(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

