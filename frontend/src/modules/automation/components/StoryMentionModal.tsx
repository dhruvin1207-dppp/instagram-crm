import React, { useState } from 'react';
import {
  X,
  Camera,
  Zap,
  Sparkles,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import { BasicAutomation } from '../types';
import { PickAutomationModal } from './PickAutomationModal';
import { api } from '../../../lib/api';

interface StoryMentionModalProps {
  isOpen: boolean;
  onClose: () => void;
  automation: BasicAutomation;
  onSaved: () => void;
}

export const StoryMentionModal: React.FC<StoryMentionModalProps> = ({
  isOpen,
  onClose,
  automation,
  onSaved,
}) => {
  const [replyMode, setReplyMode] = useState<'message' | 'automation'>(
    automation.configuration?.replyMode || 'message'
  );
  const [thankYouText, setThankYouText] = useState(
    automation.configuration?.thankYouText ||
      'Hey {{first_name}}! Thanks for mentioning us in your Story. We really appreciate your support! ❤️'
  );
  const [selectedAutomationId, setSelectedAutomationId] = useState<string | undefined>(
    automation.configuration?.automationId
  );
  const [selectedAutomationName, setSelectedAutomationName] = useState<string>(
    automation.configuration?.automationId ? 'Connected Automation Workflow' : ''
  );
  const [enabled, setEnabled] = useState(automation.enabled);
  const [isPickModalOpen, setIsPickModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const insertVariable = (variable: string) => {
    setThankYouText((prev) => `${prev} {{${variable}}}`);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await api.put(`/basic-automations/${automation._id}`, {
        enabled,
        configuration: {
          replyMode,
          thankYouText,
          automationId: replyMode === 'automation' ? selectedAutomationId : undefined,
        },
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
        <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-purple-600">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Story Mention Reply
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Respond automatically when someone mentions your Instagram business account in their Story.
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Content */}
          <div className="p-6 overflow-y-auto space-y-5">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Enable Toggle Banner */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Enable Story Mention Reply
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Instantly thank customers who tag your account in their public Instagram stories.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnabled((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  enabled ? 'bg-purple-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Mode Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                Response Type
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setReplyMode('message')}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    replyMode === 'message'
                      ? 'border-purple-600 bg-purple-50/40 dark:bg-purple-950/40 ring-1 ring-purple-600'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-purple-500" />
                    <span>Send a thank you message</span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Send a quick warm greeting or appreciation message.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setReplyMode('automation')}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    replyMode === 'automation'
                      ? 'border-purple-600 bg-purple-50/40 dark:bg-purple-950/40 ring-1 ring-purple-600'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-500" />
                    <span>Connect existing automation</span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Trigger a full visual flow (e.g. promo coupon, survey).
                  </p>
                </button>
              </div>
            </div>

            {/* Option 1: Thank You Message Editor */}
            {replyMode === 'message' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Thank You Message
                  </label>
                  <span className="text-[10px] text-slate-400">
                    Supports Instagram emoji & CRM variables
                  </span>
                </div>

                <textarea
                  rows={4}
                  value={thankYouText}
                  onChange={(e) => setThankYouText(e.target.value)}
                  placeholder="Enter appreciation message..."
                  className="w-full p-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 leading-relaxed"
                />

                {/* Variable Chips */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1 mr-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    Insert variable:
                  </span>
                  {['first_name', 'last_name', 'username', 'full_name'].map((variable) => (
                    <button
                      key={variable}
                      type="button"
                      onClick={() => insertVariable(variable)}
                      className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors border border-slate-200 dark:border-slate-700"
                    >
                      +{`{${variable}}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Option 2: Select Automation */}
            {replyMode === 'automation' && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Connected Workflow
                </p>
                {selectedAutomationId ? (
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Zap className="w-4 h-4 text-purple-600" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {selectedAutomationName || 'Selected Automation'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPickModalOpen(true)}
                      className="text-xs text-purple-600 hover:text-purple-700 font-semibold"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsPickModalOpen(true)}
                    className="w-full py-3 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 hover:border-purple-500 text-xs font-semibold text-purple-600 dark:text-purple-400 hover:bg-purple-50/50 dark:hover:bg-purple-950/20 flex items-center justify-center gap-2 transition-all"
                  >
                    <Zap className="w-4 h-4" />
                    <span>Choose an Automation Workflow</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/30 dark:bg-slate-900/30">
            <div className="text-[11px] text-slate-400">
              Only public story mentions trigger automated replies.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="px-5 py-2 text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-md shadow-purple-500/20 transition-all flex items-center gap-1.5"
              >
                {isSaving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <PickAutomationModal
        isOpen={isPickModalOpen}
        onClose={() => setIsPickModalOpen(false)}
        selectedAutomationId={selectedAutomationId}
        onSelect={(id, name) => {
          setSelectedAutomationId(id);
          setSelectedAutomationName(name);
        }}
      />
    </>
  );
};

