import React, { useState, useRef, useEffect } from 'react';
import {
  Clock,
  Trash2,
  X,
  Copy,
  ChevronUp,
  ChevronDown,
  Sparkles,
  Info,
} from 'lucide-react';
import { ContentBlock } from '../types';

interface InstagramDelayConfigProps {
  block: ContentBlock;
  index: number;
  totalBlocks: number;
  onUpdateBlock: (updatedBlock: ContentBlock) => void;
  onRemoveBlock: () => void;
  onDuplicateBlock: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export const InstagramDelayConfig: React.FC<InstagramDelayConfigProps> = ({
  block,
  index,
  totalBlocks,
  onUpdateBlock,
  onRemoveBlock,
  onDuplicateBlock,
  onMoveUp,
  onMoveDown,
}) => {
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const delaySec = block.delaySeconds || block.config?.delaySeconds || 3;
  const [secondsInput, setSecondsInput] = useState<number>(delaySec);
  const popupRef = useRef<HTMLDivElement>(null);
  const triggerButtonRef = useRef<HTMLButtonElement>(null);

  // Sync state if block changes
  useEffect(() => {
    const val = block.delaySeconds || block.config?.delaySeconds || 3;
    setSecondsInput(val);
  }, [block.delaySeconds, block.config?.delaySeconds]);

  // Click outside to close popup
  useEffect(() => {
    if (!isPopupOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popupRef.current &&
        !popupRef.current.contains(e.target as Node) &&
        triggerButtonRef.current &&
        !triggerButtonRef.current.contains(e.target as Node)
      ) {
        handleSave(secondsInput);
        setIsPopupOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isPopupOpen, secondsInput]);

  const handleSave = (val: number) => {
    const safeVal = Math.max(1, Math.min(86400, Number(val) || 3));
    setSecondsInput(safeVal);
    onUpdateBlock({
      ...block,
      delaySeconds: safeVal,
      config: {
        ...(block.config || {}),
        delaySeconds: safeVal,
      },
    });
  };

  const formatDelayLabel = (sec: number): string => {
    if (sec < 60) return `Waiting ${sec} seconds`;
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    if (rem === 0) return `Waiting ${mins} minute${mins > 1 ? 's' : ''}`;
    return `Waiting ${mins}m ${rem}s`;
  };

  const PRESETS = [3, 5, 10, 15, 30, 60];

  return (
    <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-visible transition-all group">
      {/* Block Top Bar matching ManyChat */}
      <div className="px-3.5 py-2 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 dark:text-purple-400">
            <Clock className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Delay</span>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-1">
          {index > 0 && (
            <button
              type="button"
              onClick={onMoveUp}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors"
              title="Move Up"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          )}
          {index < totalBlocks - 1 && (
            <button
              type="button"
              onClick={onMoveDown}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors"
              title="Move Down"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onDuplicateBlock}
            className="p-1 text-slate-400 hover:text-blue-600 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors"
            title="Duplicate Block"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRemoveBlock}
            className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors"
            title="Delete Block"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-3 relative">
        {/* Waiting Button matching ManyChat Screenshot 2 */}
        <button
          ref={triggerButtonRef}
          type="button"
          onClick={() => setIsPopupOpen(!isPopupOpen)}
          className={`w-full py-2.5 px-4 rounded-xl border font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs ${
            isPopupOpen
              ? 'border-purple-500 bg-purple-50/50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 ring-2 ring-purple-500/20'
              : 'border-slate-200 dark:border-slate-700 hover:border-purple-400 bg-slate-50/60 hover:bg-purple-50/30 text-slate-700 dark:text-slate-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5 text-purple-500 stroke-[2.2]" />
          <span>{formatDelayLabel(secondsInput)}</span>
        </button>

        {/* Floating Delay Configuration Modal / Popover matching ManyChat Screenshot 2 */}
        {isPopupOpen && (
          <div
            ref={popupRef}
            className="absolute left-3 right-3 top-16 z-50 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-purple-600" />
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">Delay</h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleSave(secondsInput);
                  setIsPopupOpen(false);
                }}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Delay in Seconds
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={86400}
                    value={secondsInput}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setSecondsInput(isNaN(val) ? 1 : val);
                    }}
                    onBlur={() => handleSave(secondsInput)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <span className="text-xs text-slate-400 shrink-0 font-medium">sec</span>
                </div>
              </div>

              {/* Quick Presets */}
              <div>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1.5">
                  Quick Presets
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleSave(p)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        secondsInput === p
                          ? 'bg-purple-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {p}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 text-[10px] text-slate-400 flex items-start gap-1.5 leading-relaxed">
                <Info className="w-3.5 h-3.5 shrink-0 text-slate-400 mt-0.5" />
                <span>
                  Automation pauses in MongoDB job queue before sending next message. Survives server restarts.
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

