import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Shuffle, Copy, Trash2 } from 'lucide-react';
import { FlowNodeData, RandomizerVariation } from '../types';

export const VARIATION_PALETTE = [
  { label: 'A', name: 'blue', text: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-500', lightBg: 'bg-blue-50 dark:bg-blue-950/40', border: 'border-blue-200 dark:border-blue-900/60', handleColor: '#3B82F6', trackColor: '#3B82F6' },
  { label: 'B', name: 'amber', text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500', lightBg: 'bg-amber-50 dark:bg-amber-950/40', border: 'border-amber-200 dark:border-amber-900/60', handleColor: '#F59E0B', trackColor: '#F59E0B' },
  { label: 'C', name: 'purple', text: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-500', lightBg: 'bg-purple-50 dark:bg-purple-950/40', border: 'border-purple-200 dark:border-purple-900/60', handleColor: '#8B5CF6', trackColor: '#8B5CF6' },
  { label: 'D', name: 'emerald', text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500', lightBg: 'bg-emerald-50 dark:bg-emerald-950/40', border: 'border-emerald-200 dark:border-emerald-900/60', handleColor: '#10B981', trackColor: '#10B981' },
  { label: 'E', name: 'rose', text: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-500', lightBg: 'bg-rose-50 dark:bg-rose-950/40', border: 'border-rose-200 dark:border-rose-900/60', handleColor: '#F43F5E', trackColor: '#F43F5E' },
  { label: 'F', name: 'cyan', text: 'text-cyan-600 dark:text-cyan-400', bg: 'bg-cyan-500', lightBg: 'bg-cyan-50 dark:bg-cyan-950/40', border: 'border-cyan-200 dark:border-cyan-900/60', handleColor: '#06B6D4', trackColor: '#06B6D4' },
  { label: 'G', name: 'indigo', text: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-500', lightBg: 'bg-indigo-50 dark:bg-indigo-950/40', border: 'border-indigo-200 dark:border-indigo-900/60', handleColor: '#6366F1', trackColor: '#6366F1' },
  { label: 'H', name: 'orange', text: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-500', lightBg: 'bg-orange-50 dark:bg-orange-950/40', border: 'border-orange-200 dark:border-orange-900/60', handleColor: '#EA580C', trackColor: '#EA580C' },
  { label: 'I', name: 'teal', text: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-500', lightBg: 'bg-teal-50 dark:bg-teal-950/40', border: 'border-teal-200 dark:border-teal-900/60', handleColor: '#14B8A6', trackColor: '#14B8A6' },
  { label: 'J', name: 'violet', text: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-500', lightBg: 'bg-violet-50 dark:bg-violet-950/40', border: 'border-violet-200 dark:border-violet-900/60', handleColor: '#7C3AED', trackColor: '#7C3AED' },
];

export const RandomizerNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as FlowNodeData;
  const branches: RandomizerVariation[] = nodeData.randomizerBranches || [
    { id: 'var_a', label: 'A', percentage: 33 },
    { id: 'var_b', label: 'B', percentage: 33 },
    { id: 'var_c', label: 'C', percentage: 34 },
  ];
  const isRandom = Boolean(nodeData.randomEveryTime);
  const totalAssigned = branches.reduce((sum, b) => sum + (Number(b.percentage) || 0), 0);

  const handleClick = () => {
    if (nodeData.onOpenRandomizerConfig) {
      nodeData.onOpenRandomizerConfig(id);
    } else if (nodeData.onOpenNodeConfig) {
      nodeData.onOpenNodeConfig(id);
    }
  };

  const handleDuplicate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onDuplicateNode) {
      nodeData.onDuplicateNode(id);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onDeleteNode) {
      nodeData.onDeleteNode(id);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`group relative w-60 rounded-2xl bg-white dark:bg-slate-900 shadow-md border transition-all cursor-pointer select-none ${
        selected
          ? 'border-purple-500 ring-2 ring-purple-500/20 shadow-lg'
          : 'border-slate-200 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-700'
      }`}
    >
      {/* Node action buttons on hover / selected */}
      <div
        className={`absolute -top-9 right-1 flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 shadow-md z-30 transition-opacity ${
          selected
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto'
        }`}
      >
        <button
          type="button"
          onClick={handleDuplicate}
          title="Duplicate Node"
          className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          title="Delete Node"
          className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded text-slate-500 hover:text-rose-600 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Target connection handle (incoming traffic from previous step) */}
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3.5 !h-3.5 !bg-purple-500 !border-2 !border-white dark:!border-slate-900 !-left-2 shadow-xs"
      />

      {/* Header */}
      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-t-2xl border-b border-purple-100 dark:border-purple-900/40 bg-[#f4f0ff] dark:bg-purple-950/40">
        <div className="w-5 h-5 rounded-md bg-purple-500 flex items-center justify-center text-white shrink-0 shadow-xs">
          <Shuffle className="w-3 h-3 text-white" />
        </div>
        <div className="min-w-0 flex-1 flex items-center justify-between">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight truncate">
            {nodeData.title || 'Randomizer'}
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300">
              {isRandom ? 'Random' : 'Stable'}
            </span>
            <button
              type="button"
              onClick={handleDelete}
              title="Delete node"
              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Body: Variation Rows */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
        {branches.map((b, idx) => {
          const color = VARIATION_PALETTE[idx % VARIATION_PALETTE.length];
          return (
            <div
              key={b.id || idx}
              className="relative flex items-center justify-between px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {/* Variation Label */}
              <div className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: color.handleColor }}
                />
                <span className="font-semibold">{b.label}</span>
              </div>

              {/* Percentage & Output Connection Handle */}
              <div className="flex items-center gap-2 pr-2">
                <span className="text-slate-500 dark:text-slate-400 font-semibold text-[11px]">
                  {b.percentage}%
                </span>
                <Handle
                  type="source"
                  position={Position.Right}
                  id={b.id}
                  title={`Variation ${b.label} (${b.percentage}%)`}
                  className="!w-3.5 !h-3.5 !border-2 !border-white dark:!border-slate-900 !-right-1.5 shadow-xs transition-transform hover:scale-125"
                  style={{ backgroundColor: color.handleColor }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Warning footer if total != 100% */}
      {totalAssigned !== 100 && (
        <div className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-100 dark:border-rose-900/40 rounded-b-2xl text-[10px] text-rose-600 dark:text-rose-400 font-medium text-center">
          Total is {totalAssigned}% (Must equal 100%)
        </div>
      )}
    </div>
  );
};
