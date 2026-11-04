import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Edit2,
  Check,
  Instagram,
  ExternalLink,
  Copy,
  ChevronDown,
  X,
  Search,
} from 'lucide-react';
import { InstagramReferralUrlTriggerConfig, CustomUserField } from '../types';
import { api } from '../../../lib/api';

interface InstagramRefUrlConfigProps {
  initialConfig?: Partial<InstagramReferralUrlTriggerConfig>;
  onSave: (config: InstagramReferralUrlTriggerConfig) => void;
  onBack: () => void;
  connectedAccountUsername?: string | null;
}

const DEFAULT_FIELDS: CustomUserField[] = [
  { _id: 'cf_contact', name: 'contact', type: 'number' },
  { _id: 'cf_field', name: 'Field', type: 'text' },
  { _id: 'cf_groupsize', name: 'Group size', type: 'text' },
  { _id: 'cf_phone', name: 'Phone', type: 'number' },
  { _id: 'cf_phonenumber', name: 'Phone number', type: 'number' },
  { _id: 'cf_whenwhere', name: 'When and where?', type: 'text' },
];

export const InstagramRefUrlConfig: React.FC<InstagramRefUrlConfigProps> = ({
  initialConfig,
  onSave,
  onBack,
  connectedAccountUsername,
}) => {
  // Trigger Name
  const [triggerName, setTriggerName] = useState(
    initialConfig?.trigger_name || initialConfig?.name || 'Instagram Ref URL #1'
  );
  const [isEditingName, setIsEditingName] = useState(false);

  // Persistent unique base referral code (e.g. "w62431567")
  const [baseRefCode] = useState<string>(() => {
    if (initialConfig?.referral_code) return initialConfig.referral_code;
    return 'w' + Math.floor(10000000 + Math.random() * 90000000);
  });

  // Additional settings toggle
  const [additionalSettings, setAdditionalSettings] = useState<boolean>(
    Boolean(initialConfig?.additional_settings)
  );

  // Custom URL code
  const [customUrl, setCustomUrl] = useState<string>(
    initialConfig?.custom_url || ''
  );

  // Effective referral code: custom code if additional settings is on and customized, otherwise base code
  const effectiveRefCode = useMemo(() => {
    if (additionalSettings && customUrl.trim()) {
      return customUrl.trim();
    }
    return baseRefCode;
  }, [additionalSettings, customUrl, baseRefCode]);

  // Username
  const username = connectedAccountUsername || 'carelessaakash';

  // Generated full referral URL
  const referralUrl = `https://ig.me/m/${username}?ref=${effectiveRefCode}`;

  // Copy feedback
  const [copied, setCopied] = useState(false);

  // Custom user fields
  const [customFields, setCustomFields] = useState<CustomUserField[]>(DEFAULT_FIELDS);
  const [selectedFieldId, setSelectedFieldId] = useState<string>(
    initialConfig?.custom_user_field_id || ''
  );
  const [selectedFieldName, setSelectedFieldName] = useState<string>(
    initialConfig?.custom_user_field_name || ''
  );
  const [fieldDropdownOpen, setFieldDropdownOpen] = useState(false);
  const [fieldSearchQuery, setFieldSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Save feedback state
  const [isSaved, setIsSaved] = useState(false);

  // Fetch custom fields from backend
  useEffect(() => {
    api
      .get('/custom-fields')
      .then((res) => {
        if (res.data?.data && Array.isArray(res.data.data) && res.data.data.length > 0) {
          setCustomFields(res.data.data);
        }
      })
      .catch((err) => {
        console.debug('Using default custom fields fallback:', err.message);
      });
  }, []);

  // Sync selected field name if id was saved
  useEffect(() => {
    if (selectedFieldId && !selectedFieldName) {
      const match = customFields.find((f) => f._id === selectedFieldId || f.name === selectedFieldId);
      if (match) {
        setSelectedFieldName(match.name);
      }
    }
  }, [selectedFieldId, selectedFieldName, customFields]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFieldDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCopyUrl = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(referralUrl);
      } else {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = referralUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy referral URL:', err);
    }
  };

  const handleCustomUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Only allow letters, numbers, underscores, and hyphens
    const cleaned = e.target.value.replace(/[^a-zA-Z0-9_-]/g, '');
    setCustomUrl(cleaned);
  };

  const filteredFields = useMemo(() => {
    if (!fieldSearchQuery.trim()) return customFields;
    const q = fieldSearchQuery.toLowerCase().trim();
    return customFields.filter((f) => f.name.toLowerCase().includes(q));
  }, [customFields, fieldSearchQuery]);

  const handleSelectField = (field: CustomUserField) => {
    setSelectedFieldId(field._id);
    setSelectedFieldName(field.name);
    setFieldDropdownOpen(false);
    setFieldSearchQuery('');
  };

  const handleClearField = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFieldId('');
    setSelectedFieldName('');
  };

  const handleSave = () => {
    const finalName = triggerName.trim() || 'Instagram Ref URL #1';
    setIsSaved(true);
    onSave({
      name: finalName,
      trigger_name: finalName,
      referral_code: effectiveRefCode,
      referral_url: referralUrl,
      additional_settings: additionalSettings,
      custom_url: customUrl.trim(),
      custom_user_field_id: selectedFieldId || undefined,
      custom_user_field_name: selectedFieldName || undefined,
      configured: true,
    });
    setTimeout(() => {
      setIsSaved(false);
    }, 2000);
  };

  const renderFieldTypeIcon = (type: string) => {
    if (type === 'number') {
      return (
        <span className="w-4 h-4 flex items-center justify-center font-bold text-xs text-slate-500 font-mono">
          #
        </span>
      );
    }
    if (type === 'date') {
      return (
        <span className="w-4 h-4 flex items-center justify-center text-xs text-slate-500">
          📅
        </span>
      );
    }
    if (type === 'boolean') {
      return (
        <span className="w-4 h-4 flex items-center justify-center font-bold text-xs text-slate-500">
          ✓
        </span>
      );
    }
    // Default: text
    return (
      <span className="w-4 h-4 flex items-center justify-center font-bold text-xs text-slate-500 font-serif">
        T
      </span>
    );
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

      {/* Main Configuration Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Section A: Your Instagram Ref URL */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Your Instagram Ref URL
            </h3>
            <a
              href="https://help.manychat.com/hc/en-us/articles/360001083434-Instagram-Ref-URL"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-medium text-[#0084FF] dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <span>Learn more</span>
              <ExternalLink className="w-3 h-3 opacity-80" />
            </a>
          </div>

          {/* Bordered Card for URL display */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-3 shadow-2xs space-y-2.5">
            <p className="text-xs font-mono text-slate-800 dark:text-slate-200 break-all select-all leading-relaxed">
              {referralUrl}
            </p>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#0084FF] dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-600 font-medium">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy URL</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Section B: Additional Settings Toggle */}
        <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between py-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Additional settings
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={additionalSettings}
              onClick={() => setAdditionalSettings(!additionalSettings)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                additionalSettings
                  ? 'bg-[#0084FF]'
                  : 'bg-slate-200 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                  additionalSettings ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Additional Settings Fields when ON */}
          {additionalSettings && (
            <div className="mt-4 space-y-4 animate-in fade-in slide-in-from-top-1 duration-150">
              {/* 1. Customize your URL */}
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                  Customize your URL
                </label>
                <input
                  type="text"
                  value={customUrl}
                  onChange={handleCustomUrlChange}
                  placeholder="loyalty_program"
                  className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#0084FF] focus:ring-1 focus:ring-[#0084FF]"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Replace symbols after &ldquo;Ref=&rdquo; with characters of your choice to make URL more user-friendly.
                </p>
              </div>

              {/* 2. Save data to */}
              <div className="relative" ref={dropdownRef}>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                  Save data to
                </label>

                {/* Custom User Field Selector Trigger */}
                <div
                  onClick={() => setFieldDropdownOpen(!fieldDropdownOpen)}
                  className={`w-full flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-800 border rounded-lg cursor-pointer transition-colors ${
                    fieldDropdownOpen
                      ? 'border-[#0084FF] ring-1 ring-[#0084FF]'
                      : 'border-slate-300 dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {selectedFieldName ? (
                      <>
                        {(() => {
                          const f = customFields.find(
                            (cf) => cf._id === selectedFieldId || cf.name === selectedFieldName
                          );
                          return renderFieldTypeIcon(f?.type || 'text');
                        })()}
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                          {selectedFieldName}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400 dark:text-slate-500 truncate">
                        Select Custom User Field
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0 ml-1">
                    {selectedFieldName && (
                      <button
                        type="button"
                        onClick={handleClearField}
                        className="p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        fieldDropdownOpen ? 'rotate-180 text-[#0084FF]' : ''
                      }`}
                    />
                  </div>
                </div>

                {/* Custom User Field Dropdown Popover */}
                {fieldDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                    {/* Search Field */}
                    <div className="p-2 border-b border-slate-100 dark:border-slate-700">
                      <div className="relative flex items-center">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                        <input
                          type="text"
                          value={fieldSearchQuery}
                          onChange={(e) => setFieldSearchQuery(e.target.value)}
                          placeholder="Search fields..."
                          className="w-full text-xs pl-8 pr-2 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-[#0084FF] text-slate-800 dark:text-slate-200"
                          autoFocus
                        />
                      </div>
                    </div>

                    {/* Options List matching ManyChat screenshot 3 */}
                    <div className="max-h-48 overflow-y-auto py-1">
                      {filteredFields.length > 0 ? (
                        filteredFields.map((field) => {
                          const isSelected =
                            field._id === selectedFieldId || field.name === selectedFieldName;
                          return (
                            <div
                              key={field._id || field.name}
                              onClick={() => handleSelectField(field)}
                              className={`flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-blue-50 dark:bg-blue-950/40 text-[#0084FF] font-semibold'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750'
                              }`}
                            >
                              <div className="shrink-0">
                                {renderFieldTypeIcon(field.type)}
                              </div>
                              <span className="truncate flex-1">{field.name}</span>
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-[#0084FF] shrink-0" />
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-3 text-center text-xs text-slate-400 dark:text-slate-500">
                          No matching fields found
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Custom information, like names or affiliate ID, can be passed to a Custom User Field when someone comes through the link.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section C: Bottom Fixed Blue Save Button */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <button
          type="button"
          onClick={handleSave}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0084FF] hover:bg-[#0073E6] active:bg-[#0066CC] text-white font-semibold rounded-xl text-xs transition-colors shadow-2xs hover:shadow-xs"
        >
          {isSaved ? (
            <>
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Saved!</span>
            </>
          ) : (
            <span>Save</span>
          )}
        </button>
      </div>
    </div>
  );
};

