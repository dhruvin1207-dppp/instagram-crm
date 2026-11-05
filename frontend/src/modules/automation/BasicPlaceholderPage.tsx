import React from 'react';
import { Layers, Sparkles, ArrowRight } from 'lucide-react';

export const BasicPlaceholderPage: React.FC<{ onSwitchToMyAutomations: () => void }> = ({
  onSwitchToMyAutomations,
}) => {
  return (
    <div className="flex-1 p-8 flex flex-col items-center justify-center text-center max-w-lg mx-auto select-none">
      <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 mb-4 shadow-sm">
        <Layers className="w-7 h-7" />
      </div>

      <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
        Basic Automation Builder
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-6">
        Basic Automations allow setting up simplified single-step auto-replies, keyword triggers, and
        default automated greetings without building a full visual node graph.
      </p>

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-left text-xs space-y-2 mb-6 w-full">
        <p className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Upcoming Features in Basic:</span>
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-500 dark:text-slate-400 text-[11px] pl-1">
          <li>Instagram Default Welcome Message</li>
          <li>Quick Keyword-to-Link rules</li>
          <li>Out-of-office automated away replies</li>
        </ul>
      </div>

      <button
        onClick={onSwitchToMyAutomations}
        className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs shadow-md shadow-blue-500/20 flex items-center gap-2 transition-all"
      >
        <span>Go to My Automations</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};

