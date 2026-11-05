import React, { useState } from 'react';
import {
  ArrowLeft,
  Edit2,
  Check,
  ChevronDown,
  X,
  Plus,
  AlertCircle,
  Type,
  Instagram,
  Trash2,
} from 'lucide-react';
import {
  UserSendsMessageTriggerConfig,
  MessageCondition,
  MessageOperator,
} from '../types';
import { OPERATOR_OPTIONS, OPERATOR_LABELS } from '../utils/conditionEvaluator';

interface UserSendsMessageConfigProps {
  initialConfig?: Partial<UserSendsMessageTriggerConfig>;
  onSave: (config: UserSendsMessageTriggerConfig) => void;
  onBack: () => void;
  connectedAccountUsername?: string | null;
}

export const UserSendsMessageConfig: React.FC<UserSendsMessageConfigProps> = ({
  initialConfig,
  onSave,
  onBack,
  connectedAccountUsername,
}) => {
  // Screen state: 'SELECT_WAY' (Image 2) or 'KEYWORD_CONDITIONS' (Images 3, 4, 5)
  // If already configured or already has keywords/conditions, start in KEYWORD_CONDITIONS screen
  const [screen, setScreen] = useState<'SELECT_WAY' | 'KEYWORD_CONDITIONS'>(
    initialConfig?.configured ||
      (initialConfig?.keywords && initialConfig.keywords.length > 0) ||
      (initialConfig?.conditions && initialConfig.conditions.length > 0)
      ? 'KEYWORD_CONDITIONS'
      : 'SELECT_WAY'
  );

  // Trigger Name
  const [triggerName, setTriggerName] = useState(
    initialConfig?.name || 'User sends a message'
  );
  const [isEditingName, setIsEditingName] = useState(false);

  // Keywords State
  const [keywords, setKeywords] = useState<string[]>(
    initialConfig?.keywords || []
  );
  const [isAddingKeyword, setIsAddingKeyword] = useState(false);
  const [keywordInput, setKeywordInput] = useState('');
  const [editingKeywordIndex, setEditingKeywordIndex] = useState<number | null>(null);
  const [editingKeywordText, setEditingKeywordText] = useState('');

  // Message Conditions State
  const [conditions, setConditions] = useState<MessageCondition[]>(
    initialConfig?.conditions || []
  );
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Validation
  const [validationError, setValidationError] = useState<string | null>(null);

  // Add a new keyword
  const handleAddKeyword = () => {
    const trimmed = keywordInput.trim();
    if (!trimmed) {
      setIsAddingKeyword(false);
      return;
    }

    // Check for duplicates (case-insensitive)
    const exists = keywords.some(
      (k) => k.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setValidationError(`Keyword "${trimmed}" is already added.`);
      return;
    }

    setValidationError(null);
    setKeywords([...keywords, trimmed]);
    setKeywordInput('');
    setIsAddingKeyword(false);
  };

  // Remove a keyword
  const handleRemoveKeyword = (index: number) => {
    setKeywords(keywords.filter((_, i) => i !== index));
    if (editingKeywordIndex === index) {
      setEditingKeywordIndex(null);
    }
  };

  // Save edited keyword
  const handleSaveEditedKeyword = (index: number) => {
    const trimmed = editingKeywordText.trim();
    if (!trimmed) {
      handleRemoveKeyword(index);
      return;
    }

    // Check duplicate against other keywords
    const isDup = keywords.some(
      (k, i) => i !== index && k.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDup) {
      setValidationError(`Keyword "${trimmed}" already exists.`);
      return;
    }

    setValidationError(null);
    const updated = [...keywords];
    updated[index] = trimmed;
    setKeywords(updated);
    setEditingKeywordIndex(null);
  };

  // Add a new condition
  const handleAddCondition = () => {
    setValidationError(null);
    const newCondition: MessageCondition = {
      id: `cond_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      operator: 'MESSAGE_CONTAINS',
      value: '',
    };
    setConditions([...conditions, newCondition]);
  };

  // Update condition operator
  const handleUpdateOperator = (id: string, operator: MessageOperator) => {
    setConditions(
      conditions.map((c) => (c.id === id ? { ...c, operator } : c))
    );
    setOpenDropdownId(null);
  };

  // Update condition value
  const handleUpdateValue = (id: string, value: string) => {
    setValidationError(null);
    setConditions(
      conditions.map((c) => (c.id === id ? { ...c, value } : c))
    );
  };

  // Remove condition
  const handleRemoveCondition = (id: string) => {
    setConditions(conditions.filter((c) => c.id !== id));
    if (openDropdownId === id) setOpenDropdownId(null);
  };

  // Create / Save handler
  const handleCreate = () => {
    setValidationError(null);

    // Validate: At least 1 keyword OR at least 1 condition
    const hasKeywords = keywords.length > 0;
    const hasConditions = conditions.length > 0;

    if (!hasKeywords && !hasConditions) {
      setValidationError(
        'Please enter at least one keyword or add a message condition.'
      );
      return;
    }

    // Validate: If conditions exist, none can be empty
    if (hasConditions) {
      const emptyCond = conditions.find((c) => !c.value || c.value.trim() === '');
      if (emptyCond) {
        setValidationError(
          'Please enter comparison text for all message conditions, or delete unused ones.'
        );
        return;
      }
    }

    const finalConfig: UserSendsMessageTriggerConfig = {
      name: triggerName.trim() || 'User sends a message',
      keywords: keywords.map((k) => k.trim()),
      conditions: conditions.map((c) => ({
        ...c,
        value: c.value.trim(),
      })),
      condition_logic: 'AND',
      configured: true,
    };

    onSave(finalConfig);
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 select-none">
      {/* Light Green Header (ManyChat Reference) */}
      <div className="bg-[#EBF8F2] dark:bg-emerald-950/70 border-b border-emerald-100 dark:border-emerald-900/50 p-3.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              if (screen === 'KEYWORD_CONDITIONS' && !initialConfig?.configured) {
                setScreen('SELECT_WAY');
              } else {
                onBack();
              }
            }}
            className="p-1 rounded-md text-slate-700 dark:text-slate-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors shrink-0"
            title="Back"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          </button>

          {/* Instagram logo icon */}
          <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 p-[1px] flex items-center justify-center shrink-0 shadow-2xs">
            <div className="w-full h-full bg-white dark:bg-slate-900 rounded-[5px] flex items-center justify-center">
              <Instagram className="w-3.5 h-3.5 text-rose-500" />
            </div>
          </div>

          {/* Editable Trigger Name */}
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

      {/* ================= SCREEN 1: Select a way to trigger automation (Image 2) ================= */}
      {screen === 'SELECT_WAY' && (
        <div className="flex-1 overflow-y-auto p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Select a way to trigger automation
              </h3>
            </div>

            {/* ONLY ONE OPTION: Detect specific words in a message */}
            <div
              onClick={() => setScreen('KEYWORD_CONDITIONS')}
              className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 bg-white dark:bg-slate-900/60 hover:bg-emerald-50/20 dark:hover:bg-emerald-950/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs flex items-center gap-3.5"
            >
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/50 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors shrink-0">
                <span className="text-sm font-semibold tracking-tight">Aa</span>
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                  Detect specific words in a message
                </h4>
              </div>
            </div>
          </div>

          {/* Bottom Cancel Button */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onBack}
              className="w-full py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ================= SCREEN 2: Keyword & Condition Builder (Images 3, 4, 5) ================= */}
      {screen === 'KEYWORD_CONDITIONS' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Scrollable Content Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {validationError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{validationError}</span>
              </div>
            )}

            {/* 1. Keyword Configuration Section (Image 3) */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                If message contains
              </label>

              {/* Keyword chips list */}
              <div className="flex flex-wrap items-center gap-1.5 min-h-[32px]">
                {keywords.map((kw, idx) => (
                  <div key={idx} className="relative group">
                    {editingKeywordIndex === idx ? (
                      <div className="flex items-center gap-1 bg-white dark:bg-slate-800 border border-blue-500 rounded-lg px-2 py-1 shadow-2xs">
                        <input
                          type="text"
                          value={editingKeywordText}
                          onChange={(e) => setEditingKeywordText(e.target.value)}
                          onBlur={() => handleSaveEditedKeyword(idx)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveEditedKeyword(idx);
                            if (e.key === 'Escape') setEditingKeywordIndex(null);
                          }}
                          className="text-xs bg-transparent text-slate-800 dark:text-slate-100 focus:outline-none w-20"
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
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 transition-all hover:border-slate-300">
                        <span
                          onClick={() => {
                            setEditingKeywordIndex(idx);
                            setEditingKeywordText(kw);
                          }}
                          className="cursor-pointer hover:underline"
                          title="Click to edit keyword"
                        >
                          {kw}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveKeyword(idx);
                          }}
                          className="p-0.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                          title="Remove keyword"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>
                ))}

                {/* Inline Keyword Input when adding */}
                {isAddingKeyword ? (
                  <div className="flex items-center gap-1 bg-white dark:bg-slate-800 border border-blue-500 rounded-lg px-2 py-1 shadow-2xs animate-in fade-in duration-100">
                    <input
                      type="text"
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddKeyword();
                        }
                        if (e.key === 'Escape') {
                          setIsAddingKeyword(false);
                          setKeywordInput('');
                        }
                      }}
                      placeholder="Type keyword & Enter"
                      className="text-xs bg-transparent text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none w-32"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleAddKeyword}
                      className="text-blue-600 hover:text-blue-700 p-0.5"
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
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingKeyword(true);
                      setKeywordInput('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 hover:border-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 transition-all shadow-2xs"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                    <span>Keyword</span>
                  </button>
                )}
              </div>

              {/* Helper text */}
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Keywords are not case-sensitive, e.g. &apos;Hello&apos; and &apos;hello&apos; are recognised as the same.
              </p>
            </div>

            {/* 2. Message Conditions Section (Images 4 & 5) */}
            {conditions.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {conditions.map((condition, idx) => (
                  <React.Fragment key={condition.id}>
                    {/* Condition Card */}
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 shadow-2xs relative space-y-2.5">
                      {/* Operator selector button + Delete button */}
                      <div className="flex items-center justify-between">
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenDropdownId(
                                openDropdownId === condition.id ? null : condition.id
                              )
                            }
                            className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                          >
                            <span>{OPERATOR_LABELS[condition.operator]}</span>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          </button>

                          {/* Operator Dropdown Menu (Image 4) */}
                          {openDropdownId === condition.id && (
                            <div className="absolute left-0 top-full mt-1.5 w-60 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-1.5 z-40 animate-in fade-in duration-100">
                              {OPERATOR_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateOperator(condition.id, opt.id)}
                                  className={`w-full text-left px-3.5 py-2 text-xs font-medium transition-colors flex items-center justify-between ${
                                    condition.operator === opt.id
                                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                                  }`}
                                >
                                  <span>{opt.label}</span>
                                  {condition.operator === opt.id && (
                                    <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Delete condition button */}
                        <button
                          type="button"
                          onClick={() => handleRemoveCondition(condition.id)}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                          title="Delete condition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Text Input (Placeholder: Add text) */}
                      <div>
                        <input
                          type="text"
                          value={condition.value}
                          onChange={(e) => handleUpdateValue(condition.id, e.target.value)}
                          placeholder="Add text"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                        />
                      </div>
                    </div>

                    {/* AND Connector between multiple conditions (Image 5) */}
                    {idx < conditions.length - 1 && (
                      <div className="flex items-center justify-center py-0.5">
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                          and
                        </span>
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            )}

            {/* + Message Condition button */}
            <div className="pt-1">
              <button
                type="button"
                onClick={handleAddCondition}
                className="w-full py-2.5 px-3 border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 transition-all flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Message Condition</span>
              </button>
            </div>
          </div>

          {/* Fixed Footer: Cancel & Create buttons (Image 3, 5) */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex-1 py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors border border-slate-200 dark:border-slate-700 text-center"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreate}
              className="flex-1 py-2 px-3 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] rounded-lg transition-all shadow-xs text-center"
            >
              Create
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

