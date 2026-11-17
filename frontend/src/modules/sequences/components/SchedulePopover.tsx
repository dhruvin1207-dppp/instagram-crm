import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  ChevronDown,
  Info,
  Check,
  AlertCircle,
  Calendar,
  Globe,
  X,
} from 'lucide-react';
import {
  SequenceMessage,
  SequenceMessageSchedule,
  SequenceScheduleType,
  SequenceScheduleUnit,
  SequenceSendingMode,
} from '../types';

interface SchedulePopoverProps {
  message: SequenceMessage;
  isOpen: boolean;
  onClose: () => void;
  onSave: (schedule: SequenceMessageSchedule) => Promise<void>;
  anchorRect?: DOMRect | null;
  defaultTimezone?: string;
}

const ALL_WEEKDAYS = [
  { id: 'monday', label: 'Monday' },
  { id: 'tuesday', label: 'Tuesday' },
  { id: 'wednesday', label: 'Wednesday' },
  { id: 'thursday', label: 'Thursday' },
  { id: 'friday', label: 'Friday' },
  { id: 'saturday', label: 'Saturday' },
  { id: 'sunday', label: 'Sunday' },
];

const COMMON_TIMEZONES = [
  { id: 'Asia/Kolkata', label: 'Asia/Kolkata (IST +5:30)' },
  { id: 'UTC', label: 'UTC (GMT +0:00)' },
  { id: 'America/New_York', label: 'America/New_York (EST/EDT)' },
  { id: 'America/Los_Angeles', label: 'America/Los_Angeles (PST/PDT)' },
  { id: 'America/Chicago', label: 'America/Chicago (CST/CDT)' },
  { id: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { id: 'Europe/Paris', label: 'Europe/Paris (CET/CEST)' },
  { id: 'Asia/Dubai', label: 'Asia/Dubai (GST +4:00)' },
  { id: 'Asia/Singapore', label: 'Asia/Singapore (SGT +8:00)' },
  { id: 'Australia/Sydney', label: 'Australia/Sydney (AEST/AEDT)' },
];

export const SchedulePopover: React.FC<SchedulePopoverProps> = ({
  message,
  isOpen,
  onClose,
  onSave,
  anchorRect,
  defaultTimezone = 'Asia/Kolkata',
}) => {
  const popoverRef = useRef<HTMLDivElement>(null);

  // Initial state derived from message.schedule
  const currentSchedule = message.schedule || {};
  const [scheduleType, setScheduleType] = useState<SequenceScheduleType>(
    currentSchedule.type || 'delay'
  );
  const [scheduleValue, setScheduleValue] = useState<number>(
    currentSchedule.value !== undefined ? currentSchedule.value : 1
  );
  const [scheduleUnit, setScheduleUnit] = useState<SequenceScheduleUnit>(
    currentSchedule.unit || 'days'
  );
  const [sendingMode, setSendingMode] = useState<SequenceSendingMode>(
    currentSchedule.sendingMode || 'any_time'
  );
  const [startTime, setStartTime] = useState<string>(
    currentSchedule.startTime || '08:00'
  );
  const [endTime, setEndTime] = useState<string>(
    currentSchedule.endTime || '22:00'
  );
  const [allowedDays, setAllowedDays] = useState<string[]>(
    currentSchedule.allowedDays && currentSchedule.allowedDays.length > 0
      ? currentSchedule.allowedDays.map((d) => d.toLowerCase())
      : ALL_WEEKDAYS.map((d) => d.id)
  );
  const [timezone, setTimezone] = useState<string>(
    currentSchedule.timezone || defaultTimezone
  );

  // Dropdown open states
  const [isUnitDropdownOpen, setIsUnitDropdownOpen] = useState(false);
  const [isTimeDropdownOpen, setIsTimeDropdownOpen] = useState(false);
  const [isDaysDropdownOpen, setIsDaysDropdownOpen] = useState(false);
  const [isTzDropdownOpen, setIsTzDropdownOpen] = useState(false);

  // Confirmation dialog state
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Sync state when message changes or popover opens
  useEffect(() => {
    if (isOpen) {
      const sch = message.schedule || {};
      setScheduleType(sch.type || 'delay');
      setScheduleValue(sch.value !== undefined ? sch.value : 1);
      setScheduleUnit(sch.unit || 'days');
      setSendingMode(sch.sendingMode || 'any_time');
      setStartTime(sch.startTime || '08:00');
      setEndTime(sch.endTime || '22:00');
      setAllowedDays(
        sch.allowedDays && sch.allowedDays.length > 0
          ? sch.allowedDays.map((d) => d.toLowerCase())
          : ALL_WEEKDAYS.map((d) => d.id)
      );
      setTimezone(sch.timezone || defaultTimezone);
      setValidationError(null);
      setShowConfirmModal(false);
      setIsUnitDropdownOpen(false);
      setIsTimeDropdownOpen(false);
      setIsDaysDropdownOpen(false);
      setIsTzDropdownOpen(false);
    }
  }, [isOpen, message, defaultTimezone]);

  // Click outside listener to dismiss popover
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (showConfirmModal) return; // Keep confirmation dialog modal
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen, onClose, showConfirmModal]);

  if (!isOpen) return null;

  // Toggle all weekdays ("Any Day")
  const isAnyDaySelected = allowedDays.length === ALL_WEEKDAYS.length;
  const handleToggleAnyDay = () => {
    if (isAnyDaySelected) {
      // Uncheck all except Monday to prevent completely empty
      setAllowedDays(['monday']);
    } else {
      setAllowedDays(ALL_WEEKDAYS.map((d) => d.id));
    }
  };

  // Toggle individual weekday
  const handleToggleDay = (dayId: string) => {
    if (allowedDays.includes(dayId)) {
      if (allowedDays.length <= 1) {
        setValidationError('At least one day must be selected');
        return;
      }
      setValidationError(null);
      setAllowedDays(allowedDays.filter((d) => d !== dayId));
    } else {
      setValidationError(null);
      setAllowedDays([...allowedDays, dayId]);
    }
  };

  // Convert 24h "HH:mm" to 12h display
  const formatTime12h = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    const suffix = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 || 12;
    const displayM = m < 10 ? `0${m}` : m;
    return `${displayH}:${displayM} ${suffix}`;
  };

  // Format days label for closed dropdown
  const getDaysButtonLabel = () => {
    if (allowedDays.length === 7) return 'Any Day';
    if (allowedDays.length === 5 && !allowedDays.includes('saturday') && !allowedDays.includes('sunday')) {
      return 'Mon – Fri';
    }
    if (allowedDays.length === 2 && allowedDays.includes('saturday') && allowedDays.includes('sunday')) {
      return 'Weekends Only';
    }
    const shortNames = allowedDays
      .map((d) => d.slice(0, 3).charAt(0).toUpperCase() + d.slice(1, 3))
      .join(', ');
    return shortNames.length > 20 ? `${allowedDays.length} days selected` : shortNames;
  };

  // Validate and trigger confirmation modal
  const handleSaveClick = () => {
    if (scheduleType === 'delay' && (!scheduleValue || scheduleValue < 1)) {
      setValidationError('Delay duration must be at least 1');
      return;
    }
    if (allowedDays.length === 0) {
      setValidationError('At least one day must be selected');
      return;
    }
    setValidationError(null);
    setShowConfirmModal(true);
  };

  // Final confirm update handler
  const handleConfirmUpdate = async () => {
    setIsSaving(true);
    try {
      const delayMinutes =
        scheduleType === 'immediately'
          ? 0
          : scheduleUnit === 'minutes'
          ? scheduleValue
          : scheduleUnit === 'hours'
          ? scheduleValue * 60
          : scheduleValue * 1440;

      await onSave({
        type: scheduleType,
        value: scheduleType === 'immediately' ? 0 : scheduleValue,
        unit: scheduleUnit,
        delayMinutes,
        sendingMode,
        startTime,
        endTime,
        allowedDays,
        timezone,
      });
      setShowConfirmModal(false);
      onClose();
    } catch (err: any) {
      setValidationError(err.message || 'Failed to update schedule');
    } finally {
      setIsSaving(false);
    }
  };

  // Calculate popover positioning if anchorRect is provided
  let popoverStyle: React.CSSProperties = {};
  if (anchorRect) {
    const top = anchorRect.bottom + 8;
    const left = Math.max(16, Math.min(window.innerWidth - 340, anchorRect.left));
    popoverStyle = {
      position: 'fixed',
      top: `${top}px`,
      left: `${left}px`,
      zIndex: 60,
    };
  }

  return (
    <>
      {/* Popover Card */}
      <div
        ref={popoverRef}
        style={anchorRect ? popoverStyle : undefined}
        className={`${
          !anchorRect ? 'relative z-50' : ''
        } w-[320px] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-4 animate-in fade-in zoom-in-95 duration-150 select-none text-slate-800 dark:text-slate-200 text-xs`}
      >
        {/* Header Title */}
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100 text-xs">
            <Clock className="w-3.5 h-3.5 text-blue-500" />
            <span>Sending Schedule</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Section A: Minimum Delay (Screenshot 1 & 4) */}
        <div className="mb-3">
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            This message will be sent at least
          </label>

          <div className="flex items-center gap-2">
            {scheduleType === 'delay' && (
              <input
                type="number"
                min={1}
                max={365}
                value={scheduleValue}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setScheduleValue(isNaN(val) ? 1 : Math.max(1, val));
                }}
                className="w-16 px-2.5 py-1.5 text-xs text-center font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-900 dark:text-white"
              />
            )}

            {/* Unit Dropdown Button */}
            <div className="relative flex-1">
              <button
                type="button"
                onClick={() => {
                  setIsUnitDropdownOpen(!isUnitDropdownOpen);
                  setIsTimeDropdownOpen(false);
                  setIsDaysDropdownOpen(false);
                  setIsTzDropdownOpen(false);
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold hover:border-slate-300 dark:hover:border-slate-600 transition-colors shadow-xs"
              >
                <span>
                  {scheduleType === 'immediately'
                    ? 'Immediately'
                    : scheduleUnit === 'minutes'
                    ? 'Minutes'
                    : scheduleUnit === 'hours'
                    ? 'Hours'
                    : 'Days'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {/* Unit Dropdown Menu (Screenshot 4) */}
              {isUnitDropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-20 py-1 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleType('immediately');
                      setIsUnitDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-blue-50 dark:hover:bg-slate-700/60 transition-colors ${
                      scheduleType === 'immediately' ? 'text-blue-600 font-bold bg-blue-50/50 dark:bg-slate-700/40' : ''
                    }`}
                  >
                    Immediately
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleType('delay');
                      setScheduleUnit('minutes');
                      setIsUnitDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-blue-50 dark:hover:bg-slate-700/60 transition-colors ${
                      scheduleType === 'delay' && scheduleUnit === 'minutes'
                        ? 'text-blue-600 font-bold bg-blue-50/50 dark:bg-slate-700/40'
                        : ''
                    }`}
                  >
                    Minutes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleType('delay');
                      setScheduleUnit('hours');
                      setIsUnitDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-blue-50 dark:hover:bg-slate-700/60 transition-colors ${
                      scheduleType === 'delay' && scheduleUnit === 'hours'
                        ? 'text-blue-600 font-bold bg-blue-50/50 dark:bg-slate-700/40'
                        : ''
                    }`}
                  >
                    Hours
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleType('delay');
                      setScheduleUnit('days');
                      setIsUnitDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-blue-50 dark:hover:bg-slate-700/60 transition-colors ${
                      scheduleType === 'delay' && scheduleUnit === 'days'
                        ? 'text-blue-600 font-bold bg-blue-50/50 dark:bg-slate-700/40'
                        : ''
                    }`}
                  >
                    Days
                  </button>
                </div>
              )}
            </div>
          </div>

          <p className="text-[10px] text-slate-400 mt-1">
            after a previous message (day = 24h)
          </p>
        </div>

        {/* Section B: Sending Time Options (Screenshot 1 & 2) */}
        <div className="mb-3">
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            Sending Time
          </label>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsTimeDropdownOpen(!isTimeDropdownOpen);
                setIsUnitDropdownOpen(false);
                setIsDaysDropdownOpen(false);
                setIsTzDropdownOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold hover:border-slate-300 dark:hover:border-slate-600 transition-colors shadow-xs"
            >
              <span>{sendingMode === 'any_time' ? 'Any time' : 'Send between'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {/* Time Dropdown Menu (Screenshot 2) */}
            {isTimeDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-20 py-1 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setSendingMode('any_time');
                    setIsTimeDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs font-medium hover:bg-blue-50 dark:hover:bg-slate-700/60 transition-colors ${
                    sendingMode === 'any_time' ? 'text-blue-600 font-bold bg-blue-50/50 dark:bg-slate-700/40' : ''
                  }`}
                >
                  Any time
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSendingMode('send_between');
                    setIsTimeDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs font-medium hover:bg-blue-50 dark:hover:bg-slate-700/60 transition-colors ${
                    sendingMode === 'send_between' ? 'text-blue-600 font-bold bg-blue-50/50 dark:bg-slate-700/40' : ''
                  }`}
                >
                  Send between
                </button>
              </div>
            )}
          </div>

          {/* Time Range Inputs when "Send between" is active */}
          {sendingMode === 'send_between' && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Start Time</span>
                <span>End Time</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <span className="text-slate-400 text-xs font-semibold">to</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{formatTime12h(startTime)} – {formatTime12h(endTime)}</span>
                {startTime > endTime && (
                  <span className="text-amber-500 font-medium">Overnight</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Section C: Weekday Selection (Screenshot 1 & 3) */}
        <div className="mb-3">
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            Days of the Week
          </label>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsDaysDropdownOpen(!isDaysDropdownOpen);
                setIsUnitDropdownOpen(false);
                setIsTimeDropdownOpen(false);
                setIsTzDropdownOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold hover:border-slate-300 dark:hover:border-slate-600 transition-colors shadow-xs"
            >
              <div className="flex items-center gap-1.5 truncate">
                <Calendar className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="truncate">{getDaysButtonLabel()}</span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {/* Days Dropdown Menu with Checkboxes (Screenshot 3) */}
            {isDaysDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-20 py-1.5 max-h-56 overflow-y-auto">
                {/* Any Day toggle */}
                <label className="flex items-center gap-2.5 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer border-b border-slate-100 dark:border-slate-700/60 pb-2 mb-1">
                  <input
                    type="checkbox"
                    checked={isAnyDaySelected}
                    onChange={handleToggleAnyDay}
                    className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-0 border-slate-300 dark:border-slate-600"
                  />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Any Day
                  </span>
                </label>

                {/* Individual Days */}
                {ALL_WEEKDAYS.map((day) => {
                  const isChecked = allowedDays.includes(day.id);
                  return (
                    <label
                      key={day.id}
                      className="flex items-center gap-2.5 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleDay(day.id)}
                        className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-0 border-slate-300 dark:border-slate-600"
                      />
                      <span>{day.label}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Section D: Timezone Selector */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Timezone
            </label>
            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold truncate max-w-[150px]">
              {timezone}
            </span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsTzDropdownOpen(!isTzDropdownOpen);
                setIsUnitDropdownOpen(false);
                setIsTimeDropdownOpen(false);
                setIsDaysDropdownOpen(false);
              }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center gap-1.5 truncate">
                <Globe className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">{timezone}</span>
              </div>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>

            {isTzDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-20 py-1 max-h-48 overflow-y-auto">
                {COMMON_TIMEZONES.map((tz) => (
                  <button
                    key={tz.id}
                    type="button"
                    onClick={() => {
                      setTimezone(tz.id);
                      setIsTzDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs truncate hover:bg-blue-50 dark:hover:bg-slate-700/60 transition-colors ${
                      timezone === tz.id ? 'text-blue-600 font-bold bg-blue-50/50 dark:bg-slate-700/40' : ''
                    }`}
                  >
                    {tz.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Validation Error Banner */}
        {validationError && (
          <div className="mb-3 p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-[11px] flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Save & Update Schedule Button (Screenshot 1) */}
        <button
          type="button"
          onClick={handleSaveClick}
          className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>Save & Update Schedule</span>
        </button>

        {/* Informational Notice Box (Screenshot 1) */}
        <div className="mt-3 p-2.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <p className="text-[10px] leading-relaxed text-slate-600 dark:text-slate-300">
            After you update the schedule, all eligible messages will be immediately sent to contacts.
          </p>
        </div>
      </div>

      {/* Confirmation Dialog Modal (Section 4) */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Update Sending Schedule?
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  After you update the schedule, all eligible messages may be immediately sent to contacts.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setShowConfirmModal(false)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmUpdate}
                className="px-4 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
              >
                {isSaving ? 'Updating...' : 'Confirm & Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

