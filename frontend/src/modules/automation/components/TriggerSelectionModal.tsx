import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Search,
  Instagram,
  Users,
  MessageCircle,
  MessageSquare,
  Video,
  Radio,
  ExternalLink,
  UserPlus,
  Edit3,
  Sliders,
  Tag,
  BookmarkCheck,
  Calendar,
  Check,
} from 'lucide-react';
import { TriggerCategory, TriggerOption } from '../types';
import { INSTAGRAM_TRIGGERS, CONTACT_EVENT_TRIGGERS } from '../data/triggerOptions';

interface TriggerSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTrigger: (trigger: TriggerOption) => void;
  currentSelectedTriggerId?: string;
}

export const TriggerSelectionModal: React.FC<TriggerSelectionModalProps> = ({
  isOpen,
  onClose,
  onSelectTrigger,
  currentSelectedTriggerId,
}) => {
  const [activeCategory, setActiveCategory] = useState<TriggerCategory>('instagram');
  const [searchQuery, setSearchQuery] = useState('');

  // Reset search when category or open state changes
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
    }
  }, [isOpen, activeCategory]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Filter triggers based on search query
  const triggers = useMemo(() => {
    const sourceList =
      activeCategory === 'instagram' ? INSTAGRAM_TRIGGERS : CONTACT_EVENT_TRIGGERS;

    if (!searchQuery.trim()) return sourceList;

    const query = searchQuery.toLowerCase().trim();
    return sourceList.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.categoryLabel.toLowerCase().includes(query)
    );
  }, [activeCategory, searchQuery]);

  if (!isOpen) return null;

  const renderTriggerIcon = (trigger: TriggerOption) => {
    if (trigger.category === 'instagram') {
      return (
        <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 p-[1.5px] shrink-0 flex items-center justify-center shadow-xs">
          <div className="w-full h-full bg-white dark:bg-slate-900 rounded-full flex items-center justify-center">
            <Instagram className="w-4 h-4 text-rose-500" />
          </div>
        </div>
      );
    }

    // Contact Events Icons
    let Icon = Users;
    if (trigger.id === 'contact_created') Icon = UserPlus;
    else if (trigger.id === 'custom_field_changed') Icon = Edit3;
    else if (trigger.id === 'system_field_changed') Icon = Sliders;
    else if (trigger.id === 'tag_applied' || trigger.id === 'tag_removed') Icon = Tag;
    else if (trigger.id.includes('sequence')) Icon = BookmarkCheck;
    else if (trigger.id === 'datetime_occurred') Icon = Calendar;

    return (
      <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800/40 shrink-0 flex items-center justify-center text-blue-600 dark:text-blue-400">
        <Icon className="w-4 h-4" />
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
      {/* Modal Container */}
      <div
        className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col overflow-hidden max-h-[85vh] h-[580px] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header */}
        <div className="h-16 px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Start automation when...
          </h2>

          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeCategory === 'instagram'
                    ? 'Search in Instagram'
                    : 'Search in Contact Events'
                }
                className="w-full pl-9 pr-8 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body: Left Sidebar + Main Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Sidebar */}
          <div className="w-52 shrink-0 border-r border-slate-200/80 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900/40 space-y-1">
            {/* Instagram Option */}
            <button
              type="button"
              onClick={() => setActiveCategory('instagram')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeCategory === 'instagram'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs border border-slate-200/80 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900'
              }`}
            >
              <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 p-[1px] flex items-center justify-center">
                <div className="w-full h-full bg-white dark:bg-slate-900 rounded-[5px] flex items-center justify-center">
                  <Instagram className="w-3 h-3 text-rose-500" />
                </div>
              </div>
              <span>Instagram</span>
            </button>

            {/* Contact Events Option */}
            <button
              type="button"
              onClick={() => setActiveCategory('contact_event')}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                activeCategory === 'contact_event'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs border border-slate-200/80 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4 text-blue-500" />
              <span>Contact Events</span>
            </button>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 overflow-y-auto p-6 bg-white dark:bg-slate-900">
            {/* Category Header */}
            <div className="mb-5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {activeCategory === 'instagram' ? 'Triggers' : 'Contact Events'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeCategory === 'instagram'
                  ? 'Specific Instagram event that starts your automation.'
                  : "Contact event is a specific event on the ManyChat's side that starts your automation."}
              </p>
            </div>

            {/* Triggers Cards List */}
            {triggers.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <Search className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  No triggers found matching "{searchQuery}"
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 underline"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {triggers.map((trigger) => {
                  const isSelected =
                    currentSelectedTriggerId === trigger.id ||
                    currentSelectedTriggerId === trigger.name;

                  return (
                    <div
                      key={trigger.id}
                      onClick={() => onSelectTrigger(trigger)}
                      className={`group relative flex items-center gap-3.5 p-3.5 rounded-xl border transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 ring-1 ring-blue-500 shadow-xs'
                          : 'border-slate-200/90 dark:border-slate-800 hover:border-blue-400 hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Icon */}
                      {renderTriggerIcon(trigger)}

                      {/* Text info */}
                      <div className="flex-1 min-w-0">
                        <span className="block text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {trigger.categoryLabel}
                        </span>
                        <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors mt-0.5">
                          {trigger.name}
                        </h4>
                      </div>

                      {/* Selected checkmark indicator */}
                      {isSelected && (
                        <div className="shrink-0 w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

