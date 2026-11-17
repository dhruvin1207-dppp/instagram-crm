import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  X,
  Tag,
  Mail,
  UserCheck,
  MousePointerClick,
  Megaphone,
  Webhook,
  ListOrdered,
  Clock,
  Users,
  Type,
  Phone,
  CheckCircle2,
  Hash,
  MessageSquare,
  Eye,
  CheckSquare,
  BadgeCheck,
  UserPlus,
  Instagram,
  Calendar,
  ToggleLeft,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Filter as FilterIcon,
  Database,
  Braces,
  Check,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../stores/authStore';
import { ConditionItem } from '../types';

interface ConditionSelectionPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCondition: (condition: ConditionItem) => void;
  existingConditionIds?: string[];
}

type CategoryTab = 'recommended' | 'general_filters' | 'system_fields' | 'custom_fields';

export const ConditionSelectionPopup: React.FC<ConditionSelectionPopupProps> = ({
  isOpen,
  onClose,
  onSelectCondition,
  existingConditionIds = [],
}) => {
  const { currentWorkspace } = useAuthStore();
  const [activeTab, setActiveTab] = useState<CategoryTab>('recommended');
  const [searchQuery, setSearchQuery] = useState('');
  const [isInstagramExpanded, setIsInstagramExpanded] = useState(true);

  // Dynamically fetch Custom User Fields from backend MongoDB
  const { data: customFieldsData, isLoading: isLoadingCustomFields } = useQuery<any[]>({
    queryKey: ['custom-fields-conditions', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/custom-fields');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id) && isOpen,
  });

  // Base Category Definitions
  const recommendedConditions: ConditionItem[] = useMemo(
    () => [
      {
        id: 'tag',
        field: 'tag',
        name: 'Tag',
        description: 'Check if a contact has a specific tag.',
        category: 'recommended',
        fieldType: 'tag',
      },
      {
        id: 'email',
        field: 'email',
        name: 'Email',
        description: "Check if a contact's email is known.",
        category: 'recommended',
        fieldType: 'email',
      },
      {
        id: 'follows_your_account',
        field: 'follows_your_account',
        name: 'Follows your account',
        description: 'Check if a contact is your follower.',
        category: 'recommended',
        fieldType: 'follows_your_account',
      },
    ],
    []
  );

  const generalFiltersConditions: ConditionItem[] = useMemo(
    () => [
      {
        id: 'tag_general',
        field: 'tag',
        name: 'Tag',
        category: 'general_filters',
        fieldType: 'tag',
      },
      {
        id: 'opted_in_through_widget',
        field: 'opted_in_widget',
        name: 'Opted-In Through Widget',
        category: 'general_filters',
        fieldType: 'general',
      },
      {
        id: 'opted_in_through_ad',
        field: 'opted_in_ad',
        name: 'Opted-In Through Ad',
        category: 'general_filters',
        fieldType: 'general',
      },
      {
        id: 'opted_in_through_api',
        field: 'opted_in_api',
        name: 'Opted-In Through API',
        category: 'general_filters',
        fieldType: 'general',
      },
      {
        id: 'sequence_subscription',
        field: 'sequence_subscription',
        name: 'Sequence subscription',
        category: 'general_filters',
        fieldType: 'general',
      },
      {
        id: 'current_time',
        field: 'current_time',
        name: 'Current time',
        category: 'general_filters',
        fieldType: 'general',
      },
      {
        id: 'segment',
        field: 'segment',
        name: 'Segment',
        category: 'general_filters',
        fieldType: 'general',
      },
    ],
    []
  );

  const systemGeneralConditions: ConditionItem[] = useMemo(
    () => [
      { id: 'first_name', field: 'first_name', name: 'First Name', category: 'system_fields', fieldType: 'system', dataType: 'text' },
      { id: 'last_name', field: 'last_name', name: 'Last Name', category: 'system_fields', fieldType: 'system', dataType: 'text' },
      { id: 'full_name', field: 'full_name', name: 'Full Name', category: 'system_fields', fieldType: 'system', dataType: 'text' },
      { id: 'email_system', field: 'email', name: 'Email', category: 'system_fields', fieldType: 'system', dataType: 'text' },
      { id: 'phone', field: 'phone', name: 'Phone', category: 'system_fields', fieldType: 'system', dataType: 'text' },
      { id: 'subscribed', field: 'subscribed', name: 'Subscribed', category: 'system_fields', fieldType: 'system', dataType: 'boolean' },
      { id: 'contact_id', field: 'contact_id', name: 'Contact Id', category: 'system_fields', fieldType: 'system', dataType: 'text' },
      { id: 'last_reply_type', field: 'last_reply_type', name: 'Last Reply Type', category: 'system_fields', fieldType: 'system', dataType: 'text' },
    ],
    []
  );

  const systemInstagramConditions: ConditionItem[] = useMemo(
    () => [
      { id: 'ig_last_interaction', field: 'last_interaction', name: 'Last Interaction', category: 'system_fields', fieldType: 'instagram', dataType: 'date' },
      { id: 'ig_last_seen', field: 'last_seen', name: 'Last Seen', category: 'system_fields', fieldType: 'instagram', dataType: 'date' },
      { id: 'ig_messaging_window_segment', field: 'messaging_window_segment', name: 'Messaging window segment', category: 'system_fields', fieldType: 'instagram', dataType: 'enum' },
      { id: 'ig_follower_count', field: 'follower_count', name: 'Follower Count', category: 'system_fields', fieldType: 'instagram', dataType: 'number' },
      { id: 'ig_username', field: 'username', name: 'Username', category: 'system_fields', fieldType: 'instagram', dataType: 'text' },
      { id: 'ig_opted_in', field: 'opted_in', name: 'Opted-In', category: 'system_fields', fieldType: 'instagram', dataType: 'boolean' },
      { id: 'ig_follows_your_account', field: 'follows_your_account', name: 'Follows your account', category: 'system_fields', fieldType: 'instagram', dataType: 'boolean' },
      { id: 'ig_verified', field: 'is_verified', name: 'Verified', category: 'system_fields', fieldType: 'instagram', dataType: 'boolean' },
      { id: 'ig_business_follows_contact', field: 'business_follows_contact', name: 'Business Follows Contact', category: 'system_fields', fieldType: 'instagram', dataType: 'boolean' },
      { id: 'ig_page_name', field: 'page_name', name: 'Page Name', category: 'system_fields', fieldType: 'instagram', dataType: 'text' },
    ],
    []
  );

  // Convert fetched custom user fields to ConditionItem format
  const customUserConditions: ConditionItem[] = useMemo(() => {
    if (!customFieldsData || !Array.isArray(customFieldsData)) return [];
    return customFieldsData.map((cf) => {
      const rawType = (cf.type || 'text').toLowerCase();
      let dataType: any = 'text';
      if (rawType === 'number') dataType = 'number';
      else if (rawType === 'date' || rawType === 'datetime') dataType = 'date';
      else if (rawType === 'boolean') dataType = 'boolean';
      else if (rawType === 'dropdown' || rawType === 'select') dataType = 'dropdown';
      else if (rawType === 'multiselect' || rawType === 'multi_select') dataType = 'multiselect';

      return {
        id: `custom_${cf._id || cf.name}`,
        field: cf.name,
        name: cf.name,
        description: cf.description || `Custom ${cf.type || 'text'} field`,
        category: 'custom_fields',
        fieldType: 'custom',
        dataType,
        customFieldType: cf.type || 'text',
        customFieldId: cf._id,
        customFieldKey: cf.key,
        options: Array.isArray(cf.options) ? cf.options : [],
      };
    });
  }, [customFieldsData]);

  // Combined flat list of all conditions for global search
  const allConditions: ConditionItem[] = useMemo(() => {
    return [
      ...recommendedConditions,
      ...generalFiltersConditions,
      ...systemGeneralConditions,
      ...systemInstagramConditions,
      ...customUserConditions,
    ];
  }, [
    recommendedConditions,
    generalFiltersConditions,
    systemGeneralConditions,
    systemInstagramConditions,
    customUserConditions,
  ]);

  // Filtered conditions based on search query
  const filteredSearchConditions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    // Deduplicate by name & category
    const map = new Map<string, ConditionItem>();
    for (const c of allConditions) {
      const match =
        c.name.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q)) ||
        c.category.toLowerCase().includes(q);
      if (match && !map.has(c.name)) {
        map.set(c.name, c);
      }
    }
    return Array.from(map.values());
  }, [allConditions, searchQuery]);

  if (!isOpen) return null;

  const renderIcon = (c: ConditionItem) => {
    if (c.fieldType === 'tag') {
      return <Tag className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.fieldType === 'email' || c.field === 'email') {
      return <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.fieldType === 'follows_your_account' || c.field === 'follows_your_account') {
      return <UserCheck className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'opted_in_through_widget') {
      return <MousePointerClick className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'opted_in_through_ad') {
      return <Megaphone className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'opted_in_through_api') {
      return <Webhook className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'sequence_subscription') {
      return <ListOrdered className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'current_time' || c.id === 'ig_last_interaction' || c.id === 'ig_messaging_window_segment') {
      return <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'segment') {
      return <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.field === 'phone') {
      return <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.field === 'subscribed') {
      return <CheckCircle2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.field === 'contact_id' || c.field === 'follower_count') {
      return <Hash className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.field === 'last_reply_type') {
      return <MessageSquare className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'ig_last_seen') {
      return <Eye className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'ig_opted_in') {
      return <CheckSquare className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'ig_verified') {
      return <BadgeCheck className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'ig_business_follows_contact') {
      return <UserPlus className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
    }
    if (c.id === 'ig_page_name') {
      return <Instagram className="w-3.5 h-3.5 text-pink-500 shrink-0" />;
    }
    // Custom field types (matching Screenshot 1)
    if (c.fieldType === 'custom') {
      const type = (c.customFieldType || c.dataType || 'text').toLowerCase();
      if (type === 'number') {
        return <span className="font-bold text-xs text-amber-600 dark:text-amber-400">#</span>;
      }
      if (type === 'boolean') {
        return <ToggleLeft className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
      }
      if (type === 'date' || type === 'datetime') {
        return <Calendar className="w-3.5 h-3.5 text-purple-500 shrink-0" />;
      }
      if (type === 'dropdown' || type === 'select') {
        return <ListOrdered className="w-3.5 h-3.5 text-sky-500 shrink-0" />;
      }
      if (type === 'multiselect' || type === 'multi_select') {
        return <CheckSquare className="w-3.5 h-3.5 text-indigo-500 shrink-0" />;
      }
      return <span className="font-bold text-xs text-blue-600 dark:text-blue-400">T</span>;
    }

    return <Type className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
  };

  const handleItemClick = (condition: ConditionItem) => {
    onSelectCondition(condition);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      {/* Click outside backdrop to close */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 flex flex-col max-h-[85vh]">
        {/* Top Search Header */}
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900">
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conditions..."
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body: Left Categories + Right Conditions */}
        <div className="flex-1 min-h-[380px] max-h-[460px] flex overflow-hidden">
          {searchQuery.trim() ? (
            /* Search Results View */
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 pb-1">
                Search Results ({filteredSearchConditions.length})
              </p>
              {filteredSearchConditions.length > 0 ? (
                filteredSearchConditions.map((c) => {
                  const isAlreadyAdded = existingConditionIds.includes(c.id) || existingConditionIds.includes(c.field);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleItemClick(c)}
                      className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-left transition-all group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          {renderIcon(c)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {c.name}
                          </p>
                          {c.description && (
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                              {c.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 capitalize">
                          {c.category.replace('_', ' ')}
                        </span>
                        {isAlreadyAdded && (
                          <span className="flex items-center gap-1 text-[10px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded-full">
                            <Check className="w-3 h-3" /> Added
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="py-12 text-center text-slate-400 dark:text-slate-500 space-y-1">
                  <p className="text-xs font-semibold">No conditions found</p>
                  <p className="text-[11px]">No conditions match "{searchQuery}"</p>
                </div>
              )}
            </div>
          ) : (
            /* Tabbed Category View */
            <>
              {/* Left Column: Category Navigation */}
              <div className="w-48 shrink-0 border-r border-slate-100 dark:border-slate-800 p-2.5 space-y-1 bg-slate-50/50 dark:bg-slate-950/40 select-none">
                <button
                  type="button"
                  onClick={() => setActiveTab('recommended')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-all ${
                    activeTab === 'recommended'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-xs border border-slate-200/70 dark:border-slate-700/70'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <span className="truncate">Recommended</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('general_filters')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-all ${
                    activeTab === 'general_filters'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-xs border border-slate-200/70 dark:border-slate-700/70'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <FilterIcon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">General Filters</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('system_fields')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-all ${
                    activeTab === 'system_fields'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-xs border border-slate-200/70 dark:border-slate-700/70'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Database className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">System Fields</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('custom_fields')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-all ${
                    activeTab === 'custom_fields'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-xs border border-slate-200/70 dark:border-slate-700/70'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Braces className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">Custom User Fields</span>
                  </div>
                  {customUserConditions.length > 0 && (
                    <span className="text-[10px] font-bold text-slate-400 px-1.5 py-0.2 rounded-full bg-slate-200/60 dark:bg-slate-800">
                      {customUserConditions.length}
                    </span>
                  )}
                </button>
              </div>

              {/* Right Column: Conditions List */}
              <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
                {/* CATEGORY 1: RECOMMENDED */}
                {activeTab === 'recommended' && (
                  <div className="space-y-1">
                    {recommendedConditions.map((c) => {
                      const isAdded = existingConditionIds.includes(c.id) || existingConditionIds.includes(c.field);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleItemClick(c)}
                          className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-left transition-all group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                              {renderIcon(c)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                {c.name}
                              </p>
                              {c.description && (
                                <p className="text-[10px] text-slate-400 dark:text-slate-500">
                                  {c.description}
                                </p>
                              )}
                            </div>
                          </div>
                          {isAdded && (
                            <span className="flex items-center gap-1 text-[10px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded-full shrink-0">
                              <Check className="w-3 h-3" /> Added
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* CATEGORY 2: GENERAL FILTERS */}
                {activeTab === 'general_filters' && (
                  <div className="space-y-1">
                    {generalFiltersConditions.map((c) => {
                      const isAdded = existingConditionIds.includes(c.id) || existingConditionIds.includes(c.field);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleItemClick(c)}
                          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-left transition-all group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                              {renderIcon(c)}
                            </div>
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                              {c.name}
                            </span>
                          </div>
                          {isAdded && (
                            <span className="flex items-center gap-1 text-[10px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded-full shrink-0">
                              <Check className="w-3 h-3" /> Added
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* CATEGORY 3: SYSTEM FIELDS */}
                {activeTab === 'system_fields' && (
                  <div className="space-y-1">
                    {/* General System Fields */}
                    {systemGeneralConditions.map((c) => {
                      const isAdded = existingConditionIds.includes(c.id) || existingConditionIds.includes(c.field);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleItemClick(c)}
                          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-left transition-all group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                              {renderIcon(c)}
                            </div>
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                              {c.name}
                            </span>
                          </div>
                          {isAdded && (
                            <span className="flex items-center gap-1 text-[10px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded-full shrink-0">
                              <Check className="w-3 h-3" /> Added
                            </span>
                          )}
                        </button>
                      );
                    })}

                    {/* Instagram Sub-Group Header (Expandable) */}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setIsInstagramExpanded((prev) => !prev)}
                        className="w-full flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <Instagram className="w-4 h-4 text-pink-500 shrink-0" />
                          <span>Instagram</span>
                        </div>
                        {isInstagramExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>

                      {/* Instagram Sub-Fields List */}
                      {isInstagramExpanded && (
                        <div className="mt-1 pl-3 space-y-1 border-l-2 border-pink-200 dark:border-pink-900/50 ml-2">
                          {systemInstagramConditions.map((c) => {
                            const isAdded = existingConditionIds.includes(c.id) || existingConditionIds.includes(c.field);
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => handleItemClick(c)}
                                className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-all group"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-5 h-5 rounded-md bg-pink-50 dark:bg-pink-950/40 flex items-center justify-center shrink-0">
                                    {renderIcon(c)}
                                  </div>
                                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                                    {c.name}
                                  </span>
                                </div>
                                {isAdded && (
                                  <span className="flex items-center gap-1 text-[10px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded-full shrink-0">
                                    <Check className="w-3 h-3" /> Added
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* CATEGORY 4: CUSTOM USER FIELDS */}
                {activeTab === 'custom_fields' && (
                  <div className="space-y-1">
                    {isLoadingCustomFields ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        Loading custom user fields...
                      </div>
                    ) : customUserConditions.length > 0 ? (
                      customUserConditions.map((c) => {
                        const isAdded = existingConditionIds.includes(c.id) || existingConditionIds.includes(c.field);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleItemClick(c)}
                            className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-left transition-all group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center shrink-0">
                                {renderIcon(c)}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                  {c.name}
                                </p>
                                <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                                  {c.customFieldType || 'text'}
                                </p>
                              </div>
                            </div>
                            {isAdded && (
                              <span className="flex items-center gap-1 text-[10px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded-full shrink-0">
                                <Check className="w-3 h-3" /> Added
                              </span>
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <div className="py-12 text-center text-slate-400 dark:text-slate-500 space-y-1">
                        <p className="text-xs font-semibold">No custom user fields found</p>
                        <p className="text-[11px]">
                          Custom fields created in your CRM will appear here automatically.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

