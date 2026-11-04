import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Shuffle } from 'lucide-react';
import { FlowNodeData } from '../types';

export const RandomizerNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as FlowNodeData;
  const branches = nodeData.randomizerBranches || [
    { id: 'branch_a', label: 'Variation A', percentage: 50 },
    { id: 'branch_b', label: 'Variation B', percentage: 50 },
  ];

  return (
    <div
      className={`w-64 rounded-xl bg-white dark:bg-slate-900 shadow-md border transition-all ${
        selected
          ? 'border-purple-500 ring-2 ring-purple-500/20 shadow-lg'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3 !h-3 !bg-purple-500 !border-2 !border-white dark:!border-slate-900"
      />

      {/* Header */}
      <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-purple-50/50 dark:bg-purple-950/30 rounded-t-xl">
        <div className="w-5 h-5 rounded-md bg-purple-500 flex items-center justify-center text-white shrink-0 shadow-xs">
          <Shuffle className="w-3 h-3 text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 leading-none">
            Randomizer
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-none">
            A/B Split Test
          </p>
        </div>
      </div>

      {/* Branches with individual handles */}
      <div className="p-3.5 space-y-2.5">
        {branches.map((b) => (
          <div key={b.id} className="relative flex items-center justify-between text-xs py-1">
            <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
              {b.label}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-bold text-purple-600 dark:text-purple-400 text-[11px]">
                {b.percentage}%
              </span>
              <Handle
                type="source"
                position={Position.Right}
                id={b.id}
                className="!w-3 !h-3 !bg-purple-500 !border-2 !border-white dark:!border-slate-900 -right-5"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

