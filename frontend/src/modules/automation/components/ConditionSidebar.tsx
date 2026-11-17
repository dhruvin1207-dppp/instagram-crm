import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  X,
  Filter,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Tag,
  Mail,
  UserCheck,
  Type,
  HelpCircle,
  Pencil,
  ArrowRight,
  Unlink,
  MessageSquare,
  Zap,
  Phone,
  AlertTriangle,
  AlertCircle,
  Calendar,
  Clock,
  Users,
  BadgeCheck,
  Check,
  Braces,
  Settings2,
  ListOrdered,
  CheckSquare,
  ToggleLeft,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../stores/authStore';
import { FlowNodeData, ConditionItem, ConditionOperatorLogic } from '../types';
import { ConditionSelectionPopup } from './ConditionSelectionPopup';
import { TagSelectionPopup } from './TagSelectionPopup';

interface ConditionSidebarProps {
  isOpen: boolean;
  nodeId: string;
  nodeData: FlowNodeData;
  onUpdate: (updatedData: FlowNodeData) => void;
  onClose: () => void;
  onDeleteNode?: (nodeId: string) => void;
  connectedTrueNode?: { id: string; title: string; type?: string } | null;
  connectedFalseNode?: { id: string; title: string; type?: string } | null;
  onChooseNextStep?: (nodeId: string, branch: 'true' | 'false') => void;
  onDisconnectBranch?: (nodeId: string, branch: 'true' | 'false') => void;
}

