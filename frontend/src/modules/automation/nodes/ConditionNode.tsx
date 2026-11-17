import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Filter, Copy, Trash2, Plus, Tag, Mail, UserCheck } from 'lucide-react';
import { FlowNodeData, ConditionItem } from '../types';

export const ConditionNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as FlowNodeData;
  const conditions: ConditionItem[] = (nodeData.conditions as any[]) || [];
  const operator = nodeData.operator || nodeData.conditionOperator || 'all';

  const handleClick = () => {
    if (nodeData.onOpenConditionConfig) {
      nodeData.onOpenConditionConfig(id);
    } else if (nodeData.onOpenNodeConfig) {
      nodeData.onOpenNodeConfig(id);
    }
  };

  const handleDuplicate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onDuplicateNode) {
      nodeData.onDuplicateNode(id);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onDeleteNode) {
      nodeData.onDeleteNode(id);
    }
  };

  const formatConditionSummary = (cond: ConditionItem) => {
    const isTag = cond.fieldType === 'tag' || cond.field === 'tag';
    const isRecommendedEmail =
      cond.category === 'recommended' && (cond.fieldType === 'email' || cond.field === 'email');
    const isRecommendedFollows =
      cond.category === 'recommended' &&
      (cond.fieldType === 'follows_your_account' || cond.field === 'follows_your_account');

    const op = cond.operator || (isRecommendedEmail ? 'is_known' : isRecommendedFollows ? 'yes' : 'is');

    if (isTag) {
      const opText = op === 'is' ? 'is' : "isn't";
      const tagText = cond.tagName || 'Select Tag';
      return `Tag ${opText} ${tagText}`;
    }
    if (isRecommendedEmail) {
      const opText = op === 'is_known' ? 'is known' : 'is unknown';
      return `Email ${opText}`;
    }
    if (isRecommendedFollows) {
      const opText = op === 'yes' ? 'Yes' : 'No';
      return `Follows your account ${opText}`;
    }

    const fieldName = cond.name || cond.field;

    // 1. Messaging Window Segment (Enum)
    if (cond.dataType === 'enum' || cond.field === 'messaging_window_segment') {
      const opLabel = op === "isn't" || op === 'isnt' ? "isn't" : 'is';
      const segLabel =
        cond.value === 'outside_window'
          ? 'Outside 24 hour window'
          : 'Recent interaction (< 24 hrs)';
      return `${fieldName} ${opLabel} ${segLabel}`;
    }

    // 2. Boolean Fields
    if (cond.dataType === 'boolean') {
      if (op === 'is_unknown' || op === 'is unknown') return `${fieldName} is unknown`;
      if (op === 'has_any_value' || op === 'has any value') return `${fieldName} has any value`;
      const opLabel = op === "isn't" || op === 'isnt' ? "isn't" : 'is';
      const valLabel = cond.value === 'no' || cond.value === false ? 'No' : 'Yes';
      return `${fieldName} ${opLabel} ${valLabel}`;
    }

    // 3. Date Fields
    if (cond.dataType === 'date' || cond.field === 'last_interaction' || cond.field === 'last_seen') {
      if (op === 'is_unknown' || op === 'is unknown') return `${fieldName} is unknown`;
      if (op === 'has_any_value' || op === 'has any value') return `${fieldName} has any value`;
      const opLabel =
        op === 'less_than'
          ? 'less than'
          : op === 'more_than'
          ? 'more than'
          : op;

      if (cond.dateType === 'specific_date' && cond.value) {
        try {
          const d = new Date(cond.value);
          const dateStr = !isNaN(d.getTime()) ? d.toLocaleDateString() : cond.value;
          return `${fieldName} ${opLabel} ${dateStr}`;
        } catch {
          return `${fieldName} ${opLabel} ${cond.value}`;
        }
      }
      return `${fieldName} ${opLabel} ${cond.timeAmount ?? 24} ${cond.timeUnit || 'hours'} ago`;
    }

    // 4. Number Fields (Follower Count, Custom Number Fields)
    if (cond.dataType === 'number' || cond.field === 'follower_count') {
      if (op === 'is_unknown' || op === 'is unknown') return `${fieldName} is unknown`;
      if (op === 'has_any_value' || op === 'has any value') return `${fieldName} has any value`;
      let symbol = op;
      if (op === 'greater_than') symbol = '>';
      else if (op === 'greater_than_or_equal') symbol = '>=';
      else if (op === 'less_than') symbol = '<';
      else if (op === 'less_than_or_equal') symbol = '<=';
      else if (op === 'is_exactly') symbol = '=';
      else if (op === "isn't" || op === 'isnt') symbol = '≠';
      return `${fieldName} ${symbol} ${cond.value !== undefined && cond.value !== null && cond.value !== '' ? cond.value : 0}`;
    }

    // 5. Dropdown / Select Fields
    if (cond.dataType === 'dropdown' || cond.dataType === 'select') {
      if (op === 'is_unknown' || op === 'is unknown') return `${fieldName} is unknown`;
      if (op === 'has_any_value' || op === 'has any value') return `${fieldName} has any value`;
      const opLabel = op === "isn't" || op === 'isnt' ? "isn't" : 'is';
      return `${fieldName} ${opLabel} ${cond.value || ''}`.trim();
    }

    // 6. Multi-select Fields
    if (cond.dataType === 'multiselect' || cond.dataType === 'multi_select') {
      if (op === 'is_unknown' || op === 'is unknown') return `${fieldName} is unknown`;
      if (op === 'has_any_value' || op === 'has any value') return `${fieldName} has any value`;
      const opLabel =
        op === 'contains_any_of'
          ? 'contains any of'
          : op === 'contains_all_of'
          ? 'contains all of'
          : op === 'doesnt_contain'
          ? "doesn't contain"
          : 'contains';
      const valStr = Array.isArray(cond.value) ? cond.value.join(', ') : cond.value || '';
      return `${fieldName} ${opLabel} ${valStr}`.trim();
    }

    // 5. Text Fields (First Name, Last Name, Phone, etc.)
    if (op === 'is_unknown' || op === 'is unknown') return `${fieldName} is unknown`;
    if (op === 'has_any_value' || op === 'has any value') return `${fieldName} has any value`;
    const opLabel =
      op === 'doesnt_contain' || op === "doesn't contain"
        ? "doesn't contain"
        : op === 'begins_with' || op === 'begins with'
        ? 'begins with'
        : op === "isn't" || op === 'isnt'
        ? "isn't"
        : op;
    const valText = cond.value !== undefined && cond.value !== null && cond.value !== '' ? `"${cond.value}"` : '';
    return `${fieldName} ${opLabel} ${valText}`.trim();
  };

  return (
    <div
      onClick={handleClick}
      className={`relative w-76 rounded-2xl bg-white dark:bg-slate-900 shadow-md border transition-all select-none group cursor-pointer ${
        selected
          ? 'border-teal-500 ring-2 ring-teal-400/30 shadow-lg'
          : 'border-slate-200/90 dark:border-slate-800 hover:border-teal-400/80'
      }`}
    >
      {/* Floating Action Controls on Top (Duplicate & Delete) */}
      <div
        className={`absolute -top-9 right-2 flex items-center gap-1 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 px-1 py-0.5 z-30 transition-opacity ${
          selected
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto'
        }`}
      >
        <button
          type="button"
          onClick={handleDuplicate}
          title="Duplicate this condition node"
          className="p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          title="Delete this condition node"
          className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Target Connection Handle (Input from Previous Step) */}
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3.5 !h-3.5 !bg-teal-500 !border-2 !border-white dark:!border-slate-900 !-left-2 shadow-xs"
      />

      {/* Node Header (Light Turquoise Theme, ManyChat Style) */}
      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-t-2xl border-b border-teal-200/70 dark:border-teal-900/50 bg-[#e6faf8] dark:bg-teal-950/40">
        <div className="w-5 h-5 rounded-md bg-teal-500 flex items-center justify-center text-white shrink-0 shadow-xs">
          <Filter className="w-3 h-3 fill-white text-teal-500" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight">
              Condition
            </p>
            <div className="flex items-center gap-1.5">
              {conditions.length > 0 && (
                <span className="text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-900/70 text-teal-700 dark:text-teal-300">
                  {operator === 'all' ? 'ALL' : 'ANY'}
                </span>
              )}
              <button
                type="button"
                onClick={handleDelete}
                title="Delete this condition node"
                className={`${
                  selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                } p-0.5 rounded text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Node Body / Branches */}
      {conditions.length === 0 ? (
        /* Empty State: "Click to add a condition" */
        <div className="p-3">
          <div className="w-full py-4 px-3 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:border-teal-400 dark:hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-teal-950/20 text-center transition-all group/dash">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 group-hover/dash:text-teal-600 dark:group-hover/dash:text-teal-400 flex items-center justify-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Click to add a condition</span>
            </p>
          </div>
          {/* Default Next Step output handle */}
          <div className="relative flex justify-end items-center mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
            <span className="mr-3">Next Step</span>
            <Handle
              type="source"
              position={Position.Right}
              id="output"
              className="!w-3 !h-3 !bg-teal-500 !border-2 !border-white dark:!border-slate-900 !right-[-6px]"
            />
          </div>
        </div>
      ) : (
        /* Configured State with Separate TRUE and FALSE Branches (Screenshot 2) */
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {/* 1. TRUE Branch Section: Yes, the contact matches */}
          <div className="relative p-3 bg-white dark:bg-slate-900">
            <div className="space-y-1.5 pr-4">
              {conditions.map((cond, idx) => (
                <div
                  key={cond.id || idx}
                  className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 truncate"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span className="truncate">{formatConditionSummary(cond)}</span>
                </div>
              ))}
            </div>

            {/* TRUE Source Handle (Green indicator, "Yes, the contact matches") */}
            <Handle
              type="source"
              position={Position.Right}
              id="true"
              title="Yes, the contact matches"
              className="!w-3.5 !h-3.5 !bg-emerald-500 !border-2 !border-white dark:!border-slate-900 !-right-1.5 shadow-xs"
            />
          </div>

          {/* 2. FALSE Branch Section: If not */}
          <div className="relative p-3 bg-slate-50/60 dark:bg-slate-850/40 rounded-b-2xl">
            <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400 pr-4 leading-snug">
              {operator === 'all'
                ? "The contact doesn't match all of these conditions"
                : "The contact doesn't match any of these conditions"}
            </p>

            {/* FALSE Source Handle (Amber/Orange indicator, "If not") */}
            <Handle
              type="source"
              position={Position.Right}
              id="false"
              title="If not"
              className="!w-3.5 !h-3.5 !bg-amber-500 !border-2 !border-white dark:!border-slate-900 !-right-1.5 shadow-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
};
