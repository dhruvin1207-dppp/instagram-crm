import React, { useState, useEffect } from 'react';
import {
  X,
  Trash2,
  Check,
  Instagram,
  Sparkles,
  GitFork,
  Shuffle,
  Clock,
  MessageSquareText,
  Plus,
  Zap,
} from 'lucide-react';
import { Node } from '@xyflow/react';
import { FlowNodeData } from '../types';

interface NodeConfigPanelProps {
  selectedNode: Node | null;
  onClose: () => void;
  onUpdateNodeData: (nodeId: string, newData: FlowNodeData) => void;
  onDeleteNode: (nodeId: string) => void;
  onOpenTriggerModal?: (nodeId: string) => void;
  onOpenTriggerConfig?: (nodeId: string) => void;
  onOpenPickAutomation?: (nodeId: string) => void;
}

export const NodeConfigPanel: React.FC<NodeConfigPanelProps> = ({
  selectedNode,
  onClose,
  onUpdateNodeData,
  onDeleteNode,
  onOpenTriggerModal,
  onOpenTriggerConfig,
  onOpenPickAutomation,
}) => {
  if (!selectedNode) return null;

  const nodeData = (selectedNode.data || {}) as FlowNodeData;
  const [formData, setFormData] = useState<FlowNodeData>({ ...nodeData });

  useEffect(() => {
    setFormData({ ...(selectedNode.data as FlowNodeData) });
  }, [selectedNode.id, selectedNode.data]);

  const handleSave = () => {
    onUpdateNodeData(selectedNode.id, formData);
  };

  const handleFieldChange = (key: keyof FlowNodeData, value: any) => {
    const updated = { ...formData, [key]: value };
    setFormData(updated);
    onUpdateNodeData(selectedNode.id, updated);
  };

  const nodeType = selectedNode.type;

  return (
    <div className="absolute right-0 top-0 bottom-0 z-40 w-96 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {nodeType === 'triggerNode' && 'Trigger Configuration'}
            {nodeType === 'instagramNode' && 'Instagram Message Settings'}
            {nodeType === 'actionNode' && 'Actions Configuration'}
            {nodeType === 'conditionNode' && 'Condition Branching'}
            {nodeType === 'randomizerNode' && 'Randomizer Split'}
            {nodeType === 'smartDelayNode' && 'Smart Delay Settings'}
            {nodeType === 'commentNode' && 'Note / Comment'}
            {nodeType === 'channelNode' && 'Channel Settings'}
            {nodeType === 'startAutomationNode' && 'Start Automation'}
          </h3>
          <p className="text-[10px] text-slate-400">Node ID: {selectedNode.id}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onDeleteNode(selectedNode.id)}
            title="Delete this node"
            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body Form */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* 1. TRIGGER NODE CONFIG */}
        {nodeType === 'triggerNode' && (
          <div className="space-y-4">
            {/* Active Trigger Card & Selector Button */}
            <div className="p-3 bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  {formData.trigger?.categoryLabel || (formData.trigger?.category === 'contact_event' ? 'Contact Event' : 'Instagram')}
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200/60">
                  {formData.trigger?.configured || formData.triggerType ? 'Configured' : 'Needs Selection'}
                </span>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {formData.trigger?.name || formData.triggerType || 'No trigger selected'}
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  This trigger starts the automation flow.
                </p>
              </div>

              <div className="flex gap-2">
                {onOpenTriggerConfig && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenTriggerConfig(selectedNode.id);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-2xs hover:shadow-xs transition-all"
                  >
                    <span>Configure in Sidebar</span>
                  </button>
                )}
                {onOpenTriggerModal && (
                  <button
                    type="button"
                    onClick={() => onOpenTriggerModal(selectedNode.id)}
                    className="flex items-center justify-center gap-1.5 py-2 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold shadow-2xs hover:shadow-xs transition-all"
                  >
                    <span>Switch</span>
                  </button>
                )}
              </div>
            </div>

            {/* Keyword and Post filters for Comment / DM triggers */}
            {!formData.trigger?.type?.includes('live') &&
              !formData.triggerType?.toLowerCase().includes('live') &&
              (formData.trigger?.type?.includes('comment') ||
                formData.triggerType?.toLowerCase().includes('comment') ||
                formData.trigger?.type === 'instagram_post_or_reel_comment') && (
              <>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Target Post / Reel
                  </label>
                  <select
                    value={formData.triggerConfig?.postTarget || 'all_posts'}
                    onChange={(e) =>
                      handleFieldChange('triggerConfig', {
                        ...formData.triggerConfig,
                        postTarget: e.target.value,
                      })
                    }
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all_posts">Any Post or Reel (Recommended)</option>
                    <option value="next_post">Next Post or Reel published</option>
                    <option value="specific_post">Specific Post or Reel</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Keywords (optional, comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. link, send, price, info"
                    value={(formData.triggerConfig?.keywords || []).join(', ')}
                    onChange={(e) => {
                      const kw = e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      handleFieldChange('triggerConfig', { ...formData.triggerConfig, keywords: kw });
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Leave empty to trigger on any comment.
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        {/* 2. INSTAGRAM MESSAGE CONFIG */}
        {nodeType === 'instagramNode' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Message Text
              </label>
              <textarea
                rows={4}
                value={formData.messageText || ''}
                onChange={(e) => handleFieldChange('messageText', e.target.value)}
                placeholder="Type your Instagram message..."
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              {/* Personalization chips */}
              <div className="flex items-center gap-1.5 mt-2">
                <span className="text-[10px] text-slate-400">Insert:</span>
                {['{first_name}', '{username}'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      handleFieldChange(
                        'messageText',
                        `${formData.messageText || ''} ${chip}`.trim()
                      )
                    }
                    className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Media Attachment URL */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Image / Media URL (Optional)
              </label>
              <input
                type="text"
                placeholder="https://example.com/image.jpg"
                value={formData.mediaUrl || ''}
                onChange={(e) => handleFieldChange('mediaUrl', e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Buttons Builder */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  Quick Link Buttons
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const currentButtons = formData.buttons || [];
                    const newBtn = {
                      id: `btn_${Date.now()}`,
                      title: `Open Link #${currentButtons.length + 1}`,
                      url: 'https://',
                    };
                    handleFieldChange('buttons', [...currentButtons, newBtn]);
                  }}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" /> Add Button
                </button>
              </div>

              <div className="space-y-2">
                {(formData.buttons || []).map((btn, idx) => (
                  <div
                    key={btn.id || idx}
                    className="p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 rounded-xl space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        placeholder="Button Title"
                        value={btn.title}
                        onChange={(e) => {
                          const nextBtns = [...(formData.buttons || [])];
                          nextBtns[idx] = { ...btn, title: e.target.value };
                          handleFieldChange('buttons', nextBtns);
                        }}
                        className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextBtns = (formData.buttons || []).filter((_, i) => i !== idx);
                          handleFieldChange('buttons', nextBtns);
                        }}
                        className="text-rose-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="url"
                      placeholder="Destination URL (https://...)"
                      value={btn.url || ''}
                      onChange={(e) => {
                        const nextBtns = [...(formData.buttons || [])];
                        nextBtns[idx] = { ...btn, url: e.target.value };
                        handleFieldChange('buttons', nextBtns);
                      }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 text-[11px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 3. ACTION NODE CONFIG */}
        {nodeType === 'actionNode' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Action Type
              </label>
              <select
                value={formData.actions?.[0]?.type || 'add_tag'}
                onChange={(e) =>
                  handleFieldChange('actions', [
                    { type: e.target.value, value: formData.actions?.[0]?.value || 'Lead' },
                  ])
                }
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="add_tag">Add Tag</option>
                <option value="remove_tag">Remove Tag</option>
                <option value="set_custom_field">Set Custom Field</option>
                <option value="notify_team">Notify Team</option>
                <option value="assign_conversation">Assign Conversation</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Tag / Value
              </label>
              <input
                type="text"
                value={formData.actions?.[0]?.value || ''}
                onChange={(e) =>
                  handleFieldChange('actions', [
                    { type: formData.actions?.[0]?.type || 'add_tag', value: e.target.value },
                  ])
                }
                placeholder="e.g. VIP Lead, Customer"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
              />
            </div>
          </div>
        )}

        {/* 4. CONDITION NODE CONFIG */}
        {nodeType === 'conditionNode' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Condition Field
              </label>
              <select
                value={formData.conditions?.[0]?.field || 'Tag'}
                onChange={(e) =>
                  handleFieldChange('conditions', [
                    {
                      field: e.target.value,
                      operator: formData.conditions?.[0]?.operator || 'contains',
                      value: formData.conditions?.[0]?.value || 'VIP',
                    },
                  ])
                }
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
              >
                <option value="Tag">Contact Tag</option>
                <option value="Follower Status">Follower Status</option>
                <option value="Last Message">Last Message</option>
                <option value="Custom Field">Custom Field</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Operator
              </label>
              <select
                value={formData.conditions?.[0]?.operator || 'contains'}
                onChange={(e) =>
                  handleFieldChange('conditions', [
                    {
                      field: formData.conditions?.[0]?.field || 'Tag',
                      operator: e.target.value,
                      value: formData.conditions?.[0]?.value || '',
                    },
                  ])
                }
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
              >
                <option value="contains">Contains</option>
                <option value="equals">Equals</option>
                <option value="does not equal">Does not equal</option>
                <option value="is empty">Is empty</option>
                <option value="is not empty">Is not empty</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Match Value
              </label>
              <input
                type="text"
                value={formData.conditions?.[0]?.value || ''}
                onChange={(e) =>
                  handleFieldChange('conditions', [
                    {
                      field: formData.conditions?.[0]?.field || 'Tag',
                      operator: formData.conditions?.[0]?.operator || 'contains',
                      value: e.target.value,
                    },
                  ])
                }
                placeholder="e.g. VIP, lead, customer"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs"
              />
            </div>
          </div>
        )}

        {/* 5. RANDOMIZER CONFIG */}
        {nodeType === 'randomizerNode' && (
          <div className="space-y-4">
            <p className="text-[11px] text-slate-500">
              Configure A/B split testing percentages. Total must equal 100%.
            </p>
            {(formData.randomizerBranches || []).map((b, idx) => (
              <div key={b.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={b.label}
                  onChange={(e) => {
                    const next = [...(formData.randomizerBranches || [])];
                    next[idx] = { ...b, label: e.target.value };
                    handleFieldChange('randomizerBranches', next);
                  }}
                  className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 rounded-md px-2 py-1 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={b.percentage}
                  onChange={(e) => {
                    const next = [...(formData.randomizerBranches || [])];
                    next[idx] = { ...b, percentage: parseInt(e.target.value, 10) || 0 };
                    handleFieldChange('randomizerBranches', next);
                  }}
                  className="w-16 bg-slate-50 dark:bg-slate-800 border border-slate-200 rounded-md px-2 py-1 text-xs text-right font-bold"
                />
                <span className="text-xs font-bold text-slate-400">%</span>
              </div>
            ))}
          </div>
        )}

        {/* 6. SMART DELAY CONFIG */}
        {nodeType === 'smartDelayNode' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Delay Duration
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={formData.delayConfig?.amount || 15}
                  onChange={(e) =>
                    handleFieldChange('delayConfig', {
                      ...formData.delayConfig,
                      amount: parseInt(e.target.value, 10) || 1,
                      unit: formData.delayConfig?.unit || 'minutes',
                    })
                  }
                  className="w-24 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold"
                />
                <select
                  value={formData.delayConfig?.unit || 'minutes'}
                  onChange={(e) =>
                    handleFieldChange('delayConfig', {
                      ...formData.delayConfig,
                      amount: formData.delayConfig?.amount || 15,
                      unit: e.target.value,
                    })
                  }
                  className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold"
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* 7. COMMENT NODE CONFIG */}
        {nodeType === 'commentNode' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Internal Documentation Note
              </label>
              <textarea
                rows={5}
                value={formData.commentText || ''}
                onChange={(e) => handleFieldChange('commentText', e.target.value)}
                placeholder="Write internal notes about this workflow step..."
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 text-xs"
              />
            </div>
          </div>
        )}

        {/* 8. START AUTOMATION NODE CONFIG */}
        {nodeType === 'startAutomationNode' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl border border-lime-200 dark:border-lime-900/60 bg-lime-50/50 dark:bg-lime-950/20 space-y-3">
              <span className="text-[10px] font-bold text-lime-800 dark:text-lime-300 uppercase tracking-wider block">
                Target Workflow
              </span>
              {formData.selectedAutomationId ? (
                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-lime-200 dark:border-lime-800/80">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {formData.selectedAutomationName || 'Selected Automation'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        {formData.selectedAutomationStatus === 'active' ? 'LIVE' : 'DRAFT'}
                      </span>
                    </div>
                  </div>
                  {onOpenPickAutomation && (
                    <button
                      type="button"
                      onClick={() => onOpenPickAutomation(selectedNode.id)}
                      className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-lime-600 hover:bg-lime-700 text-white transition-colors"
                    >
                      Change Selected Automation
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">
                    No automation selected to chain into.
                  </p>
                  {onOpenPickAutomation && (
                    <button
                      type="button"
                      onClick={() => onOpenPickAutomation(selectedNode.id)}
                      className="w-full py-2.5 px-3 rounded-lg text-xs font-bold bg-lime-600 hover:bg-lime-700 text-white transition-colors flex items-center justify-center gap-1.5"
                    >
                      <span>Pick an Automation</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Execution Mode */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                Execution Mode
              </label>
              <select
                value={formData.executionMode || 'wait'}
                onChange={(e) => handleFieldChange('executionMode', e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="wait">Wait for Child Automation to complete</option>
                <option value="independent">Run Independently in Background</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between shrink-0">
        <button
          onClick={onClose}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs shadow-xs transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
};

