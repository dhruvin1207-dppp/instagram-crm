import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  MoreVertical,
  GitCommit,
  Edit2,
  Copy,
  Trash2,
  ExternalLink,
  X,
  Layers,
  ArrowRight,
  Sparkles,
  Play,
  Pause,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Sequence } from './types';
import { SequenceDetailPage } from './SequenceDetailPage';
import { useAuthStore } from '../../stores/authStore';
import { Automation } from '../../types';

interface SequencesDashboardProps {
  onEditWorkflow: (automation: Automation) => void;
}

export const SequencesDashboard: React.FC<SequencesDashboardProps> = ({ onEditWorkflow }) => {
  const queryClient = useQueryClient();
  const { currentWorkspace } = useAuthStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSequence, setSelectedSequence] = useState<Sequence | null>(null);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newSeqName, setNewSeqName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const [renameTarget, setRenameTarget] = useState<Sequence | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Dropdown tracking
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Fetch sequences
  const { data: sequences = [], isLoading, refetch } = useQuery<Sequence[]>({
    queryKey: ['sequences', currentWorkspace?.id, searchTerm],
    queryFn: async () => {
      const res = await api.get('/sequences', {
        params: { search: searchTerm },
      });
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  // Handle Create Sequence
  const handleCreate = async () => {
    if (!newSeqName.trim()) return;
    setIsCreating(true);
    try {
      const res = await api.post('/sequences', { name: newSeqName.trim() });
      const created = res.data?.data;
      setIsCreateModalOpen(false);
      setNewSeqName('');
      refetch();
      if (created) {
        setSelectedSequence(created);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create sequence');
    } finally {
      setIsCreating(false);
    }
  };

  // Handle Rename Sequence
  const handleRename = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    try {
      await api.put(`/sequences/${renameTarget._id}`, { name: renameValue.trim() });
      setRenameTarget(null);
      refetch();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to rename sequence');
    }
  };

  // Handle Toggle Sequence Status (Active / Paused)
  const handleToggleSequence = async (seq: Sequence) => {
    try {
      const newStatus = seq.status === 'active' ? 'paused' : 'active';
      await api.post(`/sequences/${seq._id}/toggle`, { status: newStatus });
      refetch();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to toggle sequence status');
    }
  };

  // Handle Duplicate Sequence
  const handleDuplicate = async (seq: Sequence) => {
    setOpenDropdownId(null);
    try {
      await api.post(`/sequences/${seq._id}/duplicate`);
      refetch();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to duplicate sequence');
    }
  };

  // Handle Delete Sequence
  const handleDelete = async (seq: Sequence) => {
    setOpenDropdownId(null);
    if (!confirm(`Are you sure you want to delete the sequence "${seq.name}"? This will cancel any pending scheduled messages for this sequence.`)) {
      return;
    }
    try {
      await api.delete(`/sequences/${seq._id}`);
      refetch();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete sequence');
    }
  };

  // If viewing details of a specific sequence
  if (selectedSequence) {
    return (
      <SequenceDetailPage
        sequence={selectedSequence}
        onBack={() => {
          setSelectedSequence(null);
          refetch();
        }}
        onEditWorkflow={onEditWorkflow}
      />
    );
  }

  return (
    <div
      onClick={() => setOpenDropdownId(null)}
      className="flex-1 p-8 overflow-y-auto bg-slate-50/50 dark:bg-slate-950"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Header matching Screenshot 1 */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Sequences</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Time-released drip messaging sequences to nurture Instagram leads with scheduled follow-ups.
            </p>
          </div>

          <button
            onClick={() => {
              setNewSeqName('');
              setIsCreateModalOpen(true);
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New Sequence</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search sequences by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        {/* Sequences Table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-visible">
          {isLoading ? (
            <div className="p-12 text-center text-xs text-slate-400">Loading sequences...</div>
          ) : sequences.length === 0 ? (
            <div className="p-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-purple-600 mx-auto">
                <GitCommit className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                No sequences created yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Create your first automated follow-up sequence to deliver scheduled messages to contacts.
              </p>
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Create Sequence</span>
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/50">
                  <th className="py-3 px-6 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold text-center w-28">Status</th>
                  <th className="py-3 px-4 font-semibold text-center w-28">Subscribers</th>
                  <th className="py-3 px-4 font-semibold text-center w-24">Messages</th>
                  <th className="py-3 px-4 font-semibold text-center w-24">Open Rate</th>
                  <th className="py-3 px-4 font-semibold text-center w-24">CTR</th>
                  <th className="py-3 px-6 font-semibold text-right w-16"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sequences.map((seq) => (
                  <tr
                    key={seq._id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors group"
                  >
                    <td className="py-4 px-6">
                      <button
                        onClick={() => setSelectedSequence(seq)}
                        className="text-xs font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 text-left transition-colors flex items-center gap-2"
                      >
                        <GitCommit className="w-4 h-4 text-purple-500 shrink-0" />
                        <span className="truncate max-w-md">{seq.name}</span>
                      </button>
                    </td>

                    <td className="py-4 px-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleSequence(seq);
                          }}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            seq.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                          }`}
                          title={seq.status === 'active' ? 'Active (Click to Pause)' : 'Paused (Click to Activate)'}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              seq.status === 'active' ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                        <span
                          className={`text-[11px] font-bold ${
                            seq.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {seq.status === 'active' ? 'Active' : 'Paused'}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-center font-medium text-slate-600 dark:text-slate-300">
                      {seq.subscriberCount || seq.stats?.subscribers || 0}
                    </td>

                    <td className="py-4 px-4 text-center font-medium text-slate-600 dark:text-slate-300">
                      {seq.messageCount || seq.stats?.messages || 0}
                    </td>

                    <td className="py-4 px-4 text-center font-medium text-slate-600 dark:text-slate-300">
                      {seq.stats?.openRate ? `${seq.stats.openRate}%` : '0%'}
                    </td>

                    <td className="py-4 px-4 text-center font-medium text-slate-600 dark:text-slate-300">
                      {seq.stats?.ctr ? `${seq.stats.ctr}%` : '0%'}
                    </td>

                    <td className="py-4 px-6 text-right relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenDropdownId(openDropdownId === seq._id ? null : seq._id);
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Options"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openDropdownId === seq._id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-6 top-10 w-44 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs text-left animate-in fade-in duration-100"
                        >
                          <button
                            onClick={() => {
                              setSelectedSequence(seq);
                              setOpenDropdownId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-blue-500" />
                            <span>Open Sequence</span>
                          </button>
                          <button
                            onClick={() => {
                              handleToggleSequence(seq);
                              setOpenDropdownId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                          >
                            {seq.status === 'active' ? (
                              <>
                                <Pause className="w-3.5 h-3.5 text-amber-500" />
                                <span>Pause Sequence</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5 text-emerald-500" />
                                <span>Activate Sequence</span>
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => {
                              setRenameTarget(seq);
                              setRenameValue(seq.name);
                              setOpenDropdownId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                            <span>Rename</span>
                          </button>
                          <button
                            onClick={() => handleDuplicate(seq)}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                            <span>Duplicate</span>
                          </button>
                          <div className="my-1 border-t border-slate-100 dark:border-slate-700/60" />
                          <button
                            onClick={() => handleDelete(seq)}
                            className="w-full px-3.5 py-2 text-left text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Create New Sequence Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GitCommit className="w-4 h-4 text-purple-600" />
                <span>Create New Sequence</span>
              </h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Sequence Name
              </label>
              <input
                type="text"
                autoFocus
                placeholder="e.g. Surf lessons booking"
                value={newSeqName}
                onChange={(e) => setNewSeqName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/50">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newSeqName.trim() || isCreating}
                onClick={handleCreate}
                className={`px-5 py-2 text-xs font-bold rounded-xl transition-all ${
                  newSeqName.trim()
                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isCreating ? 'Creating...' : 'Create Sequence'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Sequence Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Rename Sequence</h3>
              <button
                onClick={() => setRenameTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Sequence Name
              </label>
              <input
                type="text"
                autoFocus
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/50">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!renameValue.trim()}
                onClick={handleRename}
                className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

