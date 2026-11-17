import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Edit2,
  Check,
  Plus,
  Trash2,
  Clock,
  MessageSquare,
  AlertCircle,
  Zap,
  Sliders,
  ChevronDown,
  X,
  Layers,
  Sparkles,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Sequence, SequenceMessage, SequenceScheduleUnit, SequenceScheduleType, SequenceMessageSchedule } from './types';
import { PickAutomationModal } from '../automation/components/PickAutomationModal';
import { SchedulePopover } from './components/SchedulePopover';
import { Automation } from '../../types';

interface SequenceDetailPageProps {
  sequence: Sequence;
  onBack: () => void;
  onEditWorkflow: (automation: Automation) => void;
}

export const SequenceDetailPage: React.FC<SequenceDetailPageProps> = ({
  sequence,
  onBack,
  onEditWorkflow,
}) => {
  const queryClient = useQueryClient();

  // Sequence inline name editing
  const [isEditingName, setIsEditingName] = useState(false);
  const [seqName, setSeqName] = useState(sequence.name);
  const [seqStatus, setSeqStatus] = useState<string>(sequence.status || 'active');

  // Pick automation modal state
  const [pickModalTargetMsgId, setPickModalTargetMsgId] = useState<string | null>(null);

  // Schedule delay edit popover state
  const [editingScheduleMsg, setEditingScheduleMsg] = useState<SequenceMessage | null>(null);
  const [scheduleAnchorRect, setScheduleAnchorRect] = useState<DOMRect | null>(null);

  // Fetch sequence messages
  const { data: messages = [], isLoading, refetch } = useQuery<SequenceMessage[]>({
    queryKey: ['sequence-messages', sequence._id],
    queryFn: async () => {
      const res = await api.get(`/sequences/${sequence._id}/messages`);
      return res.data?.data || [];
    },
  });

  // Save renamed sequence
  const handleSaveRename = async () => {
    if (!seqName.trim() || seqName.trim() === sequence.name) {
      setIsEditingName(false);
      return;
    }
    try {
      await api.put(`/sequences/${sequence._id}`, { name: seqName.trim() });
      sequence.name = seqName.trim();
      queryClient.invalidateQueries({ queryKey: ['sequences'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to rename sequence');
    } finally {
      setIsEditingName(false);
    }
  };

  // Toggle sequence active / paused
  const handleToggleSequenceStatus = async () => {
    const nextStatus = seqStatus === 'active' ? 'paused' : 'active';
    try {
      await api.post(`/sequences/${sequence._id}/toggle`, { status: nextStatus });
      setSeqStatus(nextStatus);
      sequence.status = nextStatus as any;
      queryClient.invalidateQueries({ queryKey: ['sequences'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to toggle sequence');
    }
  };

  // Add new message
  const handleAddMessage = async () => {
    try {
      await api.post(`/sequences/${sequence._id}/messages`, {
        title: `Sequence Message ${messages.length + 1}`,
        schedule: {
          type: 'delay',
          value: 1,
          unit: 'days',
        },
      });
      refetch();
      queryClient.invalidateQueries({ queryKey: ['sequences'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to add message');
    }
  };

  // Toggle message enabled
  const handleToggleMessage = async (msg: SequenceMessage) => {
    try {
      await api.post(`/sequences/${sequence._id}/messages/${msg._id}/toggle`, {
        enabled: !msg.enabled,
      });
      refetch();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to toggle message');
    }
  };

  // Delete message
  const handleDeleteMessage = async (msgId: string) => {
    if (!confirm('Are you sure you want to delete this sequence message?')) return;
    try {
      await api.delete(`/sequences/${sequence._id}/messages/${msgId}`);
      refetch();
      queryClient.invalidateQueries({ queryKey: ['sequences'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete message');
    }
  };

  // Open Schedule delay popover
  const handleOpenScheduleModal = (msg: SequenceMessage, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setScheduleAnchorRect(rect);
    setEditingScheduleMsg(msg);
  };

  // Save Schedule settings
  const handleSaveSchedule = async (updatedSchedule: SequenceMessageSchedule) => {
    if (!editingScheduleMsg) return;
    try {
      await api.put(`/sequences/${sequence._id}/messages/${editingScheduleMsg._id}`, {
        schedule: updatedSchedule,
      });
      setEditingScheduleMsg(null);
      refetch();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update schedule');
    }
  };

  // Create New Reply (Generates Automation and opens visual WorkflowEditor)
  const handleCreateNewReply = async (msg: SequenceMessage) => {
    try {
      const payload = {
        name: `${sequence.name} - Message ${msg.position}`,
        status: 'draft',
        triggerType: 'new_message',
        nodes: [
          {
            id: 'node_trigger_sequence',
            type: 'triggerNode',
            position: { x: 140, y: 180 },
            data: {
              title: 'When...',
              description: 'A trigger is an event that starts your Automation.',
              triggerType: 'new_message',
              triggerConfig: {},
            },
          },
          {
            id: 'node_msg_1',
            type: 'instagramNode',
            position: { x: 420, y: 180 },
            data: {
              title: 'Instagram',
              label: 'Send Message',
              actionType: 'send_dm',
              text: 'Hello {{first_name}}, welcome to our community!',
            },
          },
        ],
        edges: [
          {
            id: 'edge_trigger_to_msg_1',
            source: 'node_trigger_sequence',
            target: 'node_msg_1',
          },
        ],
      };

      const res = await api.post('/automations', payload);
      const createdAuto = res.data?.data;

      if (createdAuto) {
        // Link to sequence message
        await api.put(`/sequences/${sequence._id}/messages/${msg._id}`, {
          replyMode: 'workflow',
          workflowId: createdAuto._id,
          enabled: false,
        });
        refetch();
        onEditWorkflow(createdAuto);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create message workflow');
    }
  };

  // Edit existing workflow
  const handleEditWorkflow = async (workflowId: string) => {
    try {
      const res = await api.get(`/automations/${workflowId}`);
      const auto = res.data?.data;
      if (auto) {
        onEditWorkflow(auto);
      }
    } catch (err: any) {
      alert('Failed to load automation workflow');
    }
  };

  // Select existing automation from PickAutomationModal
  const handleSelectExistingAutomation = async (automationId: string) => {
    if (!pickModalTargetMsgId) return;
    try {
      await api.put(`/sequences/${sequence._id}/messages/${pickModalTargetMsgId}`, {
        replyMode: 'workflow',
        workflowId: automationId,
      });
      setPickModalTargetMsgId(null);
      refetch();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to attach automation');
    }
  };

  const formatScheduleLabel = (schedule?: { type: SequenceScheduleType; value: number; unit: SequenceScheduleUnit }) => {
    if (!schedule || schedule.type === 'immediately') return 'Immediately';
    const unitLabel = schedule.value === 1 ? schedule.unit.replace(/s$/, '') : schedule.unit;
    return `After ${schedule.value} ${unitLabel}`;
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50/50 dark:bg-slate-950 overflow-y-auto">
      {/* Top Breadcrumb & Navbar */}
      <div className="px-8 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Sequences</span>
          </button>
          <span>/</span>
          {isEditingName ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={seqName}
                onChange={(e) => setSeqName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveRename()}
                className="px-2 py-0.5 text-xs font-bold rounded border border-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                onClick={handleSaveRename}
                className="p-1 rounded hover:bg-slate-100 text-emerald-600"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 group">
              <span className="text-slate-900 dark:text-white font-bold">{seqName}</span>
              <button
                onClick={() => setIsEditingName(true)}
                className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-slate-600 transition-opacity"
                title="Rename sequence"
              >
                <Edit2 className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Right side: Sequence Active / Paused Toggle Switch */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleSequenceStatus}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              seqStatus === 'active' ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
            }`}
            title={seqStatus === 'active' ? 'Sequence is Active (Click to Pause)' : 'Sequence is Paused (Click to Activate)'}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                seqStatus === 'active' ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
          <span
            className={`text-xs font-bold ${
              seqStatus === 'active'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {seqStatus === 'active' ? 'Active' : 'Paused'}
          </span>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-5xl mx-auto w-full p-8 space-y-6">
        {/* Info Banner matching Screenshot 3 */}
        <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-300 flex items-center gap-2.5 shadow-xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-blue-600" />
          <span>Starting message of any sequence message shouldn't contain ads or promotional materials.</span>
        </div>

        {/* Content Area */}
        {isLoading ? (
          <div className="p-16 text-center text-xs text-slate-400">Loading sequence messages...</div>
        ) : messages.length === 0 ? (
          /* Empty State matching Screenshot 2 */
          <div className="py-24 flex flex-col items-center justify-center text-center space-y-3">
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              You have no messages.
            </p>
            <button
              onClick={handleAddMessage}
              className="px-5 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 text-xs font-bold rounded-xl border border-blue-200 dark:border-blue-800 flex items-center gap-1.5 transition-all shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Message</span>
            </button>
          </div>
        ) : (
          /* Timeline matching Screenshot 3 */
          <div className="space-y-4">
            <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
              {messages.map((msg, index) => {
                const workflow = typeof msg.workflowId === 'object' ? msg.workflowId : null;
                const isConfigured = Boolean(workflow || msg.messageText);

                return (
                  <div key={msg._id} className="relative group">
                    {/* Timeline bullet */}
                    <div className="absolute -left-6 top-5 w-4 h-4 rounded-full bg-white dark:bg-slate-900 border-2 border-blue-500 shadow-xs" />

                    {/* Schedule Header Pill */}
                    <div className="mb-2 flex items-center gap-2">
                      <button
                        onClick={(e) => handleOpenScheduleModal(msg, e)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-slate-700 dark:text-slate-200 shadow-xs transition-colors group cursor-pointer"
                      >
                        <Clock className="w-3 h-3 text-blue-500" />
                        <span>{formatScheduleLabel(msg.schedule)}</span>
                        <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-blue-500" />
                      </button>
                      <span className="text-[10px] text-slate-400">Step {index + 1}</span>
                    </div>

                    {/* Card Container */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                      {/* Left: Active Toggle + Reply Configuration */}
                      <div className="flex items-center gap-4 flex-1">
                        {/* Active Toggle Switch */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleMessage(msg)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                              msg.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                            }`}
                            title={msg.enabled ? 'Active (Click to Pause)' : 'Paused (Click to Activate)'}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                msg.enabled ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        {/* Reply state */}
                        {!isConfigured ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleCreateNewReply(msg)}
                              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-all flex items-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Create New Reply</span>
                            </button>
                            <button
                              onClick={() => setPickModalTargetMsgId(msg._id)}
                              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition-all"
                            >
                              Select Existing
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600">
                                <MessageSquare className="w-3.5 h-3.5" />
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[240px]">
                                  {workflow?.name || msg.title || 'Attached Reply'}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {workflow ? 'Visual Automation Workflow' : 'Direct Message'}
                                </p>
                              </div>
                            </div>

                            <button
                              onClick={() => {
                                if (workflow) {
                                  handleEditWorkflow(workflow._id);
                                } else {
                                  handleCreateNewReply(msg);
                                }
                              }}
                              className="px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => setPickModalTargetMsgId(msg._id)}
                              className="px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            >
                              Change
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Right: Metrics + Delete (matching Screenshot 3) */}
                      <div className="flex items-center gap-6 text-xs text-slate-500 dark:text-slate-400 self-end md:self-auto shrink-0">
                        <div className="text-right">
                          <p className="text-[10px] text-slate-400 font-semibold uppercase">Sent</p>
                          <p className="font-bold text-slate-800 dark:text-slate-100">
                            {msg.stats?.sent || 0}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-[10px] text-slate-400 font-semibold uppercase">Clicks</p>
                          <p className="font-bold text-slate-800 dark:text-slate-100">
                            {msg.stats?.clicks || 0}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-[10px] text-slate-400 font-semibold uppercase">Open Rate</p>
                          <p className="font-bold text-slate-800 dark:text-slate-100">
                            {msg.stats?.openRate ? `${msg.stats.openRate}%` : '0%'}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-[10px] text-slate-400 font-semibold uppercase">CTR</p>
                          <p className="font-bold text-slate-800 dark:text-slate-100">
                            {msg.stats?.ctr ? `${msg.stats.ctr}%` : '0%'}
                          </p>
                        </div>

                        <button
                          onClick={() => handleDeleteMessage(msg._id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors ml-2"
                          title="Delete message"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* + Message Button at Bottom of Timeline */}
            <div className="pt-2 pl-6">
              <button
                onClick={handleAddMessage}
                className="px-4 py-2 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-1.5 transition-all shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Message</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Schedule Delay Popover (Phase 2 Advanced Schedule) */}
      {editingScheduleMsg && (
        <SchedulePopover
          message={editingScheduleMsg}
          isOpen={Boolean(editingScheduleMsg)}
          anchorRect={scheduleAnchorRect}
          onClose={() => {
            setEditingScheduleMsg(null);
            setScheduleAnchorRect(null);
          }}
          onSave={handleSaveSchedule}
        />
      )}

      {/* Select Existing Pick Automation Modal */}
      <PickAutomationModal
        isOpen={Boolean(pickModalTargetMsgId)}
        onClose={() => setPickModalTargetMsgId(null)}
        onSelect={handleSelectExistingAutomation}
      />
    </div>
  );
};

