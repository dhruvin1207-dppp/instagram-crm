import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Clock, Copy, Trash2 } from 'lucide-react';
import { FlowNodeData } from '../types';

export const SmartDelayNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as FlowNodeData;
  const config = nodeData.smartDelayConfig || {
    mode: 'duration',
    amount: nodeData.delayConfig?.amount ?? 23,
    unit: nodeData.delayConfig?.unit || 'hours',
    specificHoursEnabled: false,
    startTime: '08:00',
    endTime: '22:00',
    days: ['any_day'],
    dateType: 'dynamic',
    shiftEnabled: false,
    shiftValue: 1,
    shiftUnit: 'days',
  };

  const handleClick = () => {
    if (nodeData.onOpenSmartDelayConfig) {
      nodeData.onOpenSmartDelayConfig(id);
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

  // Format dynamic summary matching ManyChat reference screenshots
  const formatSummary = () => {
    if (config.mode === 'date') {
      if (config.dateType === 'dynamic') {
        const fieldName = config.customFieldName || 'Custom Field';
        if (config.shiftEnabled) {
          const sign = (config.shiftValue || 1) >= 0 ? '+' : '';
          return `Wait until ${fieldName} ${sign}${config.shiftValue || 1} ${config.shiftUnit || 'day'}`;
        }
        return `Wait until ${fieldName}`;
      } else {
        if (!config.specificDate) return 'Click to configure delay date';
        try {
          const d = new Date(config.specificDate);
          if (!isNaN(d.getTime())) {
            return `Wait until ${d.toLocaleDateString()} at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
          }
        } catch {
          // fallback
        }
        return `Wait until ${config.specificDate}`;
      }
    }

    // Duration mode
    const amount = config.amount ?? 23;
    const unit = config.unit || 'hours';
    const unitCapitalized = unit.charAt(0).toUpperCase() + unit.slice(1);

    if (config.specificHoursEnabled) {
      const start = config.startTime || '08:00';
      const end = config.endTime || '22:00';
      return `Wait at least ${amount} ${unitCapitalized} and then continue at ${start}–${end}`;
    }

    return `Wait for ${amount} ${unitCapitalized} and then continue.`;
  };

  return (
    <div
      onClick={handleClick}
      className={`group relative w-64 rounded-2xl bg-white dark:bg-slate-900 shadow-md border transition-all cursor-pointer select-none ${
        selected
          ? 'border-[#ff7052] ring-2 ring-[#ff7052]/20 shadow-lg'
          : 'border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-700'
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

      {/* Target Connection Handle (Input from Previous Step) */}
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3.5 !h-3.5 !bg-[#ff7052] !border-2 !border-white dark:!border-slate-900 !-left-2 shadow-xs"
      />

      {/* Header (Peach / Coral Theme) */}
      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-t-2xl border-b border-orange-100 dark:border-orange-900/40 bg-[#ffdfd6]/80 dark:bg-orange-950/40">
        <div className="w-5 h-5 rounded-md bg-[#ff7052] flex items-center justify-center text-white shrink-0 shadow-xs">
          <Clock className="w-3 h-3 text-white" />
        </div>
        <div className="min-w-0 flex-1 flex items-center justify-between">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight truncate">
            {nodeData.title || 'Smart Delay'}
          </p>
          <div className="flex items-center gap-1 shrink-0">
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

      {/* Node Body with Summary */}
      <div className="p-3.5">
        <p className="text-xs font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
          {formatSummary()}
        </p>
      </div>

      {/* Output Handle with "Next Step" Label */}
      <div className="relative flex justify-end items-center px-3.5 pb-2.5 pt-1 text-[11px] font-semibold text-slate-400">
        <span className="mr-3">Next Step</span>
        <Handle
          type="source"
          position={Position.Right}
          id="output"
          title="Next Step"
          className="!w-3.5 !h-3.5 !bg-[#ff7052] !border-2 !border-white dark:!border-slate-900 !-right-1.5 shadow-xs transition-transform hover:scale-125"
        />
      </div>
    </div>
  );
};
