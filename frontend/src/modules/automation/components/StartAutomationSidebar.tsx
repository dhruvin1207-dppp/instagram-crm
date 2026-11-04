import React, { useState } from 'react';
import {
  ArrowRightToLine,
  X,
  Edit2,
  Check,
  RefreshCw,
  Clock,
  Layers,
  ArrowRight,
  Sparkles,
  Info,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { FlowNodeData } from '../types';

interface StartAutomationSidebarProps {
  isOpen: boolean;
  nodeId: string;
  nodeData: FlowNodeData;
  onUpdate: (updatedData: FlowNodeData) => void;
  onClose: () => void;
  onOpenPickAutomation: () => void;
}

export const StartAutomationSidebar: React.FC<StartAutomationSidebarProps> = ({
  isOpen,
  nodeId,
  nodeData,
  onUpdate,
  onClose,
  onOpenPickAutomation,
}) => {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [customTitle, setCustomTitle] = useState(nodeData.title || 'Start Automation');

  if (!isOpen) return null;

  const selectedId = nodeData.selectedAutomationId || nodeData.linkedAutomationId;
  const selectedName = nodeData.selectedAutomationName || nodeData.linkedAutomationName;
  const status = nodeData.selectedAutomationStatus || (selectedId ? 'active' : undefined);
  const executionMode: 'wait' | 'independent' = nodeData.executionMode || 'wait';

  const handleTitleSubmit = () => {
    setIsEditingTitle(false);
    onUpdate({
      ...nodeData,
      title: customTitle.trim() || 'Start Automation',
    });
  };

  const handleModeChange = (mode: 'wait' | 'independent') => {
    onUpdate({
      ...nodeData,
      executionMode: mode,
    });
  };

  return (
    <div className="w-80 md:w-96 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col h-full shadow-lg z-30 select-none animate-in slide-in-from-left-4 duration-200 shrink-0">
      {/* Header (ManyChat Light Green Style) */}
      <div className="px-4 py-3 border-b border-lime-200/70 dark:border-lime-900/50 bg-[#eefadc] dark:bg-lime-950/40 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-lime-500 flex items-center justify-center text-white shrink-0 shadow-xs">
            <ArrowRightToLine className="w-3.5 h-3.5 text-slate-900 stroke-[2.5]" />
          </div>

          {isEditingTitle ? (
            <div className="flex items-center gap-1 flex-1">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                onBlur={handleTitleSubmit}
                onKeyDown={(e) => e.key === 'Enter' && handleTitleSubmit()}
                autoFocus
                className="w-full text-xs font-bold px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-lime-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleTitleSubmit}
                className="p-1 text-emerald-600 hover:text-emerald-700"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {nodeData.title || 'Start Automation'}
              </span>
              <button
                type="button"
                onClick={() => setIsEditingTitle(true)}
                title="Edit title"
                className="text-slate-500 hover:text-slate-800 dark:hover:text-white"
              >
                <Edit2 className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* Section 1: Selected Automation */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
            Target Automation
          </label>

          {selectedId && selectedName ? (
            <div className="p-3.5 rounded-xl border border-lime-200 dark:border-lime-900/60 bg-lime-50/40 dark:bg-lime-950/20 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide ${
                    status === 'active'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                >
                  {status === 'active' ? 'LIVE' : 'DRAFT'}
                </span>
                <button
                  type="button"
                  onClick={onOpenPickAutomation}
                  className="text-xs font-semibold text-lime-700 dark:text-lime-400 hover:underline cursor-pointer"
                >
                  Change
                </button>
              </div>

              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {selectedName}
              </p>

              {nodeData.selectedAutomationTrigger && (
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  Trigger: {nodeData.selectedAutomationTrigger}
                </p>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenPickAutomation}
              className="w-full py-6 px-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-lime-500 hover:bg-lime-50/30 dark:hover:bg-lime-950/20 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl bg-lime-100 dark:bg-lime-950/60 text-lime-700 dark:text-lime-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                <ArrowRightToLine className="w-5 h-5 stroke-[2.5]" />
              </div>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover:text-lime-700 dark:group-hover:text-lime-400 transition-colors">
                Click to Select Automation
              </span>
            </button>
          )}
        </div>

        {/* Section 2: Execution Mode (Wait vs Independent) */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
            Execution Mode
          </label>
          <div className="space-y-2">
            {/* Mode 1: Wait */}
            <div
              onClick={() => handleModeChange('wait')}
              className={`p-3 rounded-xl border transition-all cursor-pointer ${
                executionMode === 'wait'
                  ? 'border-lime-500 bg-lime-50/40 dark:bg-lime-950/30 ring-1 ring-lime-400/40'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                  <span>Wait for Child Automation</span>
                </span>
                <input
                  type="radio"
                  name="executionMode"
                  checked={executionMode === 'wait'}
                  onChange={() => handleModeChange('wait')}
                  className="accent-lime-600 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Parent automation pauses while child executes. When child completes successfully, parent resumes through the Next Step connection.
              </p>
            </div>

            {/* Mode 2: Independent */}
            <div
              onClick={() => handleModeChange('independent')}
              className={`p-3 rounded-xl border transition-all cursor-pointer ${
                executionMode === 'independent'
                  ? 'border-lime-500 bg-lime-50/40 dark:bg-lime-950/30 ring-1 ring-lime-400/40'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Run Independently</span>
                </span>
                <input
                  type="radio"
                  name="executionMode"
                  checked={executionMode === 'independent'}
                  onChange={() => handleModeChange('independent')}
                  className="accent-lime-600 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Child automation starts in the background. Parent automation immediately continues forward to its Next Step without pausing.
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Next Step Connection */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
            Next Step
          </label>
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Choose Next Step
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
              Connect the output handle on the right side of this node to any downstream step you want to trigger after this automation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

