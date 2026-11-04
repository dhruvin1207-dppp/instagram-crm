import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Trash2,
  AlignLeft,
  Mail,
  Phone,
  ListFilter,
  Hash,
  User,
  Globe,
  Image as ImageIcon,
  Calendar,
  Clock,
  Zap,
  ChevronDown,
  Search,
  Plus,
  Info,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { ContentBlock, DataCollectionReplyType, MultipleChoiceOption } from '../types';
import { api } from '../../../lib/api';

interface EditDataCollectionPanelProps {
  block: ContentBlock;
  onUpdate: (updatedBlock: ContentBlock) => void;
  onDelete: (blockId: string) => void;
  onClose: () => void;
}

interface ReplyTypeOption {
  value: DataCollectionReplyType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const REPLY_TYPE_OPTIONS: ReplyTypeOption[] = [
  { value: 'Text', label: 'Text', icon: AlignLeft },
  { value: 'Email', label: 'Email', icon: Mail },
  { value: 'Phone', label: 'Phone', icon: Phone },
  { value: 'Multiple Choice', label: 'Multiple Choice', icon: ListFilter },
  { value: 'Number', label: 'Number', icon: Hash },
  { value: 'First name', label: 'First name', icon: User },
  { value: 'Last name', label: 'Last name', icon: User },
  { value: 'URL', label: 'URL', icon: Globe },
  { value: 'Image', label: 'Image', icon: ImageIcon },
  { value: 'Date', label: 'Date', icon: Calendar },
  { value: 'Date and time', label: 'Date and time', icon: Clock },
];

export const EditDataCollectionPanel: React.FC<EditDataCollectionPanelProps> = ({
  block,
  onUpdate,
  onDelete,
  onClose,
}) => {
  const currentConfig = block.config || {};
  const [replyType, setReplyType] = useState<DataCollectionReplyType>(
    currentConfig.replyType || 'Text'
  );
  const [saveToCustomField, setSaveToCustomField] = useState<string>(
    currentConfig.saveToCustomField || ''
  );
  const [expirationMinutes, setExpirationMinutes] = useState<number>(
    currentConfig.expirationMinutes || 30
  );
  const [retryCount, setRetryCount] = useState<number>(
    currentConfig.retryCount || 3
  );

  // Email specific settings
  const [saveEmailToSystemField, setSaveEmailToSystemField] = useState<boolean>(
    currentConfig.saveEmailToSystemField !== undefined
      ? Boolean(currentConfig.saveEmailToSystemField)
      : true
  );
  const [emailOptIn, setEmailOptIn] = useState<boolean>(
    currentConfig.emailOptIn !== undefined ? Boolean(currentConfig.emailOptIn) : true
  );

  // Phone specific settings
  const [savePhoneAsWhatsAppId, setSavePhoneAsWhatsAppId] = useState<boolean>(
    currentConfig.savePhoneAsWhatsAppId !== undefined
      ? Boolean(currentConfig.savePhoneAsWhatsAppId)
      : true
  );
  const [savePhoneToSystemField, setSavePhoneToSystemField] = useState<boolean>(
    currentConfig.savePhoneToSystemField !== undefined
      ? Boolean(currentConfig.savePhoneToSystemField)
      : true
  );
  const [smsOptIn, setSmsOptIn] = useState<boolean>(
    currentConfig.smsOptIn !== undefined ? Boolean(currentConfig.smsOptIn) : false
  );

  // Multiple Choice specific settings
  const defaultMultipleChoiceOptions: MultipleChoiceOption[] = [
    { id: 'opt_1', label: 'Website Development' },
    { id: 'opt_2', label: 'AI Automation' },
    { id: 'opt_3', label: 'WhatsApp CRM' },
  ];
  const [allowFreeText, setAllowFreeText] = useState<boolean>(
    currentConfig.allowFreeText !== undefined ? Boolean(currentConfig.allowFreeText) : false
  );
  const [options, setOptions] = useState<MultipleChoiceOption[]>(
    currentConfig.options && currentConfig.options.length > 0
      ? currentConfig.options
      : defaultMultipleChoiceOptions
  );

  // First Name & Last Name specific settings
  const [saveToSystemField, setSaveToSystemField] = useState<boolean>(
    currentConfig.saveToSystemField !== undefined ? Boolean(currentConfig.saveToSystemField) : true
  );

  // Date & Date and Time specific settings
  const getDefaultButtonText = (type: string) => {
    if (type === 'Date') return 'Select Date';
    if (type === 'Date and time') return 'Select Date and Time';
    return '';
  };
  const [buttonText, setButtonText] = useState<string>(
    currentConfig.buttonText !== undefined
      ? currentConfig.buttonText
      : getDefaultButtonText(currentConfig.replyType || 'Text')
  );

  // Defaults for retry message based on type
  const getDefaultRetryMsg = (type: string) => {
    if (type === 'Email') return 'Please enter a correct email address, e.g. me@gmail.com';
    if (type === 'Phone')
      return 'Your phone number must contain the country and city code and be in the following format: +15417543010';
    if (type === 'Multiple Choice')
      return 'Please select one of the options below.';
    if (type === 'Number')
      return 'Please enter a number. Use digits only.';
    if (type === 'URL')
      return 'Please enter a correct URL, e.g. manychat.com';
    if (type === 'Image')
      return 'Please upload an image using Instagram (just click an icon with mountains and sun)';
    if (type === 'Date')
      return 'Please enter a valid date in DD/MM/YYYY or YYYY-MM-DD format.';
    if (type === 'Date and time')
      return 'Please enter a valid date and time (e.g. 15/11/2026 10:30 AM or 2026-11-15 14:30).';
    if (type === 'First name' || type === 'Last name')
      return '';
    return '';
  };

  const [retryMessage, setRetryMessage] = useState<string>(
    currentConfig.retryMessage !== undefined
      ? currentConfig.retryMessage
      : getDefaultRetryMsg(currentConfig.replyType || 'Text')
  );
  const [skipButtonText, setSkipButtonText] = useState<string>(
    currentConfig.skipButtonText || 'Skip'
  );

  // Dropdown toggles
  const [isReplyTypeOpen, setIsReplyTypeOpen] = useState(false);
  const [isCustomFieldOpen, setIsCustomFieldOpen] = useState(false);

  // Custom fields state
  const [customFields, setCustomFields] = useState<Array<{ _id: string; name: string; type: string }>>([]);
  const [customFieldSearch, setCustomFieldSearch] = useState('');
  const [loadingFields, setLoadingFields] = useState(false);

  const replyDropdownRef = useRef<HTMLDivElement>(null);
  const fieldDropdownRef = useRef<HTMLDivElement>(null);

  // Sync state if block changes
  useEffect(() => {
    const cfg = block.config || {};
    const type = cfg.replyType || 'Text';
    setReplyType(type);
    setSaveToCustomField(cfg.saveToCustomField || '');
    setExpirationMinutes(cfg.expirationMinutes || 30);
    setRetryCount(cfg.retryCount || 3);
    setSaveEmailToSystemField(
      cfg.saveEmailToSystemField !== undefined ? Boolean(cfg.saveEmailToSystemField) : true
    );
    setEmailOptIn(cfg.emailOptIn !== undefined ? Boolean(cfg.emailOptIn) : true);
    setSavePhoneAsWhatsAppId(
      cfg.savePhoneAsWhatsAppId !== undefined ? Boolean(cfg.savePhoneAsWhatsAppId) : true
    );
    setSavePhoneToSystemField(
      cfg.savePhoneToSystemField !== undefined ? Boolean(cfg.savePhoneToSystemField) : true
    );
    setSmsOptIn(cfg.smsOptIn !== undefined ? Boolean(cfg.smsOptIn) : false);
    setSaveToSystemField(
      cfg.saveToSystemField !== undefined ? Boolean(cfg.saveToSystemField) : true
    );
    setButtonText(
      cfg.buttonText !== undefined ? cfg.buttonText : getDefaultButtonText(type)
    );
    setAllowFreeText(cfg.allowFreeText !== undefined ? Boolean(cfg.allowFreeText) : false);
    setOptions(
      cfg.options && cfg.options.length > 0 ? cfg.options : defaultMultipleChoiceOptions
    );
    setRetryMessage(
      cfg.retryMessage !== undefined ? cfg.retryMessage : getDefaultRetryMsg(type)
    );
    setSkipButtonText(cfg.skipButtonText || 'Skip');
  }, [block]);

  // Load custom fields from backend
  useEffect(() => {
    let isMounted = true;
    const fetchFields = async () => {
      try {
        setLoadingFields(true);
        const res = await api.get('/custom-fields');
        if (isMounted && res.data && res.data.data) {
          setCustomFields(res.data.data);
        }
      } catch (err) {
        console.warn('Failed to load custom fields, using fallback options', err);
        if (isMounted) {
          setCustomFields([
            { _id: 'f1', name: 'contact_name', type: 'text' },
            { _id: 'f2', name: 'Field', type: 'text' },
            { _id: 'f3', name: 'Group size', type: 'text' },
            { _id: 'f4', name: 'Phone', type: 'number' },
            { _id: 'f5', name: 'When and where?', type: 'text' },
          ]);
        }
      } finally {
        if (isMounted) setLoadingFields(false);
      }
    };
    fetchFields();
    return () => {
      isMounted = false;
    };
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      if (replyDropdownRef.current && !replyDropdownRef.current.contains(e.target as Node)) {
        setIsReplyTypeOpen(false);
      }
      if (fieldDropdownRef.current && !fieldDropdownRef.current.contains(e.target as Node)) {
        setIsCustomFieldOpen(false);
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  const commitUpdates = (updates: Partial<{
    replyType: DataCollectionReplyType;
    saveToCustomField: string;
    expirationMinutes: number;
    retryCount: number;
    saveEmailToSystemField: boolean;
    emailOptIn: boolean;
    savePhoneAsWhatsAppId: boolean;
    savePhoneToSystemField: boolean;
    smsOptIn: boolean;
    allowFreeText: boolean;
    options: MultipleChoiceOption[];
    saveToSystemField: boolean;
    buttonText: string;
    retryMessage: string;
    skipButtonText: string;
  }>) => {
    const nextReplyType = updates.replyType !== undefined ? updates.replyType : replyType;
    const nextField = updates.saveToCustomField !== undefined ? updates.saveToCustomField : saveToCustomField;
    const nextExp = updates.expirationMinutes !== undefined ? updates.expirationMinutes : expirationMinutes;
    const nextRetry = updates.retryCount !== undefined ? updates.retryCount : retryCount;
    const nextSaveEmail = updates.saveEmailToSystemField !== undefined ? updates.saveEmailToSystemField : saveEmailToSystemField;
    const nextEmailOptIn = updates.emailOptIn !== undefined ? updates.emailOptIn : emailOptIn;
    const nextSaveWa = updates.savePhoneAsWhatsAppId !== undefined ? updates.savePhoneAsWhatsAppId : savePhoneAsWhatsAppId;
    const nextSavePhone = updates.savePhoneToSystemField !== undefined ? updates.savePhoneToSystemField : savePhoneToSystemField;
    const nextSmsOptIn = updates.smsOptIn !== undefined ? updates.smsOptIn : smsOptIn;
    const nextAllowFreeText = updates.allowFreeText !== undefined ? updates.allowFreeText : allowFreeText;
    const nextOptions = updates.options !== undefined ? updates.options : options;
    const nextSaveToSystemField =
      updates.saveToSystemField !== undefined ? updates.saveToSystemField : saveToSystemField;
    const nextButtonText = updates.buttonText !== undefined ? updates.buttonText : buttonText;
    const nextRetryMsg = updates.retryMessage !== undefined ? updates.retryMessage : retryMessage;
    const nextSkipText = updates.skipButtonText !== undefined ? updates.skipButtonText : skipButtonText;

    onUpdate({
      ...block,
      config: {
        ...(block.config || {}),
        replyType: nextReplyType,
        saveToCustomField: nextField,
        expirationMinutes: nextExp,
        retryCount: nextRetry,
        saveEmailToSystemField: nextSaveEmail,
        emailOptIn: nextEmailOptIn,
        savePhoneAsWhatsAppId: nextSaveWa,
        savePhoneToSystemField: nextSavePhone,
        smsOptIn: nextSmsOptIn,
        allowFreeText: nextAllowFreeText,
        options: nextOptions,
        saveToSystemField: nextSaveToSystemField,
        buttonText: nextButtonText,
        retryMessage: nextRetryMsg,
        skipButtonText: nextSkipText,
      },
    });
  };

  const handleSelectReplyType = (val: DataCollectionReplyType) => {
    setReplyType(val);
    setIsReplyTypeOpen(false);

    let nextRetry = retryMessage;
    if (!nextRetry || nextRetry === getDefaultRetryMsg(replyType)) {
      nextRetry = getDefaultRetryMsg(val);
      setRetryMessage(nextRetry);
    }

    const nextOptions =
      val === 'Multiple Choice' && (!options || options.length === 0)
        ? defaultMultipleChoiceOptions
        : options;

    if (val === 'Multiple Choice' && (!options || options.length === 0)) {
      setOptions(defaultMultipleChoiceOptions);
    }

    const nextButtonText = getDefaultButtonText(val);
    setButtonText(nextButtonText);

    commitUpdates({
      replyType: val,
      retryMessage: nextRetry,
      saveEmailToSystemField: val === 'Email' ? true : saveEmailToSystemField,
      emailOptIn: val === 'Email' ? true : emailOptIn,
      savePhoneAsWhatsAppId: val === 'Phone' ? true : savePhoneAsWhatsAppId,
      savePhoneToSystemField: val === 'Phone' ? true : savePhoneToSystemField,
      smsOptIn: val === 'Phone' ? false : smsOptIn,
      saveToSystemField: val === 'First name' || val === 'Last name' ? true : saveToSystemField,
      buttonText: nextButtonText,
      options: nextOptions,
      skipButtonText: skipButtonText || 'Skip',
    });
  };

  const handleAddOption = () => {
    if (options.length >= 10) return;
    const newOption: MultipleChoiceOption = {
      id: `opt_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      label: `Option ${options.length + 1}`,
    };
    const next = [...options, newOption];
    setOptions(next);
    commitUpdates({ options: next });
  };

  const handleUpdateOptionLabel = (id: string, label: string) => {
    const next = options.map((opt) => (opt.id === id ? { ...opt, label } : opt));
    setOptions(next);
    commitUpdates({ options: next });
  };

  const handleDeleteOption = (id: string) => {
    if (options.length <= 1) return;
    const next = options.filter((opt) => opt.id !== id);
    setOptions(next);
    commitUpdates({ options: next });
  };

  const handleMoveOption = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= options.length) return;
    const next = [...options];
    const temp = next[index];
    next[index] = next[targetIndex];
    next[targetIndex] = temp;
    setOptions(next);
    commitUpdates({ options: next });
  };

  const handleSelectCustomField = (fieldName: string) => {
    setSaveToCustomField(fieldName);
    setIsCustomFieldOpen(false);
    commitUpdates({ saveToCustomField: fieldName });
  };

  const handleCreateCustomField = async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      const res = await api.post('/custom-fields', {
        name: trimmed,
        type: 'text',
      });
      if (res.data?.data) {
        setCustomFields((prev) => [...prev, res.data.data]);
      }
    } catch {
      setCustomFields((prev) => [...prev, { _id: `cf_${Date.now()}`, name: trimmed, type: 'text' }]);
    }
    handleSelectCustomField(trimmed);
  };

  const selectedReplyOption =
    REPLY_TYPE_OPTIONS.find((opt) => opt.value === replyType) || REPLY_TYPE_OPTIONS[0];
  const SelectedIcon = selectedReplyOption.icon;

  const filteredFields = customFields.filter((f) =>
    f.name.toLowerCase().includes(customFieldSearch.toLowerCase().trim())
  );

  return (
    <aside className="w-[340px] shrink-0 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-xl flex flex-col z-40 animate-in slide-in-from-left-2 duration-150">
      {/* Panel Header */}
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
        <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">
          Edit Data Collection
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Reply Type Selector */}
        <div className="space-y-1.5" ref={replyDropdownRef}>
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
            Reply Type
          </label>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsReplyTypeOpen((prev) => !prev)}
              className="w-full flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-2xs transition-all"
            >
              <div className="flex items-center gap-2">
                <SelectedIcon className="w-3.5 h-3.5 text-slate-500" />
                <span>{selectedReplyOption.label}</span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  isReplyTypeOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isReplyTypeOpen && (
              <div className="absolute left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-50 p-1 animate-in fade-in duration-100">
                {REPLY_TYPE_OPTIONS.map((opt) => {
                  const OptIcon = opt.icon;
                  const isSelected = opt.value === replyType;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelectReplyType(opt.value)}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-left transition-colors ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                      }`}
                    >
                      <OptIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* -------------------- EMAIL SPECIFIC CONTROLS (Screenshots 1 & 2) -------------------- */}
        {replyType === 'Email' && (
          <div className="space-y-4 pt-1">
            {/* Toggle 1: Save Email to System Field */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Save Email to System Field
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveEmailToSystemField}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setSaveEmailToSystemField(val);
                    commitUpdates({ saveEmailToSystemField: val });
                  }}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
              </label>
            </div>

            {/* Toggle 2: Set Email Opt-In */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Set Email Opt-In
                  </span>
                  <Info className="w-3.5 h-3.5 text-slate-400 cursor-help" />
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailOptIn}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setEmailOptIn(val);
                      commitUpdates({ emailOptIn: val });
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
                </label>
              </div>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed">
                By enabling this option you confirm that you have obtained appropriate consent to send Email from contact(s) being created in compliance with applicable laws and regulations and ManyChat's Terms of Service
              </p>
            </div>
          </div>
        )}

        {/* -------------------- PHONE SPECIFIC CONTROLS (Screenshots 3 & 4) -------------------- */}
        {replyType === 'Phone' && (
          <div className="space-y-4 pt-1">
            {/* Toggle 1: Save Phone as WhatsApp ID */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Save Phone as WhatsApp ID
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={savePhoneAsWhatsAppId}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setSavePhoneAsWhatsAppId(val);
                      commitUpdates({ savePhoneAsWhatsAppId: val });
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
                </label>
              </div>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed">
                By enabling this, you confirm that you have obtained contact's consent to receive WhatsApp messages from your business and that you comply with WhatsApp Business Messaging Policy and ManyChat's Terms of Service
              </p>
            </div>

            {/* Toggle 2: Save Phone to System Field */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Save Phone to System Field
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={savePhoneToSystemField}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setSavePhoneToSystemField(val);
                    commitUpdates({ savePhoneToSystemField: val });
                  }}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
              </label>
            </div>

            {/* Toggle 3: Set SMS Opt-In */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Set SMS Opt-In
                  </span>
                  <Info className="w-3.5 h-3.5 text-slate-400 cursor-help" />
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={smsOptIn}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setSmsOptIn(val);
                      commitUpdates({ smsOptIn: val });
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
                </label>
              </div>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed">
                By enabling this option you confirm that you have obtained appropriate consent to send SMS messages from contact(s) being created in compliance with applicable laws and regulations and ManyChat's Terms of Service
              </p>
            </div>
          </div>
        )}

        {/* -------------------- MULTIPLE CHOICE SPECIFIC CONTROLS (Screenshot 5) -------------------- */}
        {replyType === 'Multiple Choice' && (
          <div className="space-y-4 pt-1">
            {/* Checkbox: Also allow free text input */}
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowFreeText}
                onChange={(e) => {
                  const val = e.target.checked;
                  setAllowFreeText(val);
                  commitUpdates({ allowFreeText: val });
                }}
                className="w-4 h-4 rounded text-blue-600 border-slate-300 dark:border-slate-700 focus:ring-blue-500"
              />
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Also allow free text input
              </span>
            </label>

            {/* Option Builder */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
                  Quick Reply Options ({options.length}/10)
                </label>
                {options.length < 10 && (
                  <button
                    type="button"
                    onClick={handleAddOption}
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                    <span>Add Option</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {options.map((opt, idx) => (
                  <div
                    key={opt.id}
                    className="flex items-center gap-1.5 p-1.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg group"
                  >
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveOption(idx, 'up')}
                        className={`p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 ${
                          idx === 0 ? 'opacity-30 cursor-not-allowed' : ''
                        }`}
                        title="Move Up"
                      >
                        <ArrowUp className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === options.length - 1}
                        onClick={() => handleMoveOption(idx, 'down')}
                        className={`p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 ${
                          idx === options.length - 1 ? 'opacity-30 cursor-not-allowed' : ''
                        }`}
                        title="Move Down"
                      >
                        <ArrowDown className="w-2.5 h-2.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={opt.label}
                      onChange={(e) => handleUpdateOptionLabel(opt.id, e.target.value)}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 text-xs px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
                    />

                    {options.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteOption(opt.id)}
                        className="text-slate-400 hover:text-rose-500 p-1 rounded transition-colors shrink-0"
                        title="Delete option"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 dark:text-slate-500">
                Instagram allows up to 10 quick reply buttons. Contacts can tap an option to respond immediately.
              </p>
            </div>
          </div>
        )}

        {/* -------------------- FIRST NAME & LAST NAME (Screenshot 1) -------------------- */}
        {(replyType === 'First name' || replyType === 'Last name') && (
          <div className="space-y-4 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Save Response to System Field
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToSystemField}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setSaveToSystemField(val);
                    commitUpdates({ saveToSystemField: val });
                  }}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
              </label>
            </div>
          </div>
        )}

        {/* -------------------- TEXT & OTHER TYPES: Save Response to Custom Field -------------------- */}
        {replyType !== 'Email' &&
          replyType !== 'Phone' &&
          ((replyType !== 'First name' && replyType !== 'Last name') || !saveToSystemField) && (
          <div className="space-y-1.5" ref={fieldDropdownRef}>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
              Save Response to a Custom Field
            </label>

            <div className="relative">
              <div
                onClick={() => setIsCustomFieldOpen(true)}
                className="w-full flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg text-xs cursor-pointer shadow-2xs transition-all"
              >
                <span
                  className={`truncate ${
                    saveToCustomField
                      ? 'font-semibold text-slate-800 dark:text-slate-100'
                      : 'text-slate-400'
                  }`}
                >
                  {saveToCustomField || 'Select or type a custom field...'}
                </span>

                {saveToCustomField ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectCustomField('');
                    }}
                    className="text-slate-400 hover:text-rose-500 p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                )}
              </div>

              {isCustomFieldOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-50 p-1.5 animate-in fade-in duration-100">
                  <div className="relative mb-1.5">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={customFieldSearch}
                      onChange={(e) => setCustomFieldSearch(e.target.value)}
                      placeholder="Search custom fields..."
                      className="w-full text-xs pl-8 pr-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      autoFocus
                    />
                  </div>

                  <div className="max-h-36 overflow-y-auto space-y-0.5">
                    {filteredFields.map((f) => (
                      <button
                        key={f._id}
                        type="button"
                        onClick={() => handleSelectCustomField(f.name)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left transition-colors ${
                          saveToCustomField === f.name
                            ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-semibold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                        }`}
                      >
                        <span className="truncate">{f.name}</span>
                        <span className="text-[10px] text-slate-400 uppercase font-mono">
                          {f.type}
                        </span>
                      </button>
                    ))}

                    {filteredFields.length === 0 && (
                      <p className="text-[11px] text-slate-400 text-center py-2">
                        No custom fields found
                      </p>
                    )}
                  </div>

                  {customFieldSearch.trim() &&
                    !customFields.some(
                      (f) => f.name.toLowerCase() === customFieldSearch.trim().toLowerCase()
                    ) && (
                      <button
                        type="button"
                        onClick={() => handleCreateCustomField(customFieldSearch)}
                        className="w-full mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-700/60 flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create "{customFieldSearch.trim()}"</span>
                      </button>
                    )}
                </div>
              )}
            </div>

            <p className="text-[10px] text-slate-400 dark:text-slate-500">
              {saveToCustomField
                ? `Collected response will be saved to contact.${saveToCustomField}`
                : 'If unselected, response is still retained in automation execution history.'}
            </p>
          </div>
        )}

        {/* Actions on successful input */}
        <div className="space-y-1.5 pt-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
            Actions on successful input
          </label>
          <button
            type="button"
            className="w-full py-2 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 shadow-2xs transition-all"
          >
            <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span>Perform Actions</span>
          </button>
        </div>

        {/* If contact has not responded */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
            If contact has not responded
          </label>

          <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
            <span>Data Collection expires in</span>
            <input
              type="number"
              min={1}
              max={1440}
              value={expirationMinutes}
              onChange={(e) => {
                const val = Math.max(1, parseInt(e.target.value) || 30);
                setExpirationMinutes(val);
                commitUpdates({ expirationMinutes: val });
              }}
              className="w-14 text-center px-1.5 py-1 text-xs font-bold rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <span>minutes</span>
          </div>

          <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed">
            You can start another Automation once it is expired without a reply.
          </p>

          <button
            type="button"
            className="w-full py-2 px-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-all"
          >
            <span>Choose Next Step</span>
          </button>
        </div>

        {/* Text on Button for Date & Date and Time (Screenshots 4 & 5) */}
        {(replyType === 'Date' || replyType === 'Date and time') && (
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
              Text on Button
            </label>
            <input
              type="text"
              value={buttonText}
              onChange={(e) => {
                const val = e.target.value;
                setButtonText(val);
                commitUpdates({ buttonText: val });
              }}
              placeholder={getDefaultButtonText(replyType)}
              className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        )}

        {/* Retry message if the answer is incorrect */}
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
              Retry message if the answer is incorrect
            </label>
            <textarea
              rows={3}
              value={retryMessage}
              onChange={(e) => {
                const val = e.target.value;
                setRetryMessage(val);
                commitUpdates({ retryMessage: val });
              }}
              placeholder={
                replyType === 'First name' || replyType === 'Last name'
                  ? 'No retry message'
                  : getDefaultRetryMsg(replyType)
              }
              className="w-full text-xs p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* "Skip" button text */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
              "Skip" button text
            </label>
            <input
              type="text"
              value={skipButtonText}
              onChange={(e) => {
                const val = e.target.value;
                setSkipButtonText(val);
                commitUpdates({ skipButtonText: val });
              }}
              placeholder="Skip"
              className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Retry Count */}
        <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
            <span>Retry</span>
            <input
              type="number"
              min={1}
              max={10}
              value={retryCount}
              onChange={(e) => {
                const val = Math.max(1, Math.min(10, parseInt(e.target.value) || 3));
                setRetryCount(val);
                commitUpdates({ retryCount: val });
              }}
              className="w-12 text-center px-1 py-1 text-xs font-bold rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <span>times if the user reply is invalid.</span>
          </div>
          <p className="text-[10px] text-slate-400 dark:text-slate-500">
            {replyType === 'Email'
              ? 'Checks for valid local part, @ and valid domain.'
              : replyType === 'Phone'
              ? 'Accepts international phone numbers in E.164 format.'
              : replyType === 'Multiple Choice'
              ? 'Accepts matching quick reply option (or free text if enabled).'
              : replyType === 'Number'
              ? 'Accepts digits, decimals, negatives, and 0. Rejects letters.'
              : replyType === 'URL'
              ? 'Accepts valid HTTP/HTTPS URLs and domain names.'
              : replyType === 'Image'
              ? 'Accepts JPEG, PNG, or WEBP image attachments.'
              : replyType === 'Date'
              ? 'Accepts valid calendar dates in DD/MM/YYYY or YYYY-MM-DD.'
              : replyType === 'Date and time'
              ? 'Accepts valid date and time (12-hour AM/PM or 24-hour).'
              : 'For Text/Name reply type, a non-empty alphabetic response is valid.'}
          </p>
        </div>
      </div>

      {/* Panel Footer */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => onDelete(block.id)}
          className="flex items-center gap-1.5 text-xs font-semibold text-rose-500 hover:text-rose-600 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete block</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 bg-[#0084FF] hover:bg-[#0073E6] text-white text-xs font-bold rounded-lg shadow-2xs transition-colors"
        >
          Done
        </button>
      </div>
    </aside>
  );
};
