import React, { useState } from 'react';
import {
  X,
  Shuffle,
  Plus,
  Trash2,
  Pencil,
  Check,
  HelpCircle,
  AlertTriangle,
  ArrowRight,
  Unlink,
  MessageSquare,
  Tag,
  Clock,
  Filter,
  Layers,
} from 'lucide-react';
import { FlowNodeData, RandomizerVariation } from '../types';
import { VARIATION_PALETTE } from '../nodes/RandomizerNode';

interface RandomizerSidebarProps {
  isOpen: boolean;
  nodeId: string;
  nodeData: FlowNodeData;
  onUpdate: (updatedData: FlowNodeData) => void;
  onClose: () => void;
  onDeleteNode?: (nodeId: string) => void;
  connectedVariations?: Record<string, { id: string; title: string; type?: string } | null>;
  onChooseNextStep?: (nodeId: string, variationId: string, variationColor?: string) => void;
  onDisconnectVariation?: (nodeId: string, variationId: string) => void;
  onDeleteVariation?: (nodeId: string, variationId: string) => void;
}

export const RandomizerSidebar: React.FC<RandomizerSidebarProps> = ({
  isOpen,
  nodeId,
  nodeData,
  onUpdate,
  onClose,
  onDeleteNode,
  connectedVariations = {},
  onChooseNextStep,
  onDisconnectVariation,
  onDeleteVariation,
}) => {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(nodeData.title || 'Randomizer');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!isOpen) return null;

  // Retrieve current variations or initialize with A (33%), B (33%), C (34%)
  const variations: RandomizerVariation[] =
    nodeData.randomizerBranches && nodeData.randomizerBranches.length > 0
      ? nodeData.randomizerBranches
      : [
          { id: 'var_a', label: 'A', percentage: 33 },
          { id: 'var_b', label: 'B', percentage: 33 },
          { id: 'var_c', label: 'C', percentage: 34 },
        ];

  const randomEveryTime = Boolean(nodeData.randomEveryTime);
  const totalAssigned = variations.reduce(
    (sum, b) => sum + (Math.round(Number(b.percentage)) || 0),
    0
  );

  const handleTitleSave = () => {
    setIsEditingTitle(false);
    const trimmed = titleInput.trim() || 'Randomizer';
    onUpdate({
      ...nodeData,
      title: trimmed,
    });
  };

  const handleToggleRandom = () => {
    onUpdate({
      ...nodeData,
      randomEveryTime: !randomEveryTime,
      randomizerBranches: variations,
    });
  };

  const handleSliderChange = (variationId: string, newPercentage: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(newPercentage)));
    const nextVariations = variations.map((v) =>
      v.id === variationId ? { ...v, percentage: clamped } : v
    );
    onUpdate({
      ...nodeData,
      randomizerBranches: nextVariations,
    });
  };

  const handleNumberChange = (variationId: string, rawVal: string) => {
    let parsed = parseInt(rawVal, 10);
    if (isNaN(parsed)) parsed = 0;
    const clamped = Math.max(0, Math.min(100, parsed));
    const nextVariations = variations.map((v) =>
      v.id === variationId ? { ...v, percentage: clamped } : v
    );
    onUpdate({
      ...nodeData,
      randomizerBranches: nextVariations,
    });
  };

  const handleAddVariation = () => {
    if (variations.length >= 10) return;

    // Generate next available label
    const existingLabels = new Set(variations.map((v) => v.label.toUpperCase()));
    let nextLabel = 'A';
    for (let i = 0; i < 26; i++) {
      const char = String.fromCharCode(65 + i);
      if (!existingLabels.has(char)) {
        nextLabel = char;
        break;
      }
    }

    const newId = `var_${nextLabel.toLowerCase()}_${Date.now()}`;
    const remaining = Math.max(0, 100 - totalAssigned);

    const nextVariations = [
      ...variations,
      {
        id: newId,
        label: nextLabel,
        percentage: remaining,
      },
    ];

    onUpdate({
      ...nodeData,
      randomizerBranches: nextVariations,
    });
  };

  const handleDeleteClick = (variationId: string) => {
    if (variations.length <= 1) return;

    const isConnected = Boolean(connectedVariations[variationId]);
    if (isConnected) {
      setConfirmDeleteId(variationId);
    } else {
      executeDelete(variationId);
    }
  };

  const executeDelete = (variationId: string) => {
    const nextVariations = variations.filter((v) => v.id !== variationId);
    setConfirmDeleteId(null);

    if (onDeleteVariation) {
      onDeleteVariation(nodeId, variationId);
    }

    onUpdate({
      ...nodeData,
      randomizerBranches: nextVariations,
    });
  };

  const handleAutoBalance = () => {
    if (variations.length === 0) return;
    const count = variations.length;
    const basePct = Math.floor(100 / count);
    const remainder = 100 - basePct * count;

    const balanced = variations.map((v, idx) => ({
      ...v,
      percentage: basePct + (idx < remainder ? 1 : 0),
    }));

    onUpdate({
      ...nodeData,
      randomizerBranches: balanced,
    });
  };

  const getNodeTypeIcon = (type?: string) => {
    switch (type) {
      case 'instagramNode':
      case 'instagram':
        return <MessageSquare className="w-3.5 h-3.5 text-pink-500" />;
      case 'actionNode':
      case 'actions':
        return <Tag className="w-3.5 h-3.5 text-blue-500" />;
      case 'conditionNode':
      case 'condition':
        return <Filter className="w-3.5 h-3.5 text-teal-500" />;
      case 'smartDelayNode':
      case 'smart_delay':
        return <Clock className="w-3.5 h-3.5 text-amber-500" />;
      case 'randomizerNode':
      case 'randomizer':
        return <Shuffle className="w-3.5 h-3.5 text-purple-500" />;
      default:
        return <Layers className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  return (
    <div className="w-[380px] h-full border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col z-30 shadow-lg select-none">
      {/* 1. Header (ManyChat Style: Randomizer + Edit pencil + Close) */}
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center gap-2 flex-1 mr-2">
          <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800/60 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
            <Shuffle className="w-4 h-4" />
          </div>

          {isEditingTitle ? (
            <div className="flex items-center gap-1.5 flex-1">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleTitleSave();
                  if (e.key === 'Escape') setIsEditingTitle(false);
                }}
                autoFocus
                className="w-full px-2 py-1 text-sm font-bold border border-purple-400 rounded-md focus:outline-hidden dark:bg-slate-800 dark:text-white"
              />
              <button
                onClick={handleTitleSave}
                className="p-1 hover:bg-purple-100 dark:hover:bg-purple-900/50 rounded text-purple-600 dark:text-purple-400"
                title="Save"
              >
                <Check className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                {nodeData.title || 'Randomizer'}
              </h2>
              <button
                onClick={() => {
                  setTitleInput(nodeData.title || 'Randomizer');
                  setIsEditingTitle(true);
                }}
                title="Edit node name"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          {onDeleteNode && (
            <button
              type="button"
              onClick={() => {
                onDeleteNode(nodeId);
                onClose();
              }}
              className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors mr-1 cursor-pointer"
              title="Delete this randomizer node"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* 2. Split the traffic Section */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
            Split the traffic
          </h3>

          {/* Toggle: Pick a random path every time */}
          <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850/40">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Pick a random path every time
              </span>
              <div
                className="group relative cursor-pointer"
                title="When ON: Every execution selects a fresh random path based on percentage weights. When OFF: Contacts consistently follow the same assigned variation on repeat runs (deterministic stable assignment)."
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover:text-purple-600 transition-colors" />
              </div>
            </div>

            {/* Toggle switch */}
            <button
              type="button"
              onClick={handleToggleRandom}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                randomEveryTime ? 'bg-purple-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  randomEveryTime ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Assigned Traffic Row */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Assigned traffic
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  totalAssigned === 100
                    ? 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
                    : 'text-rose-700 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60'
                }`}
              >
                {totalAssigned}%
              </span>
              {totalAssigned !== 100 && (
                <button
                  onClick={handleAutoBalance}
                  className="text-[11px] font-medium text-purple-600 hover:text-purple-700 dark:text-purple-400 hover:underline"
                  title="Evenly balance percentages across all variations"
                >
                  Balance
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3. Variations List */}
        <div className="space-y-3.5">
          {variations.map((v, idx) => {
            const color = VARIATION_PALETTE[idx % VARIATION_PALETTE.length];
            const connectedNode = connectedVariations[v.id];

            return (
              <div
                key={v.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-3 hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-xs"
              >
                {/* Variation Top Controls: Label + Slider + Numeric Input + Delete */}
                <div className="flex items-center gap-3">
                  {/* Variation Label */}
                  <div
                    className={`w-6 h-6 rounded-md ${color.lightBg} border ${color.border} flex items-center justify-center font-bold text-xs ${color.text} shrink-0`}
                  >
                    {v.label}
                  </div>

                  {/* Percentage Slider */}
                  <div className="flex-1 flex items-center">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={v.percentage}
                      onChange={(e) => handleSliderChange(v.id, Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-600 dark:accent-purple-500"
                    />
                  </div>

                  {/* Numeric Percentage Input */}
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={v.percentage}
                      onChange={(e) => handleNumberChange(v.id, e.target.value)}
                      className="w-12 px-2 py-1 text-xs font-bold text-center border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:border-purple-500"
                    />
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      %
                    </span>
                  </div>

                  {/* Delete Variation Icon */}
                  <button
                    onClick={() => handleDeleteClick(v.id)}
                    disabled={variations.length <= 1}
                    title={
                      variations.length <= 1
                        ? 'At least one variation is required'
                        : `Delete variation ${v.label}`
                    }
                    className="p-1 text-slate-400 hover:text-rose-500 disabled:opacity-20 disabled:hover:text-slate-400 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Confirm Delete Dialog (if variation has connected edge) */}
                {confirmDeleteId === v.id && (
                  <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 space-y-2">
                    <p className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Disconnect attached step?
                    </p>
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">
                      Deleting variation {v.label} will also remove its connection to{' '}
                      <strong>{connectedNode?.title || 'Next Step'}</strong>.
                    </p>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 text-[11px]"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => executeDelete(v.id)}
                        className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-medium text-[11px]"
                      >
                        Confirm Delete
                      </button>
                    </div>
                  </div>
                )}

                {/* Choose Next Step / Connected Step row */}
                {connectedNode ? (
                  <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded bg-white dark:bg-slate-700 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-600">
                        {getNodeTypeIcon(connectedNode.type)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {connectedNode.title}
                        </p>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 capitalize">
                          Connected step
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => onDisconnectVariation && onDisconnectVariation(nodeId, v.id)}
                      title={`Disconnect ${connectedNode.title}`}
                      className="p-1 text-slate-400 hover:text-rose-500 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 rounded transition-colors"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onChooseNextStep && onChooseNextStep(nodeId, v.id, color.handleColor)
                    }
                    className="w-full py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-purple-400 dark:hover:border-purple-600 hover:bg-purple-50/30 dark:hover:bg-purple-950/20 text-xs font-semibold text-[#0090FF] dark:text-[#38BDF8] flex items-center justify-center gap-1.5 transition-all shadow-2xs"
                  >
                    <span>Choose Next Step</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* 4. Add New Variation Button */}
        <div>
          <button
            type="button"
            onClick={handleAddVariation}
            disabled={variations.length >= 10}
            className="w-full py-2.5 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-purple-400 dark:hover:border-purple-600 hover:bg-purple-50/40 dark:hover:bg-purple-950/20 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed group"
          >
            <Plus className="w-4 h-4 text-slate-400 group-hover:text-purple-500 transition-colors" />
            <span>
              {variations.length >= 10 ? 'Maximum 10 variations reached' : '+ New Variation'}
            </span>
          </button>
        </div>

        {/* 5. Validation Alert Box if total !== 100% */}
        {totalAssigned !== 100 && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Traffic Allocation Warning</span>
            </div>
            <p className="text-[11px] text-amber-700 dark:text-amber-300 leading-snug">
              Total assigned traffic must equal <strong>100%</strong> before setting this automation
              Live. Current total is <strong>{totalAssigned}%</strong> ({100 - totalAssigned > 0 ? `${100 - totalAssigned}% unassigned` : `${totalAssigned - 100}% overallocated`}).
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

