import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Clock } from 'lucide-react';
import { FlowNodeData } from '../types';

export const SmartDelayNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as FlowNodeData;
  const delay = nodeData.delayConfig || { amount: 15, unit: 'minutes' };

  return (
    <div
      className={`w-64 rounded-xl bg-white dark:bg-slate-900 shadow-md border transition-all ${
        selected
          ? 'border-orange-500 ring-2 ring-orange-500/20 shadow-lg'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3 !h-3 !bg-orange-500 !border-2 !border-white dark:!border-slate-900"
      />

      <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-orange-50/50 dark:bg-orange-950/30 rounded-t-xl">
        <div className="w-5 h-5 rounded-md bg-orange-500 flex items-center justify-center text-white shrink-0 shadow-xs">
          <Clock className="w-3 h-3 text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 leading-none">
            Smart Delay
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-none">
            Timer & Delay
          </p>
        </div>
      </div>

      <div className="p-3.5">
        <div className="p-2.5 bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-800/50 rounded-lg text-center">
          <p className="text-xs font-bold text-orange-900 dark:text-orange-200">
            Wait for {delay.amount} {delay.unit}
          </p>
        </div>
      </div>

      <div className="relative flex justify-end px-3 pb-2 text-[10px] font-semibold text-slate-400 items-center gap-1">
        <span>Next Step</span>
        <Handle
          type="source"
          position={Position.Right}
          id="output"
          className="!w-3 !h-3 !bg-orange-500 !border-2 !border-white dark:!border-slate-900"
        />
      </div>
    </div>
  );
};

