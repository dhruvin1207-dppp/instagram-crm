import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import {
  ArrowRightToLine,
  Copy,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
} from 'lucide-react';
import { FlowNodeData } from '../types';

export const StartAutomationNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as FlowNodeData;
  const selectedId = nodeData.selectedAutomationId || nodeData.linkedAutomationId;
  const targetName = nodeData.selectedAutomationName || nodeData.linkedAutomationName;
  const status = nodeData.selectedAutomationStatus || (selectedId ? 'active' : undefined);
  const executionMode = nodeData.executionMode || 'wait';

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onOpenPickAutomation) {
      nodeData.onOpenPickAutomation(id);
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
      className={`relative w-72 rounded-2xl bg-white dark:bg-slate-900 shadow-md border transition-all select-none group ${
        selected
          ? 'border-lime-500 ring-2 ring-lime-400/30 shadow-lg'
          : 'border-slate-200/90 dark:border-slate-800 hover:border-lime-400/80'
      }`}
    >
      {/* Floating Action Controls on Top (Duplicate & Delete) */}
      <div
        className={`absolute -top-9 right-2 flex items-center gap-1 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 px-1 py-0.5 z-20 transition-opacity ${
          selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto'
        }`}
      >
        <button
          type="button"
          onClick={handleDuplicate}
          title="Duplicate this node"
          className="p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          title="Delete this node"
          className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Target Connection Handle (Input from Previous Step) */}
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3.5 !h-3.5 !bg-lime-500 !border-2 !border-white dark:!border-slate-900 !-left-2 shadow-xs"
      />

      {/* Node Header (ManyChat Light Green Style) */}
      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-t-2xl border-b border-lime-200/70 dark:border-lime-900/50 bg-[#eefadc] dark:bg-lime-950/40">
        <div className="w-6 h-6 rounded-lg bg-lime-500 flex items-center justify-center text-white shrink-0 shadow-xs">
          <ArrowRightToLine className="w-3.5 h-3.5 text-slate-900 stroke-[2.5]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
            Start Automation
          </p>
          <p className="text-[10px] text-lime-900/70 dark:text-lime-300/70 font-medium leading-none mt-0.5">
            Chain Workflow
          </p>
        </div>
      </div>

      {/* Node Body */}
      <div className="p-3.5 space-y-3">
        {selectedId && targetName ? (
          <div
            onClick={handleClick}
            className="p-3 bg-slate-50 dark:bg-slate-800/60 hover:bg-lime-50/50 dark:hover:bg-lime-950/20 border border-slate-200 dark:border-slate-700 hover:border-lime-300 dark:hover:border-lime-700/60 rounded-xl transition-all cursor-pointer group/card"
          >
            <div className="flex items-center justify-between gap-1.5 mb-1.5">
              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider ${
                    status === 'active'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                >
                  {status === 'active' ? 'LIVE' : 'DRAFT'}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                  {executionMode === 'wait' ? 'Wait for Child' : 'Independent'}
                </span>
              </div>
              <span className="text-[10px] text-lime-700 dark:text-lime-400 font-semibold opacity-0 group-hover/card:opacity-100 transition-opacity">
                Change
              </span>
            </div>

            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {targetName}
            </p>

            {nodeData.selectedAutomationTrigger && (
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Trigger: {nodeData.selectedAutomationTrigger}
              </p>
            )}
          </div>
        ) : (
          <div
            onClick={handleClick}
            className="flex items-center justify-center p-4 border border-dashed border-slate-300 dark:border-slate-700 hover:border-lime-500 hover:bg-lime-50/30 dark:hover:bg-lime-950/20 rounded-xl cursor-pointer transition-all group/btn text-center"
          >
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 group-hover/btn:text-lime-700 dark:group-hover/btn:text-lime-400 transition-colors">
              Click to Select Automation
            </span>
          </div>
        )}

        {/* Next Step Connection Area */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Next Step
          </span>
        </div>
      </div>

      {/* Source Connection Handle (Next Step Output) */}
      <Handle
        type="source"
        position={Position.Right}
        id="output"
        className="!w-3.5 !h-3.5 !bg-lime-500 !border-2 !border-white dark:!border-slate-900 !-right-2 shadow-xs cursor-pointer"
      />
    </div>
  );
};
