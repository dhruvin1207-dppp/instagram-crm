import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  X,
  Clock,
  Pencil,
  Check,
  Calendar,
  ArrowRight,
  Unlink,
  MessageSquare,
  Tag,
  Filter,
  Shuffle,
  Layers,
  Braces,
  HelpCircle,
  Plus,
  Minus,
  Trash2,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../stores/authStore';
import { FlowNodeData, SmartDelayConfig, SmartDelayUnit, SmartDelayShiftUnit } from '../types';

interface SmartDelaySidebarProps {
  isOpen: boolean;
  nodeId: string;
  nodeData: FlowNodeData;
  onUpdate: (updatedData: FlowNodeData) => void;
  onClose: () => void;
  onDeleteNode?: (nodeId: string) => void;
  connectedNextNode?: { id: string; title: string; type?: string } | null;
  onChooseNextStep?: (nodeId: string) => void;
  onDisconnectNextStep?: (nodeId: string) => void;
}

export const SmartDelaySidebar: React.FC<SmartDelaySidebarProps> = ({
  isOpen,
  nodeId,
  nodeData,
  onUpdate,
  onClose,
  onDeleteNode,
  connectedNextNode,
  onChooseNextStep,
  onDisconnectNextStep,
}) => {
  const { currentWorkspace } = useAuthStore();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(nodeData.title || 'Smart Delay');

  // Query workspace custom fields to display date fields dynamically
  const { data: customFields = [] } = useQuery<any[]>({
    queryKey: ['custom-fields-dates', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/custom-fields');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id) && isOpen,
  });

  if (!isOpen) return null;

  // Resolve config or fallback defaults (matching ManyChat defaults)
  const legacyDelay = nodeData.delayConfig;
  const config: SmartDelayConfig = {
    mode: nodeData.smartDelayConfig?.mode || 'duration',
    amount: nodeData.smartDelayConfig?.amount ?? legacyDelay?.amount ?? 23,
    unit: (nodeData.smartDelayConfig?.unit || legacyDelay?.unit || 'hours') as SmartDelayUnit,
    specificHoursEnabled: Boolean(nodeData.smartDelayConfig?.specificHoursEnabled),
    startTime: nodeData.smartDelayConfig?.startTime || '08:00',
    endTime: nodeData.smartDelayConfig?.endTime || '22:00',
    days: nodeData.smartDelayConfig?.days || ['any_day'],
    timezone: nodeData.smartDelayConfig?.timezone || '',
    dateType: nodeData.smartDelayConfig?.dateType || 'dynamic',
    customFieldId: nodeData.smartDelayConfig?.customFieldId || '',
    customFieldName: nodeData.smartDelayConfig?.customFieldName || '',
    shiftEnabled: Boolean(nodeData.smartDelayConfig?.shiftEnabled),
    shiftValue: nodeData.smartDelayConfig?.shiftValue ?? 1,
    shiftUnit: (nodeData.smartDelayConfig?.shiftUnit || 'days') as SmartDelayShiftUnit,
    specificDate: nodeData.smartDelayConfig?.specificDate || '',
  };

  const updateConfig = (updates: Partial<SmartDelayConfig>) => {
    const nextConfig = { ...config, ...updates };
    onUpdate({
      ...nodeData,
      smartDelayConfig: nextConfig,
      delayConfig: {
        amount: nextConfig.amount,
        unit: nextConfig.unit,
      },
    });
  };

  const handleTitleSave = () => {
    setIsEditingTitle(false);
    const trimmed = titleInput.trim() || 'Smart Delay';
    onUpdate({
      ...nodeData,
      title: trimmed,
    });
  };

  // Filter custom fields to date/datetime fields (or general fields if none explicitly marked)
  const dateCustomFields = customFields.filter(
    (f) => f.type === 'date' || f.type === 'datetime' || f.dataType === 'date'
  );
  const displayFields = dateCustomFields.length > 0 ? dateCustomFields : customFields;

  const getNodeTypeIcon = (type?: string) => {
    switch (type) {
      case 'instagramNode':
      case 'instagram':
        return <MessageSquare className="w-3.5 h-3.5 text-pink-500" />;
      case 'actionNode':
      case 'actions':
        return <Tag className="w-3.5 h-3.5 text-blue-500" />;
      case 'conditionNode':
      case 'condition':
        return <Filter className="w-3.5 h-3.5 text-teal-500" />;
      case 'randomizerNode':
      case 'randomizer':
        return <Shuffle className="w-3.5 h-3.5 text-purple-500" />;
      case 'smartDelayNode':
      case 'smart_delay':
        return <Clock className="w-3.5 h-3.5 text-amber-500" />;
      default:
        return <Layers className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  const dayOptions = [
    { id: 'any_day', label: 'Any Day' },
    { id: 'weekdays', label: 'Weekdays' },
    { id: 'weekends', label: 'Weekends' },
    { id: 'monday', label: 'Monday' },
    { id: 'tuesday', label: 'Tuesday' },
    { id: 'wednesday', label: 'Wednesday' },
    { id: 'thursday', label: 'Thursday' },
    { id: 'friday', label: 'Friday' },
    { id: 'saturday', label: 'Saturday' },
    { id: 'sunday', label: 'Sunday' },
  ];

  return (
    <div className="w-[380px] h-full border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col z-30 shadow-lg select-none">
      {/* 1. Header (Light Peach/Coral Theme, ManyChat Style) */}
      <div className="px-5 py-4 border-b border-orange-100 dark:border-orange-900/40 flex items-center justify-between bg-[#ffdfd6]/70 dark:bg-orange-950/40">
        <div className="flex items-center gap-2 flex-1 mr-2">
          <div className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-orange-200 dark:border-orange-800/60 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0 shadow-xs">
            <Clock className="w-4 h-4 text-[#ff7052]" />
          </div>

          {isEditingTitle ? (
            <div className="flex items-center gap-1.5 flex-1">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleTitleSave();
                  if (e.key === 'Escape') setIsEditingTitle(false);
                }}
                autoFocus
                className="w-full px-2 py-1 text-sm font-bold border border-orange-400 rounded-md focus:outline-hidden dark:bg-slate-800 dark:text-white"
              />
              <button
                onClick={handleTitleSave}
                className="p-1 hover:bg-orange-100 dark:hover:bg-orange-900/50 rounded text-orange-600 dark:text-orange-400"
                title="Save"
              >
                <Check className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                {nodeData.title || 'Smart Delay'}
              </h2>
              <button
                onClick={() => {
                  setTitleInput(nodeData.title || 'Smart Delay');
                  setIsEditingTitle(true);
                }}
                title="Edit node name"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          {onDeleteNode && (
            <button
              type="button"
              onClick={() => {
                onDeleteNode(nodeId);
                onClose();
              }}
              className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors mr-1 cursor-pointer"
              title="Delete this smart delay node"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Top Tabs: Duration vs Date */}
      <div className="px-5 pt-4 pb-2">
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80">
          <button
            type="button"
            onClick={() => updateConfig({ mode: 'duration' })}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
              config.mode === 'duration'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Duration
          </button>
          <button
            type="button"
            onClick={() => updateConfig({ mode: 'date' })}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
              config.mode === 'date'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Date
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* ========================================================================= */}
        {/* TAB 1: DURATION CONFIGURATION */}
        {/* ========================================================================= */}
        {config.mode === 'duration' && (
          <div className="space-y-5">
            {/* Wait For Section */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Wait for
              </label>

              <div className="flex items-center gap-2">
                {/* Numeric input with variable button */}
                <div className="relative flex-1">
                  <input
                    type="number"
                    min={1}
                    max={365 * 24}
                    value={config.amount}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(365 * 24, parseInt(e.target.value, 10) || 1));
                      updateConfig({ amount: val });
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:border-[#ff7052] pr-8"
                  />
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer">
                    <Braces className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Unit dropdown */}
                <select
                  value={config.unit}
                  onChange={(e) => updateConfig({ unit: e.target.value as SmartDelayUnit })}
                  className="w-32 px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:border-[#ff7052]"
                >
                  <option value="seconds">Seconds</option>
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </div>

              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Enter a number or a numeric contact field formula. Max 365 days.
              </p>
            </div>

            {/* Send Within Specific Hours Section */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Send within specific hours
                </span>

                <button
                  type="button"
                  onClick={() =>
                    updateConfig({ specificHoursEnabled: !config.specificHoursEnabled })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                    config.specificHoursEnabled
                      ? 'bg-[#ff7052]'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                      config.specificHoursEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-snug">
                Sends when the contact's local time is within the hours you set. Your account timezone
                is used if theirs is unknown.
              </p>

              {/* Time Range Pickers (if specific hours enabled) */}
              {config.specificHoursEnabled && (
                <div className="space-y-3 p-3.5 rounded-xl bg-orange-50/40 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-900/40">
                  {/* Start & End Times */}
                  <div className="flex items-center gap-2">
                    <div className="flex-1 space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        From
                      </label>
                      <input
                        type="time"
                        value={config.startTime}
                        onChange={(e) => updateConfig({ startTime: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:border-[#ff7052]"
                      />
                    </div>

                    <span className="text-slate-400 text-xs font-bold pt-4">–</span>

                    <div className="flex-1 space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        To
                      </label>
                      <input
                        type="time"
                        value={config.endTime}
                        onChange={(e) => updateConfig({ endTime: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:border-[#ff7052]"
                      />
                    </div>
                  </div>

                  {/* Allowed Days */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Days
                    </label>
                    <select
                      value={config.days[0] || 'any_day'}
                      onChange={(e) => updateConfig({ days: [e.target.value] })}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:border-[#ff7052]"
                    >
                      {dayOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: DATE CONFIGURATION */}
        {/* ========================================================================= */}
        {config.mode === 'date' && (
          <div className="space-y-5">
            {/* Wait Until Section */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Wait until
              </label>

              <select
                value={config.dateType}
                onChange={(e) =>
                  updateConfig({ dateType: e.target.value as 'dynamic' | 'specific' })
                }
                className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:border-[#ff7052]"
              >
                <option value="dynamic">Dynamic date</option>
                <option value="specific">Specific date</option>
              </select>
            </div>

            {/* Dynamic Date Custom Field Selection */}
            {config.dateType === 'dynamic' ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Select a custom field
                  </label>
                  <select
                    value={config.customFieldId}
                    onChange={(e) => {
                      const selectedId = e.target.value;
                      const fieldObj = displayFields.find(
                        (f) => (f._id || f.id)?.toString() === selectedId
                      );
                      updateConfig({
                        customFieldId: selectedId,
                        customFieldName: fieldObj?.name || '',
                        customFieldKey: fieldObj?.key || '',
                      });
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:border-[#ff7052]"
                  >
                    <option value="">-- Choose Date Field --</option>
                    {displayFields.map((f) => (
                      <option key={f._id || f.id} value={(f._id || f.id)?.toString()}>
                        {f.name} {f.type ? `(${f.type})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Shift the date by Section */}
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Shift the date by
                    </span>

                    <button
                      type="button"
                      onClick={() => updateConfig({ shiftEnabled: !config.shiftEnabled })}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                        config.shiftEnabled ? 'bg-[#ff7052]' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                          config.shiftEnabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Offset controls [-] [1] [+] [Days] */}
                  {config.shiftEnabled && (
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-orange-50/40 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-900/40">
                      {/* Minus button */}
                      <button
                        type="button"
                        onClick={() => updateConfig({ shiftValue: config.shiftValue - 1 })}
                        className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#ff7052] transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>

                      {/* Numeric offset input */}
                      <input
                        type="number"
                        value={config.shiftValue}
                        onChange={(e) =>
                          updateConfig({ shiftValue: parseInt(e.target.value, 10) || 0 })
                        }
                        className="w-14 px-2 py-1 text-xs font-bold text-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                      />

                      {/* Plus button */}
                      <button
                        type="button"
                        onClick={() => updateConfig({ shiftValue: config.shiftValue + 1 })}
                        className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#ff7052] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>

                      {/* Offset unit */}
                      <select
                        value={config.shiftUnit}
                        onChange={(e) =>
                          updateConfig({ shiftUnit: e.target.value as SmartDelayShiftUnit })
                        }
                        className="flex-1 px-2.5 py-1 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                      >
                        <option value="minutes">Minutes</option>
                        <option value="hours">Hours</option>
                        <option value="days">Days</option>
                        <option value="weeks">Weeks</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Information Message Box */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                  <p className="leading-snug">
                    Automation stops here if the date has already passed. We use the contact's
                    timezone, or your account timezone if theirs is unknown.
                  </p>
                </div>
              </div>
            ) : (
              /* Specific Date Input */
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Execution Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={config.specificDate}
                    onChange={(e) => updateConfig({ specificDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-hidden focus:border-[#ff7052]"
                  />
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                  <p className="leading-snug">
                    Pauses automation until the specified date and time arrives.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. Choose Next Step Section */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
          {connectedNextNode ? (
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded bg-white dark:bg-slate-700 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-600">
                  {getNodeTypeIcon(connectedNextNode.type)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {connectedNextNode.title}
                  </p>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 capitalize">
                    Connected Next Step
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDisconnectNextStep && onDisconnectNextStep(nodeId)}
                title={`Disconnect ${connectedNextNode.title}`}
                className="p-1 text-slate-400 hover:text-rose-500 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 rounded transition-colors"
              >
                <Unlink className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onChooseNextStep && onChooseNextStep(nodeId)}
              className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#ff7052] hover:bg-orange-50/30 dark:hover:bg-orange-950/20 text-xs font-semibold text-[#0090FF] dark:text-[#38BDF8] flex items-center justify-center gap-1.5 transition-all shadow-2xs"
            >
              <span>Choose Next Step</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

