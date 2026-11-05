import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { GitFork, Check, X } from 'lucide-react';
import { FlowNodeData } from '../types';

export const ConditionNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as FlowNodeData;
  const conditions = nodeData.conditions || [
    { field: 'Tag', operator: 'contains', value: 'VIP' },
  ];

  return (
    <div
      className={`w-64 rounded-xl bg-white dark:bg-slate-900 shadow-md border transition-all ${
        selected
          ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-lg'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3 !h-3 !bg-indigo-500 !border-2 !border-white dark:!border-slate-900"
      />

      {/* Header */}
      <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-t-xl">
        <div className="w-5 h-5 rounded-md bg-indigo-500 flex items-center justify-center text-white shrink-0 shadow-xs">
          <GitFork className="w-3 h-3 text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 leading-none">
            Condition
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-none">
            Branching Logic
          </p>
        </div>
      </div>

      {/* Conditions summary */}
      <div className="p-3.5 space-y-2">
        {conditions.map((cond, i) => (
          <div
            key={i}
            className="p-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 rounded-md text-[11px] text-slate-700 dark:text-slate-200"
          >
            <span className="font-semibold">{cond.field}</span> {cond.operator}{' '}
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">"{cond.value}"</span>
          </div>
        ))}

        {/* Two distinct outputs: YES & NO */}
        <div className="pt-2 space-y-2 border-t border-slate-100 dark:border-slate-800">
          {/* YES branch */}
          <div className="relative flex items-center justify-between text-xs py-1">
            <span className="flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
              <Check className="w-3.5 h-3.5" /> YES
            </span>
            <Handle
              type="source"
              position={Position.Right}
              id="yes"
              className="!w-3 !h-3 !bg-emerald-500 !border-2 !border-white dark:!border-slate-900 -right-5"
            />
          </div>

          {/* NO branch */}
          <div className="relative flex items-center justify-between text-xs py-1">
            <span className="flex items-center gap-1 font-bold text-slate-500 dark:text-slate-400">
              <X className="w-3.5 h-3.5" /> NO
            </span>
            <Handle
              type="source"
              position={Position.Right}
              id="no"
              className="!w-3 !h-3 !bg-slate-400 !border-2 !border-white dark:!border-slate-900 -right-5"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

