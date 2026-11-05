import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Edit2,
  Check,
  ChevronDown,
  X,
  Plus,
  AlertCircle,
  Instagram,
} from 'lucide-react';
import { LiveCommentsTriggerConfig, LiveCommentsMatchType } from '../types';
import {
  LIVE_COMMENTS_OPTIONS,
  getLiveCommentsOptionLabel,
} from '../utils/liveCommentEvaluator';

interface LiveCommentsConfigProps {
  initialConfig?: Partial<LiveCommentsTriggerConfig>;
  onSave: (config: LiveCommentsTriggerConfig) => void;
  onBack: () => void;
  connectedAccountUsername?: string | null;
}

export const LiveCommentsConfig: React.FC<LiveCommentsConfigProps> = ({
  initialConfig,
  onSave,
  onBack,
}) => {
  // Trigger instance name (e.g. "Live Comments #1")
  const [triggerName, setTriggerName] = useState(
    initialConfig?.trigger_name || initialConfig?.name || 'Live Comments #1'
  );
  const [isEditingName, setIsEditingName] = useState(false);

  // Match type dropdown state
  const [matchType, setMatchType] = useState<LiveCommentsMatchType>(
    initialConfig?.match_type || 'MESSAGE_IS'
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Keywords state
  const [keywords, setKeywords] = useState<string[]>(
    initialConfig?.keywords && initialConfig.keywords.length > 0
      ? initialConfig.keywords
      : ['price', 'details', 'interested']
  );
  const [isAddingKeyword, setIsAddingKeyword] = useState(false);
  const [keywordInput, setKeywordInput] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');

  // Validation
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSavedFeedback, setIsSavedFeedback] = useState(false);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Add keyword handler
  const handleAddKeyword = () => {
    const trimmed = keywordInput.trim();
    if (!trimmed) {
      setIsAddingKeyword(false);
      return;
    }

    const exists = keywords.some(
      (k) => k.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setValidationError(`Keyword "${trimmed}" is already in the list.`);
      return;
    }

    setValidationError(null);
    setKeywords([...keywords, trimmed]);
    setKeywordInput('');
    setIsAddingKeyword(false);
  };

  // Remove keyword handler
  const handleRemoveKeyword = (index: number) => {
    setKeywords(keywords.filter((_, i) => i !== index));
    if (editingIndex === index) {
      setEditingIndex(null);
    }
  };

  // Save edited keyword
  const handleSaveEditedKeyword = (index: number) => {
    const trimmed = editingText.trim();
    if (!trimmed) {
      handleRemoveKeyword(index);
      return;
    }

    const duplicate = keywords.some(
      (k, i) => i !== index && k.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setValidationError(`Keyword "${trimmed}" already exists.`);
      return;
    }

    setValidationError(null);
    const updated = [...keywords];
    updated[index] = trimmed;
    setKeywords(updated);
    setEditingIndex(null);
  };

  // Save button handler
  const handleSave = () => {
    setValidationError(null);

    // If matching rule requires keywords, validate at least one keyword is present
    if (matchType !== 'ANY_MESSAGE_OR_REACTION' && keywords.length === 0) {
      setValidationError('Please add at least one keyword for this matching rule.');
      return;
    }

    const finalName = triggerName.trim() || 'Live Comments #1';
    setIsSavedFeedback(true);

    onSave({
      name: 'User comments on your Live',
      trigger_name: finalName,
      match_type: matchType,
      keywords: matchType === 'ANY_MESSAGE_OR_REACTION' ? [] : keywords,
      configured: true,
    });

    setTimeout(() => {
      setIsSavedFeedback(false);
    }, 1500);
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Light Green ManyChat Header (Screenshot 1 & 2) */}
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

      {/* Main Content Body */}
      <div className="flex-1 overflow-y-auto p-5 flex flex-col justify-between">
        <div className="space-y-4">
          {/* Validation banner */}
          {validationError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Section Heading */}
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Trigger replies with these keywords
            </h3>
          </div>

          {/* Dropdown Selector (Matching Image 1 & Image 2) */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium py-1 px-2 -ml-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span>{getLiveCommentsOptionLabel(matchType)}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  dropdownOpen ? 'rotate-180 text-slate-700' : ''
                }`}
              />
            </button>

            {/* Dropdown Menu (Image 2) */}
            {dropdownOpen && (
              <div className="absolute left-0 top-full mt-1 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg z-50 py-1.5 overflow-hidden animate-in fade-in duration-100">
                {LIVE_COMMENTS_OPTIONS.map((opt) => {
                  const isSelected = matchType === opt.type;
                  return (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => {
                        setMatchType(opt.type);
                        setDropdownOpen(false);
                        setValidationError(null);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Keyword Management Area (Hidden if ANY_MESSAGE_OR_REACTION) */}
          {matchType === 'ANY_MESSAGE_OR_REACTION' ? (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-500 dark:text-slate-400 space-y-1">
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                Trigger on any comment or reaction
              </p>
              <p className="text-[11px] leading-relaxed">
                Automation will start whenever any user comments or sends a reaction on your Instagram Live. No keywords required.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Keyword Chips List */}
              <div className="flex flex-wrap items-center gap-1.5 min-h-[32px]">
                {keywords.map((kw, idx) => (
                  <div key={idx}>
                    {editingIndex === idx ? (
                      <div className="flex items-center gap-1 bg-white dark:bg-slate-800 border border-emerald-400 rounded-lg px-2 py-1 shadow-2xs">
                        <input
                          type="text"
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveEditedKeyword(idx);
                            if (e.key === 'Escape') setEditingIndex(null);
                          }}
                          className="text-xs bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none w-20"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEditedKeyword(idx)}
                          className="text-emerald-600 hover:text-emerald-700"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 group">
                        <span
                          onClick={() => {
                            setEditingIndex(idx);
                            setEditingText(kw);
                          }}
                          className="cursor-pointer hover:underline"
                          title="Click to edit keyword"
                        >
                          {kw}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveKeyword(idx)}
                          className="text-slate-400 hover:text-rose-500 rounded-full transition-colors ml-0.5"
                          title="Remove keyword"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>
                ))}

                {/* Inline Keyword Input Box */}
                {isAddingKeyword ? (
                  <div className="flex items-center gap-1 bg-white dark:bg-slate-800 border border-emerald-400 rounded-lg px-2 py-1 shadow-2xs">
                    <input
                      type="text"
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddKeyword();
                        if (e.key === 'Escape') {
                          setIsAddingKeyword(false);
                          setKeywordInput('');
                        }
                      }}
                      placeholder="Add keyword..."
                      className="text-xs bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none w-28"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleAddKeyword}
                      className="text-emerald-600 hover:text-emerald-700 p-0.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingKeyword(false);
                        setKeywordInput('');
                      }}
                      className="text-slate-400 hover:text-slate-600 p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  /* + Keyword Button (Matching Image 1) */
                  <button
                    type="button"
                    onClick={() => setIsAddingKeyword(true)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-750 transition-all shadow-2xs active:scale-[0.98]"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                    <span>Keyword</span>
                  </button>
                )}
              </div>

              {/* Helper text (Matching Image 1) */}
              <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed pt-1">
                Keywords are not case-sensitive, e.g. 'Hello' and 'hello' are recognised as the same.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Save Button (Screenshot 1 & 2) */}
        <div className="pt-6 mt-auto border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleSave}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-all shadow-xs flex items-center justify-center gap-1.5 ${
              isSavedFeedback
                ? 'bg-emerald-600 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white active:scale-[0.99]'
            }`}
          >
            {isSavedFeedback ? (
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