export const ConditionSidebar: React.FC<ConditionSidebarProps> = ({
  isOpen,
  nodeId,
  nodeData,
  onUpdate,
  onClose,
  onDeleteNode,
  connectedTrueNode,
  connectedFalseNode,
  onChooseNextStep,
  onDisconnectBranch,
}) => {
  const { currentWorkspace } = useAuthStore();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [tagPickerConditionIndex, setTagPickerConditionIndex] = useState<number | null>(null);
  const [editingConditionIndex, setEditingConditionIndex] = useState<number | null>(null);

  // Fetch real-time messaging window stats from backend
  const { data: messagingWindowStats } = useQuery<{ recentCount: number; outsideCount: number }>({
    queryKey: ['messaging-window-stats', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/contacts/stats/messaging-window');
      return res.data?.data || { recentCount: 0, outsideCount: 0 };
    },
    enabled: Boolean(currentWorkspace?.id) && isOpen,
  });

  // Fetch active custom user fields for verification and options
  const { data: customFieldsList } = useQuery<any[]>({
    queryKey: ['custom-fields-conditions', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/custom-fields');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id) && isOpen,
  });

  if (!isOpen) return null;

  // Current operator logic: 'all' (AND) or 'any' (OR), default to 'all'
  const currentOperator: ConditionOperatorLogic =
    nodeData.operator || nodeData.conditionOperator || 'all';

  // Current conditions list
  const conditions: ConditionItem[] = (nodeData.conditions as any[]) || [];

  const handleSelectOperator = (op: ConditionOperatorLogic) => {
    setIsDropdownOpen(false);
    onUpdate({
      ...nodeData,
      operator: op,
      conditionOperator: op,
    });
  };

  const handleAddCondition = (newCond: ConditionItem) => {
    // Avoid duplicate additions of exact same condition
    const exists = conditions.some(
      (c) => c.id === newCond.id || (c.field === newCond.field && c.category === newCond.category)
    );
    if (exists) return;

    // Set smart defaults matching ManyChat reference screenshots
    let defaultOp = 'is';
    let defaultValue: any = '';
    let defaultDataType = newCond.dataType;
    let defaultDateType: 'specific_date' | 'relative' = 'relative';
    let defaultTimeAmount = 24;
    let defaultTimeUnit: 'hours' | 'days' | 'minutes' = 'hours';

    // 1. Recommended Conditions
    if (newCond.fieldType === 'tag' || newCond.field === 'tag') {
      defaultOp = 'is';
      defaultDataType = 'tag';
    } else if (newCond.category === 'recommended' && newCond.fieldType === 'email') {
      defaultOp = 'is_known';
      defaultDataType = 'email';
    } else if (
      newCond.category === 'recommended' &&
      (newCond.fieldType === 'follows_your_account' || newCond.field === 'follows_your_account')
    ) {
      defaultOp = 'yes';
      defaultValue = 'yes';
      defaultDataType = 'boolean';
    }
    // 2. Custom User Fields
    else if (newCond.category === 'custom_fields' || newCond.fieldType === 'custom') {
      const cType = (newCond.customFieldType || newCond.dataType || 'text').toLowerCase();
      if (cType === 'number') {
        defaultOp = 'greater_than';
        defaultValue = '';
        defaultDataType = 'number';
      } else if (cType === 'boolean') {
        defaultOp = 'is';
        defaultValue = 'yes';
        defaultDataType = 'boolean';
      } else if (cType === 'date' || cType === 'datetime') {
        defaultOp = 'after';
        defaultDateType = 'relative';
        defaultTimeAmount = 24;
        defaultTimeUnit = 'hours';
        defaultValue = '';
        defaultDataType = 'date';
      } else if (cType === 'dropdown' || cType === 'select') {
        defaultOp = 'is';
        defaultValue = newCond.options?.[0] || '';
        defaultDataType = 'dropdown';
      } else if (cType === 'multiselect' || cType === 'multi_select') {
        defaultOp = 'contains';
        defaultValue = [];
        defaultDataType = 'multiselect';
      } else {
        defaultOp = 'is';
        defaultValue = '';
        defaultDataType = 'text';
      }
    }
    // 3. System Fields
    else if (newCond.dataType === 'text') {
      defaultOp = 'is_unknown';
      defaultValue = '';
    } else if (newCond.dataType === 'boolean') {
      defaultOp = 'is';
      defaultValue = 'yes';
    } else if (newCond.dataType === 'date') {
      defaultOp = 'after';
      defaultDateType = 'relative';
      defaultTimeAmount = 24;
      defaultTimeUnit = 'hours';
      defaultValue = '';
    } else if (newCond.dataType === 'number') {
      defaultOp = 'greater_than';
      defaultValue = 1000;
    } else if (newCond.dataType === 'enum') {
      defaultOp = 'is';
      defaultValue = 'recent_interaction';
    }

    const preparedCond: ConditionItem = {
      ...newCond,
      dataType: defaultDataType || newCond.dataType || 'text',
      operator: newCond.operator || defaultOp,
      value: newCond.value !== undefined ? newCond.value : defaultValue,
      caseSensitive: newCond.caseSensitive ?? false,
      dateType: newCond.dateType || defaultDateType,
      timeAmount: newCond.timeAmount !== undefined ? newCond.timeAmount : defaultTimeAmount,
      timeUnit: newCond.timeUnit || defaultTimeUnit,
      options: newCond.options || [],
    };

    const updated = [...conditions, preparedCond];
    const newIndex = updated.length - 1;
    onUpdate({
      ...nodeData,
      conditions: updated,
    });

    if (preparedCond.fieldType === 'tag' && !preparedCond.tagId) {
      setTagPickerConditionIndex(newIndex);
    } else {
      setEditingConditionIndex(newIndex);
    }
  };

  const handleRemoveCondition = (indexToRemove: number) => {
    const updated = conditions.filter((_, idx) => idx !== indexToRemove);
    if (editingConditionIndex === indexToRemove) {
      setEditingConditionIndex(null);
    } else if (editingConditionIndex !== null && editingConditionIndex > indexToRemove) {
      setEditingConditionIndex(editingConditionIndex - 1);
    }
    onUpdate({
      ...nodeData,
      conditions: updated,
    });
  };

  const handleUpdateCondition = (index: number, updates: Partial<ConditionItem>) => {
    const updated = conditions.map((c, idx) => (idx === index ? { ...c, ...updates } : c));
    onUpdate({
      ...nodeData,
      conditions: updated,
    });
  };

  const handleSelectTagForCondition = (index: number, tag: { id: string; name: string }) => {
    handleUpdateCondition(index, {
      tagId: tag.id,
      tagName: tag.name,
      name: `Tag: ${tag.name}`,
    });
    setTagPickerConditionIndex(null);
  };

  // Helper to render condition icon (matching ManyChat Screenshot 1 & 2)
  const getConditionIcon = (cond: ConditionItem) => {
    if (cond.fieldType === 'tag' || cond.field === 'tag') {
      return <Tag className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />;
    }
    if (cond.category === 'recommended' && (cond.fieldType === 'email' || cond.field === 'email')) {
      return <Mail className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
    }
    if (
      cond.category === 'recommended' &&
      (cond.fieldType === 'follows_your_account' || cond.field === 'follows_your_account')
    ) {
      return <UserCheck className="w-3.5 h-3.5 text-pink-500 shrink-0" />;
    }

    // Custom user field icons (ManyChat style: # for number, T for text)
    if (cond.category === 'custom_fields' || cond.fieldType === 'custom') {
      const cType = (cond.customFieldType || cond.dataType || 'text').toLowerCase();
      if (cType === 'number') {
        return <span className="font-bold text-xs text-amber-600 dark:text-amber-400 shrink-0">#</span>;
      }
      if (cType === 'boolean') {
        return <ToggleLeft className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
      }
      if (cType === 'date' || cType === 'datetime') {
        return <Calendar className="w-3.5 h-3.5 text-purple-500 shrink-0" />;
      }
      if (cType === 'dropdown' || cType === 'select') {
        return <ListOrdered className="w-3.5 h-3.5 text-sky-500 shrink-0" />;
      }
      if (cType === 'multiselect' || cType === 'multi_select') {
        return <CheckSquare className="w-3.5 h-3.5 text-indigo-500 shrink-0" />;
      }
      return <span className="font-bold text-xs text-blue-600 dark:text-blue-400 shrink-0">T</span>;
    }

    // System fields
    if (cond.dataType === 'date' || cond.field === 'last_interaction' || cond.field === 'last_seen') {
      return <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
    }
    if (cond.dataType === 'number' || cond.field === 'follower_count') {
      return <Users className="w-3.5 h-3.5 text-indigo-500 shrink-0" />;
    }
    if (cond.dataType === 'enum' || cond.field === 'messaging_window_segment') {
      return <Clock className="w-3.5 h-3.5 text-sky-500 shrink-0" />;
    }
    if (cond.dataType === 'boolean') {
      return <BadgeCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
    }
    if (cond.field === 'email') {
      return <Mail className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
    }
    if (cond.field === 'phone') {
      return <Phone className="w-3.5 h-3.5 text-green-500 shrink-0" />;
    }
    return <Type className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
  };

  // Helper to get compact summary text for condition
  const getConditionSummaryBadge = (cond: ConditionItem) => {
    const isTag = cond.fieldType === 'tag' || cond.field === 'tag';
    const isRecommendedEmail =
      cond.category === 'recommended' && (cond.fieldType === 'email' || cond.field === 'email');
    const isRecommendedFollows =
      cond.category === 'recommended' &&
      (cond.fieldType === 'follows_your_account' || cond.field === 'follows_your_account');

    if (isTag) {
      const op = cond.operator === 'is' ? 'is' : "isn't";
      return `${op} ${cond.tagName || 'Select Tag'}`;
    }
    if (isRecommendedEmail) {
      return cond.operator === 'is_unknown' ? 'is unknown' : 'is known';
    }
    if (isRecommendedFollows) {
      return cond.operator === 'no' ? 'No' : 'Yes';
    }

    const op = cond.operator || 'is';

    if (cond.dataType === 'dropdown' || cond.dataType === 'select') {
      if (op === 'is_unknown') return 'is unknown';
      if (op === 'has_any_value') return 'has any value';
      const opLabel = op === "isn't" ? "isn't" : 'is';
      return `${opLabel} ${cond.value || ''}`.trim();
    }

    if (cond.dataType === 'multiselect' || cond.dataType === 'multi_select') {
      if (op === 'is_unknown') return 'is unknown';
      if (op === 'has_any_value') return 'has any value';
      const opLabel =
        op === 'contains_any_of'
          ? 'contains any'
          : op === 'contains_all_of'
          ? 'contains all'
          : op === 'doesnt_contain'
          ? "doesn't contain"
          : 'contains';
      const valStr = Array.isArray(cond.value) ? cond.value.join(', ') : cond.value || '';
      return `${opLabel} ${valStr}`.trim();
    }

    if (cond.dataType === 'enum' || cond.field === 'messaging_window_segment') {
      const opLabel = op === "isn't" || op === 'isnt' ? "isn't" : 'is';
      const segLabel =
        cond.value === 'outside_window' ? 'Outside 24h' : '< 24 hrs';
      return `${opLabel} ${segLabel}`;
    }

    if (cond.dataType === 'boolean') {
      if (op === 'is_unknown' || op === 'is unknown') return 'is unknown';
      if (op === 'has_any_value' || op === 'has any value') return 'has any value';
      const opLabel = op === "isn't" || op === 'isnt' ? "isn't" : 'is';
      const valLabel = cond.value === 'no' || cond.value === false ? 'No' : 'Yes';
      return `${opLabel} ${valLabel}`;
    }

    if (cond.dataType === 'date' || cond.field === 'last_interaction' || cond.field === 'last_seen') {
      if (op === 'is_unknown' || op === 'is unknown') return 'is unknown';
      if (op === 'has_any_value' || op === 'has any value') return 'has any value';
      const opLabel =
        op === 'less_than' ? 'less than' : op === 'more_than' ? 'more than' : op;
      if (cond.dateType === 'specific_date' && cond.value) {
        return `${opLabel} ${String(cond.value).slice(0, 10)}`;
      }
      return `${opLabel} ${cond.timeAmount ?? 24} ${cond.timeUnit || 'hours'} ago`;
    }

    if (cond.dataType === 'number' || cond.field === 'follower_count') {
      if (op === 'is_unknown' || op === 'is unknown') return 'is unknown';
      if (op === 'has_any_value' || op === 'has any value') return 'has any value';
      const opText = op.replace(/_/g, ' ');
      const valText = cond.value !== undefined && cond.value !== null && cond.value !== '' ? cond.value : 'null';
      return `${opText} ${valText}`;
    }

    if (op === 'is_unknown' || op === 'is unknown') return 'is unknown';
    if (op === 'has_any_value' || op === 'has any value') return 'has any value';
    const opLabel =
      op === 'doesnt_contain'
        ? "doesn't contain"
        : op === 'begins_with'
        ? 'begins with'
        : op === "isn't"
        ? "isn't"
        : op;
    return `${opLabel} ${cond.value ? `"${cond.value}"` : ''}`.trim();
  };

  return (
    <>
      <div className="w-80 md:w-88 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-xl flex flex-col z-30 animate-in slide-in-from-left duration-200 select-none">
        {/* Header - Light Turquoise Accent (ManyChat Style) */}
        <div className="px-4 py-3 border-b border-teal-200/70 dark:border-teal-900/50 bg-[#e6faf8] dark:bg-teal-950/40 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-teal-500 flex items-center justify-center text-white shrink-0 shadow-xs">
              <Filter className="w-3.5 h-3.5 fill-white text-teal-500" />
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Condition</h3>
              <Pencil className="w-3 h-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer" />
            </div>
          </div>
          <div className="flex items-center gap-1">
            {onDeleteNode && (
              <button
                type="button"
                onClick={() => {
                  onDeleteNode(nodeId);
                  onClose();
                }}
                title="Delete this condition node"
                className="p-1 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors mr-1 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Subheader: "Does the contact match" + Dropdown */}
          <div className="space-y-1 relative">
            <p className="text-xs text-slate-600 dark:text-slate-400 font-normal">
              Does the contact match
            </p>

            {/* Operator Dropdown Trigger Link */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-300 underline underline-offset-2 transition-colors cursor-pointer group"
              >
                <span>
                  {currentOperator === 'all'
                    ? 'all of the following conditions?'
                    : 'any of the following conditions?'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-blue-500 dark:text-sky-400 group-hover:translate-y-0.5 transition-transform" />
              </button>

              {/* Dropdown Menu Options (ManyChat Style) */}
              {isDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setIsDropdownOpen(false)} />
                  <div className="absolute left-0 top-6 z-40 w-64 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1 overflow-hidden animate-in fade-in duration-100">
                    <button
                      type="button"
                      onClick={() => handleSelectOperator('all')}
                      className={`w-full px-3 py-2 text-left text-xs transition-colors flex flex-col ${
                        currentOperator === 'all'
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750'
                      }`}
                    >
                      <span>all of the following conditions</span>
                      <span className="text-[10px] text-slate-400 font-normal">
                        Logical AND: Satisfies all conditions
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectOperator('any')}
                      className={`w-full px-3 py-2 text-left text-xs transition-colors flex flex-col ${
                        currentOperator === 'any'
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750'
                      }`}
                    >
                      <span>any of the following conditions</span>
                      <span className="text-[10px] text-slate-400 font-normal">
                        Logical OR: Satisfies at least one condition
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Configured Conditions List */}
          {conditions.length > 0 && (
            <div className="space-y-3 pt-1">
              {conditions.map((cond, index) => {
                const isTag = cond.fieldType === 'tag' || cond.field === 'tag';
                const isRecommendedEmail =
                  cond.category === 'recommended' &&
                  (cond.fieldType === 'email' || cond.field === 'email');
                const isRecommendedFollows =
                  cond.category === 'recommended' &&
                  (cond.fieldType === 'follows_your_account' ||
                    cond.field === 'follows_your_account');

                const isCustomField =
                  cond.category === 'custom_fields' || cond.fieldType === 'custom';

                const isDeletedCustomField =
                  isCustomField &&
                  cond.customFieldId &&
                  customFieldsList &&
                  !customFieldsList.some((cf) => cf._id === cond.customFieldId || cf.name === cond.field);

                const isExpanded = editingConditionIndex === index;
                const op = cond.operator || 'is';

                return (
                  <div
                    key={cond.id || index}
                    className={`rounded-xl border transition-all duration-150 ${
                      isExpanded
                        ? 'bg-white dark:bg-slate-855 border-teal-500 shadow-md ring-1 ring-teal-400/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/80 hover:border-teal-300 dark:hover:border-teal-600'
                    }`}
                  >
                    {/* Header Row of Condition Card */}
                    <div
                      onClick={() => setEditingConditionIndex(isExpanded ? null : index)}
                      className="p-2.5 flex items-center justify-between gap-1.5 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {getConditionIcon(cond)}
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {isTag
                            ? 'Tag'
                            : isRecommendedEmail
                            ? 'Email'
                            : isRecommendedFollows
                            ? 'Follows your account'
                            : cond.name || cond.field}
                        </span>

                        {/* Compact Badge */}
                        <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 max-w-[130px] truncate shadow-2xs">
                          {getConditionSummaryBadge(cond)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingConditionIndex(isExpanded ? null : index);
                          }}
                          className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveCondition(index);
                          }}
                          title="Remove condition"
                          className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Warning if custom field is deleted or deactivated */}
                    {isDeletedCustomField && (
                      <div className="mx-2.5 mb-1.5 p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center gap-1.5 text-[10px] text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>Field was deleted or deactivated in workspace settings.</span>
                      </div>
                    )}

                    {/* EXPANDED TWO-COLUMN CONFIGURATION PANEL (ManyChat Screenshots 2 & 3) */}
                    {isExpanded && (
                      <div className="border-t border-slate-200 dark:border-slate-700/80 p-3 bg-slate-50/50 dark:bg-slate-900/60 rounded-b-xl space-y-3">
                        {/* 1. TAG CONDITION CONFIGURATION */}
                        {isTag && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-medium text-slate-500">Operator:</span>
                              <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5 text-xs">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: 'is' })}
                                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                                    op === 'is'
                                      ? 'bg-teal-500 text-white shadow-xs'
                                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                  }`}
                                >
                                  is
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: "isn't" })}
                                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                                    op === "isn't"
                                      ? 'bg-teal-500 text-white shadow-xs'
                                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                  }`}
                                >
                                  isn't
                                </button>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setTagPickerConditionIndex(index)}
                              className="w-full py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-teal-500 flex items-center justify-between shadow-2xs"
                            >
                              <span className="truncate">{cond.tagName || 'Select Tag'}</span>
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                          </div>
                        )}

                        {/* 2. RECOMMENDED EMAIL CONFIGURATION */}
                        {isRecommendedEmail && (
                          <div className="space-y-1.5">
                            <span className="text-[11px] font-medium text-slate-500">Condition:</span>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleUpdateCondition(index, { operator: 'is_known' })}
                                className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                                  op === 'is_known'
                                    ? 'bg-teal-500 text-white border-teal-500 shadow-xs'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                is known
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateCondition(index, { operator: 'is_unknown' })}
                                className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                                  op === 'is_unknown'
                                    ? 'bg-teal-500 text-white border-teal-500 shadow-xs'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                is unknown
                              </button>
                            </div>
                          </div>
                        )}

                        {/* 3. RECOMMENDED FOLLOWS YOUR ACCOUNT */}
                        {isRecommendedFollows && (
                          <div className="space-y-1.5">
                            <span className="text-[11px] font-medium text-slate-500">Follower status:</span>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleUpdateCondition(index, { operator: 'yes', value: 'yes' })}
                                className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                                  op === 'yes'
                                    ? 'bg-teal-500 text-white border-teal-500 shadow-xs'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateCondition(index, { operator: 'no', value: 'no' })}
                                className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                                  op === 'no'
                                    ? 'bg-teal-500 text-white border-teal-500 shadow-xs'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                No
                              </button>
                            </div>
                          </div>
                        )}

                        {/* 4. TEXT FIELD CONFIGURATION (System & Custom Text Fields, Screenshot 2) */}
                        {cond.dataType === 'text' && !isTag && !isRecommendedEmail && (
                          <div className="grid grid-cols-12 gap-2">
                            {/* Left Column: Operators List */}
                            <div className="col-span-5 border-r border-slate-200 dark:border-slate-700/80 pr-1 space-y-0.5">
                              {[
                                { id: 'is', label: 'is' },
                                { id: "isn't", label: "isn't" },
                                { id: 'has_any_value', label: 'has any value' },
                                { id: 'contains', label: 'contains' },
                                { id: 'doesnt_contain', label: "doesn't contain" },
                                { id: 'begins_with', label: 'begins with' },
                                { id: 'is_unknown', label: 'is unknown' },
                              ].map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: item.id })}
                                  className={`w-full text-left px-2 py-1 rounded text-xs transition-colors ${
                                    op === item.id
                                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold border-l-2 border-teal-500'
                                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {item.label}
                                </button>
                              ))}
                            </div>

                            {/* Right Column: Text Input & Case Sensitive Checkbox */}
                            <div className="col-span-7 space-y-2 pl-1">
                              {!['has_any_value', 'is_unknown'].includes(op) ? (
                                <>
                                  <div className="relative">
                                    <input
                                      type="text"
                                      placeholder="Enter text"
                                      value={cond.value || ''}
                                      onChange={(e) =>
                                        handleUpdateCondition(index, { value: e.target.value })
                                      }
                                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                                    />
                                    <button
                                      type="button"
                                      title="Insert variable"
                                      className="absolute right-2 top-1.5 text-slate-400 hover:text-teal-600"
                                    >
                                      <Braces className="w-3.5 h-3.5" />
                                    </button>
                                  </div>

                                  <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(cond.caseSensitive)}
                                      onChange={(e) =>
                                        handleUpdateCondition(index, {
                                          caseSensitive: e.target.checked,
                                        })
                                      }
                                      className="rounded text-teal-600 focus:ring-teal-500 w-3.5 h-3.5"
                                    />
                                    <span>Case Sensitive</span>
                                  </label>
                                </>
                              ) : (
                                <p className="text-[11px] text-slate-500 italic pt-1">
                                  {op === 'is_unknown'
                                    ? 'Matches contacts where this field is missing or empty.'
                                    : 'Matches contacts where this field has any non-empty value.'}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* 5. DATE FIELD CONFIGURATION (System & Custom Date Fields, Screenshot 3) */}
                        {cond.dataType === 'date' && (
                          <div className="grid grid-cols-12 gap-2">
                            {/* Left Column: Date Operators */}
                            <div className="col-span-5 border-r border-slate-200 dark:border-slate-700/80 pr-1 space-y-0.5">
                              {[
                                { id: 'after', label: 'after' },
                                { id: 'before', label: 'before' },
                                { id: 'on', label: 'on' },
                                { id: 'has_any_value', label: 'has any value' },
                                { id: 'is_unknown', label: 'is unknown' },
                                { id: 'less_than', label: 'less than' },
                                { id: 'more_than', label: 'more than' },
                              ].map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: item.id })}
                                  className={`w-full text-left px-2 py-1 rounded text-xs transition-colors ${
                                    op === item.id
                                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold border-l-2 border-teal-500'
                                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {item.label}
                                </button>
                              ))}
                            </div>

                            {/* Right Column: Type selector & DateTime / Duration Inputs */}
                            <div className="col-span-7 space-y-2 pl-1">
                              {['after', 'before', 'on'].includes(op) ? (
                                <>
                                  <div className="space-y-1">
                                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                      Type
                                    </label>
                                    <select
                                      value={cond.dateType || 'relative'}
                                      onChange={(e) =>
                                        handleUpdateCondition(index, {
                                          dateType: e.target.value as any,
                                        })
                                      }
                                      className="w-full px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                                    >
                                      <option value="relative">Relative duration</option>
                                      <option value="specific_date">Specific date</option>
                                    </select>
                                  </div>

                                  {cond.dateType === 'specific_date' ? (
                                    <div className="space-y-1">
                                      <input
                                        type="datetime-local"
                                        value={cond.value || ''}
                                        onChange={(e) =>
                                          handleUpdateCondition(index, { value: e.target.value })
                                        }
                                        className="w-full px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                                      />
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1.5 pt-0.5">
                                      <input
                                        type="number"
                                        min="1"
                                        value={cond.timeAmount ?? 24}
                                        onChange={(e) =>
                                          handleUpdateCondition(index, {
                                            timeAmount: Math.max(1, Number(e.target.value)),
                                          })
                                        }
                                        className="w-14 px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-center"
                                      />
                                      <select
                                        value={cond.timeUnit || 'hours'}
                                        onChange={(e) =>
                                          handleUpdateCondition(index, {
                                            timeUnit: e.target.value as any,
                                          })
                                        }
                                        className="flex-1 px-1.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                                      >
                                        <option value="minutes">Minutes</option>
                                        <option value="hours">Hours</option>
                                        <option value="days">Days</option>
                                      </select>
                                      <span className="text-[11px] text-slate-500">ago</span>
                                    </div>
                                  )}
                                </>
                              ) : ['less_than', 'more_than'].includes(op) ? (
                                <div className="space-y-1">
                                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                    Duration
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      min="1"
                                      value={cond.timeAmount ?? 24}
                                      onChange={(e) =>
                                        handleUpdateCondition(index, {
                                          timeAmount: Math.max(1, Number(e.target.value)),
                                        })
                                      }
                                      className="w-14 px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-center"
                                    />
                                    <select
                                      value={cond.timeUnit || 'hours'}
                                      onChange={(e) =>
                                        handleUpdateCondition(index, {
                                          timeUnit: e.target.value as any,
                                        })
                                      }
                                      className="flex-1 px-1.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                                    >
                                      <option value="minutes">Minutes</option>
                                      <option value="hours">Hours</option>
                                      <option value="days">Days</option>
                                    </select>
                                    <span className="text-[11px] text-slate-500">ago</span>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500 italic pt-1">
                                  {op === 'is_unknown'
                                    ? 'Matches contacts with no recorded interaction date.'
                                    : 'Matches contacts with a valid recorded interaction date.'}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* 6. BOOLEAN FIELD CONFIGURATION (System & Custom Boolean Fields) */}
                        {cond.dataType === 'boolean' && !isRecommendedFollows && (
                          <div className="grid grid-cols-12 gap-2">
                            {/* Left Column: Operators */}
                            <div className="col-span-5 border-r border-slate-200 dark:border-slate-700/80 pr-1 space-y-0.5">
                              {[
                                { id: 'is', label: 'is' },
                                { id: "isn't", label: "isn't" },
                                { id: 'has_any_value', label: 'has any value' },
                                { id: 'is_unknown', label: 'is unknown' },
                              ].map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: item.id })}
                                  className={`w-full text-left px-2 py-1 rounded text-xs transition-colors ${
                                    op === item.id
                                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold border-l-2 border-teal-500'
                                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {item.label}
                                </button>
                              ))}
                            </div>

                            {/* Right Column: Yes / No Toggle */}
                            <div className="col-span-7 space-y-2 pl-1">
                              {['is', "isn't"].includes(op) ? (
                                <div className="space-y-1">
                                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                    Value
                                  </label>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateCondition(index, { value: 'yes' })}
                                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold border text-center transition-colors ${
                                        cond.value === 'yes' || cond.value === true || cond.value === undefined
                                          ? 'bg-teal-500 text-white border-teal-500 shadow-xs'
                                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      Yes
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateCondition(index, { value: 'no' })}
                                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold border text-center transition-colors ${
                                        cond.value === 'no' || cond.value === false
                                          ? 'bg-teal-500 text-white border-teal-500 shadow-xs'
                                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      No
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500 italic pt-1">
                                  {op === 'is_unknown'
                                    ? 'Matches contacts where this boolean is unknown or unset.'
                                    : 'Matches contacts where this boolean has an explicit value (Yes or No).'}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* 7. MESSAGING WINDOW SEGMENT (Enum) */}
                        {(cond.dataType === 'enum' || cond.field === 'messaging_window_segment') && (
                          <div className="space-y-2.5">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-medium text-slate-500">Operator:</span>
                              <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5 text-xs">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: 'is' })}
                                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                                    op === 'is'
                                      ? 'bg-teal-500 text-white shadow-xs'
                                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                                  }`}
                                >
                                  is
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: "isn't" })}
                                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                                    op === "isn't"
                                      ? 'bg-teal-500 text-white shadow-xs'
                                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                                  }`}
                                >
                                  isn't
                                </button>
                              </div>
                            </div>

                            {/* Predefined Options with Dynamic Contact Counts */}
                            <div className="space-y-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateCondition(index, { value: 'recent_interaction' })
                                }
                                className={`w-full p-2 rounded-xl text-left border flex items-center justify-between text-xs transition-colors ${
                                  cond.value === 'recent_interaction' || !cond.value
                                    ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-500 text-teal-900 dark:text-teal-200 font-semibold'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                <span>Recent interaction (&lt; 24 hrs)</span>
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                  {messagingWindowStats?.recentCount ?? 0}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateCondition(index, { value: 'outside_window' })
                                }
                                className={`w-full p-2 rounded-xl text-left border flex items-center justify-between text-xs transition-colors ${
                                  cond.value === 'outside_window'
                                    ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-500 text-teal-900 dark:text-teal-200 font-semibold'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                <span>Outside 24 hour window</span>
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                  {messagingWindowStats?.outsideCount ?? 0}
                                </span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* 8. NUMBER FIELDS (Follower Count & Custom Number Fields, Screenshot 2) */}
                        {(cond.dataType === 'number' || cond.field === 'follower_count') && (
                          <div className="grid grid-cols-12 gap-2">
                            {/* Left Column: Number Operators (ManyChat Screenshot 2) */}
                            <div className="col-span-6 border-r border-slate-200 dark:border-slate-700/80 pr-1 space-y-0.5">
                              {[
                                { id: 'greater_than', label: 'greater than' },
                                { id: 'greater_than_or_equal', label: 'greater than or equal' },
                                { id: 'less_than', label: 'less than' },
                                { id: 'less_than_or_equal', label: 'less than or equal' },
                                { id: 'is_exactly', label: 'is exactly' },
                                { id: "isn't", label: "isn't" },
                                { id: 'has_any_value', label: 'has any value' },
                                { id: 'is_unknown', label: 'is unknown' },
                              ].map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: item.id })}
                                  className={`w-full text-left px-2 py-1 rounded text-xs transition-colors ${
                                    op === item.id
                                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold border-l-2 border-teal-500'
                                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {item.label}
                                </button>
                              ))}
                            </div>

                            {/* Right Column: Enter formula / value input with {} variable button & validation */}
                            <div className="col-span-6 space-y-2 pl-1">
                              {!['has_any_value', 'is_unknown'].includes(op) ? (
                                <div className="space-y-1">
                                  <div className="relative">
                                    <input
                                      type="number"
                                      step="any"
                                      placeholder="Enter formula"
                                      value={cond.value !== undefined && cond.value !== null ? cond.value : ''}
                                      onChange={(e) => {
                                        const raw = e.target.value;
                                        handleUpdateCondition(index, {
                                          value: raw === '' ? '' : Number(raw),
                                        });
                                      }}
                                      className="w-full pl-2.5 pr-8 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                                    />
                                    <button
                                      type="button"
                                      title="Insert variable"
                                      className="absolute right-2 top-1.5 text-slate-400 hover:text-teal-600"
                                    >
                                      <Braces className="w-3.5 h-3.5" />
                                    </button>
                                  </div>

                                  {/* Red warning triangle if value is empty/null (matching Screenshot 2) */}
                                  {(cond.value === '' || cond.value === undefined || cond.value === null) && (
                                    <div className="flex items-center gap-1 text-[10px] text-rose-500 font-medium">
                                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                      <span>Value is required</span>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500 italic pt-1">
                                  {op === 'is_unknown'
                                    ? 'Matches contacts where this numeric value is missing/unknown.'
                                    : 'Matches contacts with any recorded numeric value.'}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* 9. DROPDOWN / SELECT CUSTOM FIELDS */}
                        {(cond.dataType === 'dropdown' || cond.dataType === 'select') && (
                          <div className="grid grid-cols-12 gap-2">
                            {/* Left Column: Operators */}
                            <div className="col-span-5 border-r border-slate-200 dark:border-slate-700/80 pr-1 space-y-0.5">
                              {[
                                { id: 'is', label: 'is' },
                                { id: "isn't", label: "isn't" },
                                { id: 'has_any_value', label: 'has any value' },
                                { id: 'is_unknown', label: 'is unknown' },
                              ].map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: item.id })}
                                  className={`w-full text-left px-2 py-1 rounded text-xs transition-colors ${
                                    op === item.id
                                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold border-l-2 border-teal-500'
                                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {item.label}
                                </button>
                              ))}
                            </div>

                            {/* Right Column: Option Select or Text */}
                            <div className="col-span-7 space-y-2 pl-1">
                              {!['has_any_value', 'is_unknown'].includes(op) ? (
                                <div className="space-y-1">
                                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                    Option
                                  </label>
                                  {cond.options && cond.options.length > 0 ? (
                                    <select
                                      value={cond.value || ''}
                                      onChange={(e) =>
                                        handleUpdateCondition(index, { value: e.target.value })
                                      }
                                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                                    >
                                      <option value="">Select an option...</option>
                                      {cond.options.map((opt: string) => (
                                        <option key={opt} value={opt}>
                                          {opt}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <input
                                      type="text"
                                      placeholder="Enter option value"
                                      value={cond.value || ''}
                                      onChange={(e) =>
                                        handleUpdateCondition(index, { value: e.target.value })
                                      }
                                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                                    />
                                  )}
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500 italic pt-1">
                                  {op === 'is_unknown'
                                    ? 'Matches contacts where this dropdown option is not selected.'
                                    : 'Matches contacts with any selected dropdown option.'}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* 10. MULTI-SELECT CUSTOM FIELDS */}
                        {(cond.dataType === 'multiselect' || cond.dataType === 'multi_select') && (
                          <div className="grid grid-cols-12 gap-2">
                            {/* Left Column: Operators */}
                            <div className="col-span-6 border-r border-slate-200 dark:border-slate-700/80 pr-1 space-y-0.5">
                              {[
                                { id: 'contains', label: 'contains' },
                                { id: 'doesnt_contain', label: "doesn't contain" },
                                { id: 'contains_any_of', label: 'contains any of' },
                                { id: 'contains_all_of', label: 'contains all of' },
                                { id: 'has_any_value', label: 'has any value' },
                                { id: 'is_unknown', label: 'is unknown' },
                              ].map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => handleUpdateCondition(index, { operator: item.id })}
                                  className={`w-full text-left px-2 py-1 rounded text-xs transition-colors ${
                                    op === item.id
                                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-bold border-l-2 border-teal-500'
                                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {item.label}
                                </button>
                              ))}
                            </div>

                            {/* Right Column: Multi-select Chips or Input */}
                            <div className="col-span-6 space-y-2 pl-1">
                              {!['has_any_value', 'is_unknown'].includes(op) ? (
                                <div className="space-y-1">
                                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                    Options
                                  </label>
                                  {cond.options && cond.options.length > 0 ? (
                                    <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto p-1 bg-white dark:bg-slate-850 rounded-lg border border-slate-200 dark:border-slate-700">
                                      {cond.options.map((opt: string) => {
                                        const currentArr: string[] = Array.isArray(cond.value)
                                          ? cond.value
                                          : typeof cond.value === 'string' && cond.value
                                          ? cond.value.split(',').map((s) => s.trim())
                                          : [];
                                        const isSelected = currentArr.includes(opt);
                                        return (
                                          <button
                                            key={opt}
                                            type="button"
                                            onClick={() => {
                                              const nextArr = isSelected
                                                ? currentArr.filter((item) => item !== opt)
                                                : [...currentArr, opt];
                                              handleUpdateCondition(index, { value: nextArr });
                                            }}
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                                              isSelected
                                                ? 'bg-teal-500 text-white border-teal-500 shadow-2xs'
                                                : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600 hover:border-teal-400'
                                            }`}
                                          >
                                            {opt}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <input
                                      type="text"
                                      placeholder="Comma-separated options"
                                      value={
                                        Array.isArray(cond.value)
                                          ? cond.value.join(', ')
                                          : cond.value || ''
                                      }
                                      onChange={(e) =>
                                        handleUpdateCondition(index, {
                                          value: e.target.value
                                            .split(',')
                                            .map((s) => s.trim())
                                            .filter(Boolean),
                                        })
                                      }
                                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                                    />
                                  )}
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500 italic pt-1">
                                  {op === 'is_unknown'
                                    ? 'Matches contacts with no selected options.'
                                    : 'Matches contacts with at least one option selected.'}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Done editing button */}
                        <div className="pt-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingConditionIndex(null)}
                            className="px-3 py-1 rounded-md bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Done</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* + Condition Button (Dashed style, ManyChat inspired) */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="w-full py-2.5 px-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:border-teal-500 dark:hover:border-teal-400 hover:bg-teal-50/40 dark:hover:bg-teal-950/20 text-center transition-all group/dash cursor-pointer"
            >
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300 group-hover/dash:text-teal-600 dark:group-hover/dash:text-teal-400 flex items-center justify-center gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                <span>Condition</span>
              </p>
            </button>
          </div>

          {/* TRUE AND FALSE BRANCHES (Screenshot 2) */}
          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
            {/* 1. TRUE Branch Section: "Yes, the contact matches" */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Yes, the contact matches
                </h4>
              </div>

              {connectedTrueNode ? (
                <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                      {connectedTrueNode.title || 'Next Step'}
                    </span>
                  </div>
                  {onDisconnectBranch && (
                    <button
                      type="button"
                      onClick={() => onDisconnectBranch(nodeId, 'true')}
                      title="Disconnect step"
                      className="p-1 rounded text-emerald-600 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onChooseNextStep && onChooseNextStep(nodeId, 'true')}
                  className="w-full py-2 px-3 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50/30 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer group"
                >
                  <span>Choose Next Step</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
                </button>
              )}
            </div>

            {/* 2. FALSE Branch Section: "If not" */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  If not
                </h4>
              </div>

              {/* "+ Add Another Condition" button */}
              <button
                type="button"
                onClick={() => setIsPickerOpen(true)}
                className="w-full py-1.5 px-3 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg hover:border-teal-500 hover:bg-teal-50/30 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Add Another Condition</span>
              </button>

              {connectedFalseNode ? (
                <div className="flex items-center justify-between p-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="font-semibold text-amber-900 dark:text-amber-200 truncate">
                      {connectedFalseNode.title || 'Next Step'}
                    </span>
                  </div>
                  {onDisconnectBranch && (
                    <button
                      type="button"
                      onClick={() => onDisconnectBranch(nodeId, 'false')}
                      title="Disconnect step"
                      className="p-1 rounded text-amber-600 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onChooseNextStep && onChooseNextStep(nodeId, 'false')}
                  className="w-full py-2 px-3 border border-slate-200 dark:border-slate-700 hover:border-amber-500 dark:hover:border-amber-500 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50/30 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer group"
                >
                  <span>Choose Next Step</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Footer / Tip */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 shrink-0 text-[11px] text-slate-500 flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5 text-teal-600 shrink-0" />
          <span>
            {currentOperator === 'all'
              ? 'Contact must match ALL added conditions to follow the Yes branch.'
              : 'Contact must match AT LEAST ONE condition to follow the Yes branch.'}
          </span>
        </div>
      </div>

      {/* Condition Selection Popup */}
      <ConditionSelectionPopup
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onSelectCondition={handleAddCondition}
        existingConditionIds={conditions.map((c) => c.id || c.field)}
      />

      {/* Searchable Tag Selection Popup */}
      {tagPickerConditionIndex !== null && (
        <TagSelectionPopup
          isOpen={tagPickerConditionIndex !== null}
          onClose={() => setTagPickerConditionIndex(null)}
          onSelectTag={(tag) => handleSelectTagForCondition(tagPickerConditionIndex, tag)}
          selectedTagId={conditions[tagPickerConditionIndex]?.tagId}
          selectedTagName={conditions[tagPickerConditionIndex]?.tagName}
        />
      )}
    </>
  );
};
