import React from 'react';
import { Bot, Sparkles, X, CheckCircle2 } from 'lucide-react';

interface AIUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AIUpgradeModal: React.FC<AIUpgradeModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white mb-4 shadow-lg shadow-blue-500/20">
          <Bot className="w-6 h-6" />
        </div>

        <div className="flex items-center gap-2 mb-2">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">AI Step Automation</h3>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
            UPGRADE
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
          Empower your Instagram CRM with autonomous conversational AI agents. ManyChat-style AI
          Steps will automatically understand customer questions, recommend products, and answer FAQs.
        </p>

        <div className="space-y-2 mb-6 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Autonomous contextual reply generation</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Product recommendation knowledge base</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Seamless human agent handoff in CRM inbox</span>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl text-xs shadow-md shadow-blue-500/25 transition-all"
        >
          Got It, Notify Me When Available
        </button>
      </div>
    </div>
  );
};

