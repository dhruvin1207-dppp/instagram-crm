import React from 'react';
import {
  Play,
  Instagram,
  Plus,
  PlayCircle,
  Bot,
  Sparkles,
  GitFork,
  Shuffle,
  Clock,
  MessageSquareText,
  MessageCircle,
  X,
  Filter,
} from 'lucide-react';

interface ComponentSelectorPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectComponent: (type: string) => void;
  onOpenAIUpgrade: () => void;
}

export const ComponentSelectorPanel: React.FC<ComponentSelectorPanelProps> = ({
  isOpen,
  onClose,
  onSelectComponent,
  onOpenAIUpgrade,
}) => {
  if (!isOpen) return null;

  return (
    <div className="absolute right-16 top-16 z-40 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 max-h-[calc(100vh-120px)] overflow-y-auto space-y-4 animate-in fade-in slide-in-from-right-4 duration-200 select-none">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
          Add Component
        </span>
        <button
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 1. Starting Step */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
          Starting Step
        </p>
        <button
          onClick={() => onSelectComponent('triggerNode')}
          className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-white dark:bg-slate-900 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 text-left transition-all group"
        >
          <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800/40 flex items-center justify-center text-blue-600 shrink-0 group-hover:scale-105 transition-transform">
            <Play className="w-3.5 h-3.5 fill-blue-600" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">Trigger</p>
            <p className="text-[10px] text-slate-400">An event that starts your automation</p>
          </div>
        </button>
      </div>

      {/* 2. Content */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
          Content
        </p>
        <div className="space-y-1.5">
          {/* Instagram */}
          <button
            onClick={() => onSelectComponent('instagramNode')}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-600 bg-white dark:bg-slate-900 hover:bg-rose-50/40 dark:hover:bg-rose-950/20 text-left transition-all group"
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 flex items-center justify-center text-white shrink-0 group-hover:scale-105 transition-transform shadow-xs">
              <Instagram className="w-3.5 h-3.5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">Instagram</p>
              <p className="text-[10px] text-slate-400">Send DM, image, link, buttons</p>
            </div>
          </button>

          {/* WhatsApp Template */}
          <button
            onClick={() => onSelectComponent('whatsappNode')}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 bg-white dark:bg-slate-900 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-left transition-all group"
          >
            <div className="w-7 h-7 rounded-lg bg-emerald-500 flex items-center justify-center text-white shrink-0 group-hover:scale-105 transition-transform shadow-xs">
              <MessageCircle className="w-3.5 h-3.5 fill-white text-emerald-500" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">WhatsApp Template</p>
              <p className="text-[10px] text-slate-400">Send WhatsApp response template</p>
            </div>
          </button>

          {/* Channel */}
          <button
            onClick={() => onSelectComponent('channelNode')}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-white dark:bg-slate-900 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 text-left transition-all group"
          >
            <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 group-hover:scale-105 transition-transform">
              <Plus className="w-3.5 h-3.5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">+ Channel</p>
              <p className="text-[10px] text-slate-400">Instagram, WhatsApp, Messenger</p>
            </div>
          </button>

          {/* Start Automation */}
          <button
            onClick={() => onSelectComponent('startAutomationNode')}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 bg-white dark:bg-slate-900 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-left transition-all group"
          >
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-800/40 flex items-center justify-center text-emerald-600 shrink-0 group-hover:scale-105 transition-transform">
              <PlayCircle className="w-3.5 h-3.5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">Start Automation</p>
              <p className="text-[10px] text-slate-400">Trigger another workflow</p>
            </div>
          </button>
        </div>
      </div>

      {/* 3. AI */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">AI</p>
        <button
          onClick={onOpenAIUpgrade}
          className="w-full flex items-center justify-between p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-gradient-to-r from-blue-50/60 via-indigo-50/60 to-purple-50/60 dark:from-blue-950/30 dark:via-indigo-950/30 dark:to-purple-950/30 text-left transition-all group hover:border-indigo-400"
        >
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shrink-0 group-hover:scale-105 transition-transform shadow-xs">
              <Bot className="w-3.5 h-3.5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">AI Step</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Let AI handle conversations
              </p>
            </div>
          </div>
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-600 text-white shrink-0 shadow-xs">
            UPGRADE
          </span>
        </button>
      </div>

      {/* 4. Logic */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">Logic</p>
        <div className="grid grid-cols-2 gap-2">
          {/* Actions */}
          <button
            onClick={() => onSelectComponent('actionNode')}
            className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-600 bg-white dark:bg-slate-900 hover:bg-amber-50/30 dark:hover:bg-amber-950/20 text-left transition-all group"
          >
            <div className="w-6 h-6 rounded-md bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-500 shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              Actions
            </span>
          </button>

          {/* Condition */}
          <button
            onClick={() => onSelectComponent('conditionNode')}
            className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600 bg-white dark:bg-slate-900 hover:bg-teal-50/30 dark:hover:bg-teal-950/20 text-left transition-all group"
          >
            <div className="w-6 h-6 rounded-md bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center text-teal-600 dark:text-teal-400 shrink-0">
              <Filter className="w-3.5 h-3.5 fill-teal-600 dark:fill-teal-400" />
            </div>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              Condition
            </span>
          </button>

          {/* Randomizer */}
          <button
            onClick={() => onSelectComponent('randomizerNode')}
            className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-purple-400 dark:hover:border-purple-600 bg-white dark:bg-slate-900 hover:bg-purple-50/30 dark:hover:bg-purple-950/20 text-left transition-all group"
          >
            <div className="w-6 h-6 rounded-md bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-500 shrink-0">
              <Shuffle className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              Randomizer
            </span>
          </button>

          {/* Smart Delay */}
          <button
            onClick={() => onSelectComponent('smartDelayNode')}
            className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-orange-400 dark:hover:border-orange-600 bg-white dark:bg-slate-900 hover:bg-orange-50/30 dark:hover:bg-orange-950/20 text-left transition-all group"
          >
            <div className="w-6 h-6 rounded-md bg-orange-50 dark:bg-orange-950/60 flex items-center justify-center text-orange-500 shrink-0">
              <Clock className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              Smart Delay
            </span>
          </button>
        </div>
      </div>

      {/* 5. Extras */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
          Extras
        </p>
        <button
          onClick={() => onSelectComponent('commentNode')}
          className="w-full flex items-center gap-3 p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-amber-400 bg-white dark:bg-slate-900 hover:bg-amber-50/30 text-left transition-all group"
        >
          <div className="w-6 h-6 rounded-md bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-500 shrink-0">
            <MessageSquareText className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">Comment</p>
            <p className="text-[10px] text-slate-400">Internal documentation sticky note</p>
          </div>
        </button>
      </div>
    </div>
  );
};

