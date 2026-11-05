import React from 'react';
import { GitCommit, Sparkles, ArrowRight, Clock } from 'lucide-react';

export const SequencesPlaceholderPage: React.FC<{ onSwitchToMyAutomations: () => void }> = ({
  onSwitchToMyAutomations,
}) => {
  return (
    <div className="flex-1 p-8 flex flex-col items-center justify-center text-center max-w-lg mx-auto select-none">
      <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-purple-600 mb-4 shadow-sm">
        <GitCommit className="w-7 h-7" />
      </div>

      <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
        Instagram Sequences
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-6">
        Sequences enable time-released messaging campaigns, nurturing Instagram leads with scheduled
        follow-ups across hours, days, or weeks within Meta's supported messaging windows.
      </p>

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-left text-xs space-y-2 mb-6 w-full">
        <p className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-purple-500" />
          <span>Scheduled Drip Sequences:</span>
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-500 dark:text-slate-400 text-[11px] pl-1">
          <li>Automated 24h follow-up message check</li>
          <li>Lead onboarding drip funnel</li>
          <li>Webinar & product launch countdown reminders</li>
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

