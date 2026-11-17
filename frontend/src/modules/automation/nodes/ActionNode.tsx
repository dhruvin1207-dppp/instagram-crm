import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import {
  Zap,
  Plus,
  Copy,
  Trash2,
  Package,
  Tag,
  UserCheck,
  AlertTriangle,
  Send,
  Sparkles,
  Clock,
  MessageSquare,
  CheckCircle2,
  Bell,
  Users,
  FileSpreadsheet,
} from 'lucide-react';
import { FlowNodeData, NodeActionItem } from '../types';

export const ActionNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as FlowNodeData;
  const actions: NodeActionItem[] = (nodeData.actions as any[]) || [];
  const nodeTitle = nodeData.title || 'Actions';

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onOpenActionsConfig) {
      nodeData.onOpenActionsConfig(id);
    } else if (nodeData.onOpenNodeConfig) {
      nodeData.onOpenNodeConfig(id);
    }
  };

  const handleAddActionClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onOpenPerformActionsModal) {
      nodeData.onOpenPerformActionsModal(id);
    } else if (nodeData.onOpenActionsConfig) {
      nodeData.onOpenActionsConfig(id);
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

  const renderActionLabel = (act: NodeActionItem) => {
    if (act.type === 'set_bot_field') {
      const fieldName = act.config?.botFieldName || act.config?.name || 'Unknown field';
      const val =
        act.config?.value !== undefined && act.config?.value !== '' ? String(act.config.value) : 'undefined';
      return {
        title: 'Set Bot Field',
        detail: `${fieldName} = ${val}`,
        icon: Package,
      };
    }
    if (act.type === 'add_tag') {
      const tagList = Array.isArray(act.config?.tags)
        ? act.config.tags
        : act.config?.tag
        ? [act.config.tag]
        : act.config?.value
        ? [act.config.value]
        : [];
      return {
        title: 'Add Tag',
        detail: tagList.length > 0 ? tagList.join(', ') : 'Select tag...',
        icon: Tag,
      };
    }
    if (act.type === 'remove_tag') {
      const tagList = Array.isArray(act.config?.tags)
        ? act.config.tags
        : act.config?.tag
        ? [act.config.tag]
        : act.config?.value
        ? [act.config.value]
        : [];
      return {
        title: 'Remove Tag',
        detail: tagList.length > 0 ? tagList.join(', ') : 'Select tag...',
        icon: Tag,
      };
    }
    if (act.type === 'set_user_field') {
      const fieldName = act.config?.fieldName || act.config?.name || 'Unknown field';
      const val =
        act.config?.value !== undefined && act.config?.value !== '' ? String(act.config.value) : 'undefined';
      return {
        title: 'Set User Field',
        detail: `${fieldName} (${val})`,
        icon: UserCheck,
      };
    }
    if (act.type === 'clear_user_field') {
      const fieldName = act.config?.fieldName || act.config?.name || 'Unknown field';
      return {
        title: 'Clear User Field',
        detail: `Clear ${fieldName}`,
        icon: UserCheck,
      };
    }
    if (act.type === 'delete_contact') {
      return {
        title: 'Delete Contact',
        detail: act.config?.confirmed ? 'Permanent CRM deletion' : 'Unconfirmed',
        icon: Trash2,
      };
    }
    if (act.type === 'make_external_request') {
      const method = act.config?.method || 'POST';
      const url = act.config?.url;
      return {
        title: 'Make External Request',
        detail: url ? `${method} – ${url}` : 'Click to configure request',
        icon: Send,
      };
    }
    if (act.type === 'log_conversion_event') {
      return {
        title: 'Log Conversion Event',
        detail: act.config?.eventName || 'Please select Conversion Event',
        icon: Sparkles,
      };
    }
    if (act.type === 'pause_all_automations') {
      const durationMap: Record<string, string> = {
        '30_minutes': '30 minutes',
        '1_hour': '1 hour',
        '3_hours': '3 hours',
        '6_hours': '6 hours',
        '12_hours': '12 hours',
        '1_day': '1 day',
        forever: 'Forever',
      };
      const dur = act.config?.pauseDuration || act.config?.duration;
      const detailLabel = dur ? durationMap[dur] || dur : 'Unknown amount of time';
      return {
        title: 'Pause all automations',
        detail: detailLabel,
        icon: Clock,
      };
    }
    if (act.type === 'mark_conversation_open' || act.type === 'mark_open') {
      return {
        title: 'Mark conversation as Open',
        detail: '',
        icon: MessageSquare,
      };
    }
    if (act.type === 'mark_conversation_closed' || act.type === 'mark_done') {
      return {
        title: 'Mark conversation as Closed',
        detail: '',
        icon: CheckCircle2,
      };
    }
    if (act.type === 'assign_conversation' || act.type === 'assign_agent') {
      const name = act.config?.assigneeName || act.config?.agentName || act.config?.groupName;
      return {
        title: 'Assign conversation',
        detail: name ? `${name}` : 'Choose a team member',
        icon: UserCheck,
      };
    }
    if (act.type === 'notify_assignees') {
      let detail = 'Select recipients';
      if (act.config?.wholeTeam) {
        detail = 'Whole team via E-mail';
      } else if (Array.isArray(act.config?.recipients) && act.config.recipients.length > 0) {
        const count = act.config.recipients.length;
        detail = `${count} ${count === 1 ? 'person' : 'people'} via E-mail`;
      }
      return {
        title: 'Notify Assignees',
        detail,
        icon: Bell,
      };
    }
    if (
      act.type === 'google_sheets_insert_row' ||
      act.type === 'gsheets_insert_row' ||
      act.type === 'insert_row'
    ) {
      const sName = act.config?.spreadsheetName || act.config?.sheetName;
      return {
        title: 'Google Sheets Actions',
        detail: sName ? `Insert Row (${sName})` : 'Insert Row',
        icon: FileSpreadsheet,
      };
    }
    if (
      act.type === 'google_sheets_get_row' ||
      act.type === 'gsheets_get_row' ||
      act.type === 'get_row'
    ) {
      const col = act.config?.searchColumn || act.config?.lookupColumn;
      return {
        title: 'Google Sheets Actions',
        detail: col ? `Get row by value (${col})` : 'Get row by value',
        icon: FileSpreadsheet,
      };
    }
    if (
      act.type === 'google_sheets_update_row' ||
      act.type === 'gsheets_update_row' ||
      act.type === 'update_row'
    ) {
      const sName = act.config?.spreadsheetName || act.config?.sheetName;
      return {
        title: 'Google Sheets Actions',
        detail: sName ? `Update Row (${sName})` : 'Update Row',
        icon: FileSpreadsheet,
      };
    }
    return {
      title: act.type || 'Action',
      detail: act.config?.value || act.value || '',
      icon: Tag,
    };
  };

  const visibleActions = actions.slice(0, 3);
  const remainingCount = actions.length - visibleActions.length;

  return (
    <div
      onClick={handleClick}
      className={`relative w-72 rounded-2xl bg-white dark:bg-slate-900 shadow-md border transition-all cursor-pointer select-none group ${
        selected
          ? 'border-amber-500 ring-2 ring-amber-400/30 shadow-lg'
          : 'border-slate-200/90 dark:border-slate-800 hover:border-amber-400/80'
      }`}
    >
      {/* Floating Action Controls on Top (Duplicate & Delete) */}
      <div
        className={`absolute -top-9 right-2 flex items-center gap-1 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 px-1 py-0.5 z-20 transition-opacity ${
          selected
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto'
        }`}
      >
        <button
          type="button"
          onClick={handleDuplicate}
          title="Duplicate Node"
          className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          title="Delete Node"
          className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Target input handle (Left) */}
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3 !h-3 !bg-amber-500 !border-2 !border-white dark:!border-slate-900"
      />

      {/* Header (ManyChat Light Amber/Yellow Styled) */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-amber-200/60 dark:border-amber-900/40 bg-[#FEF9C3]/80 dark:bg-amber-950/40 rounded-t-2xl">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-5 h-5 rounded-md bg-amber-400/80 dark:bg-amber-600 flex items-center justify-center text-amber-900 dark:text-white shrink-0 shadow-xs">
            <Zap className="w-3 h-3 fill-current" />
          </div>
          <span className="text-xs font-bold text-amber-950 dark:text-amber-100 truncate">
            {nodeTitle}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleDelete}
            title="Delete action node"
            className="p-1 rounded text-amber-900/60 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Node Body Content */}
      <div className="p-3.5 space-y-2">
        {actions.length === 0 ? (
          <div
            onClick={handleAddActionClick}
            className="w-full py-4 px-3 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl hover:border-amber-400 dark:hover:border-amber-500 hover:bg-amber-50/40 dark:hover:bg-amber-950/20 text-center transition-all group/dash"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 group-hover/dash:text-amber-600 dark:group-hover/dash:text-amber-400 flex items-center justify-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Click to add an action</span>
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {visibleActions.map((act, index) => {
              const info = renderActionLabel(act);
              const Icon = info.icon;
              return (
                <div
                  key={act.id || index}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 hover:border-amber-300 dark:hover:border-amber-600 transition-colors"
                >
                  <div className="flex items-center gap-2 mb-0.5">
                    <div className="w-4 h-4 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <Icon className="w-2.5 h-2.5" />
                    </div>
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                      {info.title}
                    </span>
                  </div>
                  {Boolean(info.detail) && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate pl-6">
                      {info.detail}
                    </p>
                  )}
                </div>
              );
            })}

            {remainingCount > 0 && (
              <div className="py-1 px-2 text-center rounded-lg bg-slate-100 dark:bg-slate-800/80 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                +{remainingCount} more action{remainingCount > 1 ? 's' : ''}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer / Next Step */}
      <div className="relative flex justify-end items-center px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
        <span className="mr-3">Next Step</span>
        <Handle
          type="source"
          position={Position.Right}
          id="output"
          className="!w-3 !h-3 !bg-amber-500 !border-2 !border-white dark:!border-slate-900 !right-[-6px]"
        />
      </div>
    </div>
  );
};
