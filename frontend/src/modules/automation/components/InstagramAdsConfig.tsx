import React, { useState } from 'react';
import {
  ArrowLeft,
  Edit2,
  Check,
  Instagram,
  ExternalLink,
} from 'lucide-react';
import { InstagramAdsTriggerConfig } from '../types';

interface InstagramAdsConfigProps {
  initialConfig?: Partial<InstagramAdsTriggerConfig>;
  onSave: (config: InstagramAdsTriggerConfig) => void;
  onBack: () => void;
}

export const InstagramAdsConfig: React.FC<InstagramAdsConfigProps> = ({
  initialConfig,
  onSave,
  onBack,
}) => {
  const [triggerName, setTriggerName] = useState(
    initialConfig?.name || 'Instagram Ads #1'
  );
  const [isEditingName, setIsEditingName] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const handleSave = () => {
    const finalName = triggerName.trim() || 'Instagram Ads #1';
    setIsSaved(true);
    onSave({
      name: finalName,
      configured: true,
    });
    setTimeout(() => {
      setIsSaved(false);
    }, 2000);
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Light Green ManyChat Header */}
      <div className="bg-[#EBF8F2] dark:bg-emerald-950/70 border-b border-emerald-100 dark:border-emerald-900/50 p-3.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="p-1 rounded-md text-slate-700 dark:text-slate-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
            title="Back"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          </button>

          {/* Instagram Icon */}
          <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 p-[1px] shrink-0 flex items-center justify-center shadow-2xs">
            <div className="w-full h-full bg-white dark:bg-slate-900 rounded-[5px] flex items-center justify-center">
              <Instagram className="w-3 h-3 text-rose-500" />
            </div>
          </div>

          {isEditingName ? (
            <div className="flex items-center gap-1 flex-1">
              <input
                type="text"
                value={triggerName}
                onChange={(e) => setTriggerName(e.target.value)}
                onBlur={() => setIsEditingName(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setIsEditingName(false);
                }}
                className="w-full text-xs font-bold bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded px-1.5 py-0.5 text-slate-900 dark:text-slate-100 focus:outline-none"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setIsEditingName(false)}
                className="p-1 text-emerald-600 hover:text-emerald-700"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div
              onClick={() => setIsEditingName(true)}
              className="flex items-center gap-1.5 cursor-pointer group truncate"
              title="Click to rename"
            >
              <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                {triggerName}
              </h2>
              <Edit2 className="w-3 h-3 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shrink-0 opacity-80" />
            </div>
          )}
        </div>
      </div>

      {/* Main Instructional Content Body */}
      <div className="flex-1 overflow-y-auto p-5 flex flex-col justify-between">
        <div className="space-y-5">
          {/* Main Title Heading */}
          <h3 className="text-[13px] font-bold text-slate-900 dark:text-slate-100 leading-snug">
            Message will be sent to customers when they click on your ads
          </h3>

          {/* Numbered Steps */}
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="flex items-start gap-2">
              <span className="font-semibold text-slate-900 dark:text-white shrink-0">1.</span>
              <p>
                <strong className="font-semibold text-slate-900 dark:text-white">Save this trigger.</strong>
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="font-semibold text-slate-900 dark:text-white shrink-0">2.</span>
              <p>
                <strong className="font-semibold text-slate-900 dark:text-white">Add content that will be sent when users click on your ads.</strong> Ensure that you attach at least one Quick Reply to the very first message.
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="font-semibold text-slate-900 dark:text-white shrink-0">3.</span>
              <p>
                <strong className="font-semibold text-slate-900 dark:text-white">Set your automation live.</strong>
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="font-semibold text-slate-900 dark:text-white shrink-0">4.</span>
              <p>
                <strong className="font-semibold text-slate-900 dark:text-white">Choose this automation in your Ads Manager.</strong> Ensure your Ads trigger is active in ManyChat. Otherwise, you won't see a specific flow in Ads Manager.
              </p>
            </div>
          </div>

          {/* Learn More Link */}
          <div className="pt-1">
            <a
              href="https://help.manychat.com/hc/en-us/articles/360001083434-Instagram-Ads"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline"
            >
              <span>Learn more</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Bottom Save Button */}
        <div className="pt-6 mt-auto border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleSave}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-all shadow-xs flex items-center justify-center gap-1.5 ${
              isSaved
                ? 'bg-emerald-600 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white active:scale-[0.99]'
            }`}
          >
            {isSaved ? (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Saved</span>
              </>
            ) : (
              <span>Save</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

