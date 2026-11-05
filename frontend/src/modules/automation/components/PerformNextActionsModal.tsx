import React, { useState } from 'react';
import {
  X,
  Star,
  UserCheck,
  Workflow,
  MessageSquare,
  Megaphone,
  FileSpreadsheet,
  Package,
  Layers,
  ArrowRight,
  Send,
  Zap,
  Tag,
  Trash2,
  CheckCircle2,
  Clock,
  Sparkles,
  Lock,
  Bell,
} from 'lucide-react';

interface PerformNextActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAction: (actionType: string) => void;
}

type ActionCategory =
  | 'recently_used'
  | 'contact_data'
  | 'automation'
  | 'inbox'
  | 'ads_optimization'
  | 'google_sheets';

interface ActionItemDef {
  id: string;
  title: string;
  description: string;
  icon: any;
  isImplemented?: boolean;
  badge?: string;
}

export const PerformNextActionsModal: React.FC<PerformNextActionsModalProps> = ({
  isOpen,
  onClose,
  onSelectAction,
}) => {
  const [activeCategory, setActiveCategory] = useState<ActionCategory>('automation');

  if (!isOpen) return null;

  const categories: Array<{ id: ActionCategory; label: string; icon: any }> = [
    { id: 'recently_used', label: 'Recently used', icon: Star },
    { id: 'contact_data', label: 'Contact data', icon: UserCheck },
    { id: 'automation', label: 'Automation', icon: Workflow },
    { id: 'inbox', label: 'Inbox', icon: MessageSquare },
    { id: 'ads_optimization', label: 'Ads Optimization', icon: Megaphone },
    { id: 'google_sheets', label: 'Google Sheets', icon: FileSpreadsheet },
  ];

  const automationActions: ActionItemDef[] = [
    {
      id: 'set_bot_field',
      title: 'Set Bot Field',
      description: 'Manage business data such as the quantities of product',
      icon: Package,
      isImplemented: true,
    },
    {
      id: 'subscribe_sequence',
      title: 'Subscribe to Sequence',
      description: 'Subscribe contacts to a Sequence of messages',
      icon: Layers,
      isImplemented: false,
    },
    {
      id: 'unsubscribe_sequence',
      title: 'Unsubscribe from Sequence',
      description: 'Unsubscribe contacts from a Sequence of messages',
      icon: Layers,
      isImplemented: false,
    },
    {
      id: 'make_external_request',
      title: 'Make External Request',
      description: 'Send an HTTP request to your server with different types of data',
      icon: Send,
      isImplemented: true,
    },
    {
      id: 'log_conversion_event',
      title: 'Log Conversion event',
      description: 'Track your earnings using conversion events',
      icon: Sparkles,
      isImplemented: true,
    },
    {
      id: 'update_instagram_custom_audience',
      title: 'Update Instagram Custom Audience',
      description: 'Add or remove contacts from your Instagram Custom Audience',
      icon: UserCheck,
      isImplemented: false,
    },
    {
      id: 'pause_all_automations',
      title: 'Pause all automations',
      description: 'Pause messages for certain contacts, for as long as you like',
      icon: Clock,
      isImplemented: true,
    },
  ];

  const contactDataActions: ActionItemDef[] = [
    {
      id: 'add_tag',
      title: 'Add Tag',
      description: 'Assign a tag to the Instagram contact',
      icon: Tag,
      isImplemented: true,
    },
    {
      id: 'remove_tag',
      title: 'Remove Tag',
      description: 'Remove an existing tag from the contact',
      icon: Tag,
      isImplemented: true,
    },
    {
      id: 'set_user_field',
      title: 'Set User Field',
      description: 'Update custom contact attributes and properties',
      icon: UserCheck,
      isImplemented: true,
    },
    {
      id: 'clear_user_field',
      title: 'Clear User Field',
      description: 'Reset a user field to empty value',
      icon: UserCheck,
      isImplemented: true,
    },
    {
      id: 'delete_contact',
      title: 'Delete Contact',
      description: 'Permanently remove contact and associated history',
      icon: Trash2,
      isImplemented: true,
    },
    {
      id: 'set_instagram_opt_in',
      title: 'Set Instagram Opt-in',
      description: 'Opt-in contact for marketing broadcasts',
      icon: CheckCircle2,
      isImplemented: false,
    },
    {
      id: 'set_instagram_opt_out',
      title: 'Set Instagram Opt-out',
      description: 'Opt-out contact from automated messaging',
      icon: X,
      isImplemented: false,
    },
  ];

  const inboxActions: ActionItemDef[] = [
    {
      id: 'mark_conversation_open',
      title: 'Mark conversation as Open',
      description: 'Mark conversation as "Open" for ongoing interaction',
      icon: MessageSquare,
      isImplemented: true,
    },
    {
      id: 'mark_conversation_closed',
      title: 'Mark conversation as Closed',
      description: 'Mark conversation as "Closed" for concluding interaction',
      icon: CheckCircle2,
      isImplemented: true,
    },
    {
      id: 'assign_conversation',
      title: 'Assign conversation',
      description: 'Assign conversation to one of your team members',
      icon: UserCheck,
      isImplemented: true,
    },
    {
      id: 'notify_assignees',
      title: 'Notify Assignees',
      description: 'Notify your team members about incoming messages or events',
      icon: Bell,
      isImplemented: true,
    },
  ];

  const adsOptimizationActions: ActionItemDef[] = [
    {
      id: 'track_lead',
      title: 'Track Lead Conversion',
      description: 'Report lead event to Meta Marketing Conversions API',
      icon: Megaphone,
      isImplemented: false,
    },
    {
      id: 'track_purchase',
      title: 'Track Purchase Conversion',
      description: 'Send purchase value event to Meta Ads engine',
      icon: Sparkles,
      isImplemented: false,
    },
  ];

  const googleSheetsActions: ActionItemDef[] = [
    {
      id: 'google_sheets_insert_row',
      title: 'Insert row',
      description: 'Send Instagram CRM contact and automation data to Google Sheets.',
      icon: FileSpreadsheet,
      isImplemented: true,
    },
    {
      id: 'google_sheets_get_row',
      title: 'Get row by value',
      description: 'Return Google Sheets data to the automation.',
      icon: FileSpreadsheet,
      isImplemented: true,
    },
    {
      id: 'google_sheets_update_row',
      title: 'Update row',
      description: 'Update an existing Google Sheets row with automation data.',
      icon: FileSpreadsheet,
      isImplemented: true,
    },
  ];

  const getCategoryActions = () => {
    switch (activeCategory) {
      case 'recently_used':
        return [automationActions[0]];
      case 'contact_data':
        return contactDataActions;
      case 'automation':
        return automationActions;
      case 'inbox':
        return inboxActions;
      case 'ads_optimization':
        return adsOptimizationActions;
      case 'google_sheets':
        return googleSheetsActions;
      default:
        return automationActions;
    }
  };

  const getCategoryHeader = () => {
    switch (activeCategory) {
      case 'recently_used':
        return { title: 'Recently used', desc: 'Quickly access actions you used previously' };
      case 'contact_data':
        return { title: 'Contact data', desc: 'Manage contact tags, fields, and permissions' };
      case 'automation':
        return { title: 'Automation', desc: 'Manage Automation workflow' };
      case 'inbox':
        return { title: 'Inbox', desc: 'Manage Inbox behavior' };
      case 'ads_optimization':
        return { title: 'Ads Optimization', desc: 'Meta Ads tracking and audiences' };
      case 'google_sheets':
        return { title: 'Google Sheets', desc: 'Sync data with Google Spreadsheets' };
    }
  };

  const handleActionClick = (action: ActionItemDef) => {
    if (!action.isImplemented) {
      return;
    }
    onSelectAction(action.id);
    onClose();
  };

  const currentHeader = getCategoryHeader();
  const currentActions = getCategoryActions();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col h-[520px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Perform next actions...
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Two-Column Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left Category Sidebar */}
          <div className="w-52 border-r border-slate-100 dark:border-slate-800 p-3 space-y-1 overflow-y-auto shrink-0 select-none bg-slate-50/50 dark:bg-slate-950/30">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-bold border border-slate-200/80 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? cat.id === 'google_sheets'
                          ? 'text-emerald-500'
                          : 'text-blue-600 dark:text-blue-400'
                        : cat.id === 'google_sheets'
                        ? 'text-emerald-500'
                        : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right Content Area */}
          <div className="flex-1 p-5 overflow-y-auto space-y-3">
            {/* Category Title */}
            <div className="mb-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                {currentHeader.title}
              </h3>
              <p className="text-[11px] text-slate-400">{currentHeader.desc}</p>
            </div>

            {/* Action Cards List */}
            <div className="space-y-2">
              {currentActions.map((act) => {
                const Icon = act.icon;
                const isEnabled = act.isImplemented;

                return (
                  <div
                    key={act.id}
                    onClick={() => handleActionClick(act)}
                    className={`group relative p-3.5 rounded-2xl border transition-all text-left flex items-start gap-3.5 ${
                      isEnabled
                        ? 'border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 hover:bg-blue-50/20 dark:hover:bg-blue-950/20 cursor-pointer shadow-xs hover:shadow-sm'
                        : 'border-slate-100 dark:border-slate-800/70 bg-slate-50/40 dark:bg-slate-900/40 opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        isEnabled
                          ? 'border-blue-100 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold ${
                            isEnabled
                              ? 'text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {act.title}
                        </span>

                        {act.badge && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase tracking-wider bg-blue-600 text-white shadow-xs">
                            {act.badge}
                          </span>
                        )}

                        {!isEnabled && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            Upcoming
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal mt-0.5 line-clamp-2">
                        {act.description}
                      </p>
                    </div>

                    {isEnabled && (
                      <div className="text-slate-300 group-hover:text-blue-500 transition-colors self-center">
                        <ArrowRight className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

