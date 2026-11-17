import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  X,
  Edit2,
  Check,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Package,
  Tag,
  Search,
  Sparkles,
  ArrowRight,
  HelpCircle,
  Braces,
  UserCheck,
  Calendar,
  Clock,
  Hash,
  Type as TypeIcon,
  ToggleLeft,
  AlertTriangle,
  Send,
  ExternalLink,
  MessageSquare,
  CheckCircle2,
  Bell,
  Users,
  Mail,
  User,
  FileSpreadsheet,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../stores/authStore';
import {
  FlowNodeData,
  NodeActionItem,
  BotField,
  TagItem,
  CustomUserField,
} from '../types';
import { EditDynamicRequestModal } from './EditDynamicRequestModal';
import { EditGoogleSheetsActionModal } from './EditGoogleSheetsActionModal';

interface ActionsSidebarProps {
  isOpen: boolean;
  nodeId: string;
  nodeData: FlowNodeData;
  onUpdate: (updatedData: FlowNodeData) => void;
  onClose: () => void;
  onOpenPerformActionsModal: () => void;
  onOpenCreateBotFieldModal: () => void;
  onOpenCreateTagModal: () => void;
  onOpenCreateUserFieldModal: () => void;
  onChooseNextStep?: () => void;
}

const CONTACT_VARIABLES = [
  { label: 'First Name', tag: '{{contact.first_name}}' },
  { label: 'Last Name', tag: '{{contact.last_name}}' },
  { label: 'Full Name', tag: '{{contact.full_name}}' },
  { label: 'Email', tag: '{{contact.email}}' },
  { label: 'Phone', tag: '{{contact.phone}}' },
  { label: 'Contact ID', tag: '{{contact.id}}' },
  { label: 'Username', tag: '{{contact.username}}' },
];

const STANDARD_CONVERSION_EVENTS = [
  'Purchase',
  'Lead',
  'CompleteRegistration',
  'Contact',
  'AddToCart',
  'InitiateCheckout',
  'AddPaymentInfo',
  'AddToWishlist',
  'CustomizeProduct',
  'Donate',
  'FindLocation',
  'Schedule',
  'Search',
  'StartTrial',
  'SubmitApplication',
  'Subscribe',
  'ViewContent',
];

const PAUSE_DURATION_OPTIONS = [
  { value: '30_minutes', label: '30 minutes' },
  { value: '1_hour', label: '1 hour' },
  { value: '3_hours', label: '3 hours' },
  { value: '6_hours', label: '6 hours' },
  { value: '12_hours', label: '12 hours' },
  { value: '1_day', label: '1 day' },
  { value: 'forever', label: 'Forever' },
];

export const ActionsSidebar: React.FC<ActionsSidebarProps> = ({
  isOpen,
  nodeId,
  nodeData,
  onUpdate,
  onClose,
  onOpenPerformActionsModal,
  onOpenCreateBotFieldModal,
  onOpenCreateTagModal,
  onOpenCreateUserFieldModal,
  onChooseNextStep,
}) => {
  const { currentWorkspace, user } = useAuthStore();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(nodeData.title || 'Actions');
  const [activeActionIndex, setActiveActionIndex] = useState<number>(0);

  // Dropdown & Search states
  const [botFieldDropdownOpen, setBotFieldDropdownOpen] = useState(false);
  const [botFieldSearch, setBotFieldSearch] = useState('');

  const [tagDropdownOpen, setTagDropdownOpen] = useState(false);
  const [tagSearch, setTagSearch] = useState('');

  const [userFieldDropdownOpen, setUserFieldDropdownOpen] = useState(false);
  const [userFieldSearch, setUserFieldSearch] = useState('');

  const [variablePickerOpen, setVariablePickerOpen] = useState(false);

  // New states for Make External Request, Log Conversion Event, Pause All Automations
  const [isDynamicRequestModalOpen, setIsDynamicRequestModalOpen] = useState(false);
  const [conversionDropdownOpen, setConversionDropdownOpen] = useState(false);
  const [conversionSearch, setConversionSearch] = useState('');
  const [conversionVariablePickerOpen, setConversionVariablePickerOpen] = useState(false);
  const [pauseDropdownOpen, setPauseDropdownOpen] = useState(false);

  // New states for Inbox Actions
  const [assignDropdownOpen, setAssignDropdownOpen] = useState(false);
  const [assignSearch, setAssignSearch] = useState('');
  const [notifyVariablePickerOpen, setNotifyVariablePickerOpen] = useState(false);
  const [isGoogleSheetsModalOpen, setIsGoogleSheetsModalOpen] = useState(false);

  const actions: NodeActionItem[] = (nodeData.actions as any[]) || [];

  // 1. Fetch Bot Fields
  const { data: botFieldsData } = useQuery<BotField[]>({
    queryKey: ['bot-fields-list', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/instagram/bot-fields');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });
  const botFields: BotField[] = botFieldsData || [];

  // 2. Fetch Tags
  const { data: tagsData } = useQuery<TagItem[]>({
    queryKey: ['tags-list', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/instagram/tags');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });
  const tags: TagItem[] = tagsData || [];

  // 3. Fetch Custom User Fields
  const { data: userFieldsData } = useQuery<CustomUserField[]>({
    queryKey: ['user-fields-list', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/instagram/user-fields');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });
  const userFields: CustomUserField[] = userFieldsData || [];

  // 4. Fetch Workspace Members for Assignment & Notifications
  const { data: teamMembersData } = useQuery<any[]>({
    queryKey: ['workspace-members', currentWorkspace?.id],
    queryFn: async () => {
      if (!currentWorkspace?.id) return [];
      const res = await api.get(`/workspaces/${currentWorkspace.id}/members`);
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });
  const teamMembers: any[] = teamMembersData || [];

  // 5. Fetch Contacts for "Remove Tag" (to only show tags that contacts currently have)
  const [selectedRemoveContactId, setSelectedRemoveContactId] = useState<string>('all');
  const { data: contactsData } = useQuery<any[]>({
    queryKey: ['workspace-contacts-tags', currentWorkspace?.id],
    queryFn: async () => {
      if (!currentWorkspace?.id) return [];
      const res = await api.get('/contacts', { params: { limit: 100 } });
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });
  const contacts: any[] = contactsData || [];

  // Extract all unique tags currently assigned to contacts
  const tagsOnContacts = useMemo(() => {
    const set = new Set<string>();
    contacts.forEach((c) => {
      if (Array.isArray(c.tags)) {
        c.tags.forEach((t: string) => {
          if (t && typeof t === 'string' && t.trim()) set.add(t.trim());
        });
      }
    });
    return Array.from(set);
  }, [contacts]);

  // If a specific contact is selected, get only that contact's tags
  const selectedContact = useMemo(() => {
    if (selectedRemoveContactId === 'all') return null;
    return contacts.find((c) => c._id === selectedRemoveContactId) || null;
  }, [contacts, selectedRemoveContactId]);

  const removeAvailableTagNames = useMemo(() => {
    if (selectedContact) {
      return (selectedContact.tags || []).filter(Boolean);
    }
    // "all": show only tags that contacts actually have in the CRM
    return tagsOnContacts;
  }, [selectedContact, tagsOnContacts]);

  // Filter against tags objects for colors, or fallback to TagItem shape
  const filteredRemoveTags = useMemo(() => {
    return removeAvailableTagNames
      .filter((name) => name.toLowerCase().includes(tagSearch.toLowerCase()))
      .map((name) => {
        const found = tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
        return {
          _id: found?._id || `tag_${name}`,
          name,
          color: found?.color || '#EF4444',
        };
      });
  }, [removeAvailableTagNames, tagSearch, tags]);

  useEffect(() => {
    setTitleValue(nodeData.title || 'Actions');
  }, [nodeData.title]);

  if (!isOpen) return null;

  const currentAction = actions[activeActionIndex] || actions[0] || null;

  const handleTitleSubmit = () => {
    setIsEditingTitle(false);
    onUpdate({
      ...nodeData,
      title: titleValue.trim() || 'Actions',
    });
  };

  const handleMoveAction = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= actions.length) return;

    const updated = [...actions];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);

    onUpdate({
      ...nodeData,
      actions: updated,
    });
    setActiveActionIndex(targetIndex);
  };

  const handleDeleteAction = (index: number) => {
    const updated = actions.filter((_, i) => i !== index);
    onUpdate({
      ...nodeData,
      actions: updated,
    });
    if (activeActionIndex >= updated.length) {
      setActiveActionIndex(Math.max(0, updated.length - 1));
    }
  };

  const handleUpdateCurrentActionConfig = (updates: Record<string, any>) => {
    if (!currentAction) return;
    const updatedActions = actions.map((act, i) => {
      if (i === activeActionIndex) {
        return {
          ...act,
          config: {
            ...act.config,
            ...updates,
          },
        };
      }
      return act;
    });

    onUpdate({
      ...nodeData,
      actions: updatedActions,
    });
  };

  // --- Tag Helpers ---
  const currentTags: string[] = Array.isArray(currentAction?.config?.tags)
    ? currentAction.config.tags
    : currentAction?.config?.tag
    ? [currentAction.config.tag]
    : currentAction?.config?.value
    ? [currentAction.config.value]
    : [];

  const handleToggleTag = (tagName: string) => {
    const trimmed = tagName.trim();
    let nextTags: string[];
    if (currentTags.includes(trimmed)) {
      nextTags = currentTags.filter((t) => t !== trimmed);
    } else {
      nextTags = [...currentTags, trimmed];
    }
    handleUpdateCurrentActionConfig({
      tags: nextTags,
      value: nextTags.join(', '),
    });
  };

  const handleRemoveTagChip = (tagName: string) => {
    const nextTags = currentTags.filter((t) => t !== tagName);
    handleUpdateCurrentActionConfig({
      tags: nextTags,
      value: nextTags.join(', '),
    });
  };

  // --- User Field Helpers ---
  const selectedUserField = userFields.find(
    (f) =>
      f._id === currentAction?.config?.fieldId ||
      f.name.toLowerCase() === (currentAction?.config?.fieldName || '').toLowerCase()
  );
  const effectiveUserFieldType = selectedUserField?.type || currentAction?.config?.fieldType || 'text';

  const handleSelectUserField = (field: CustomUserField) => {
    handleUpdateCurrentActionConfig({
      fieldId: field._id,
      fieldName: field.name,
      fieldType: field.type,
      value: currentAction?.config?.value !== undefined ? currentAction.config.value : (field.defaultValue ?? ''),
    });
    setUserFieldDropdownOpen(false);
    setUserFieldSearch('');
  };

  // --- Bot Field Helpers ---
  const selectedBotField = botFields.find((f) => f._id === currentAction?.config?.botFieldId);
  const effectiveBotFieldType = selectedBotField?.type || currentAction?.config?.botFieldType || 'text';

  const handleSelectBotField = (field: BotField) => {
    handleUpdateCurrentActionConfig({
      botFieldId: field._id,
      botFieldName: field.name,
      botFieldType: field.type,
      value: currentAction?.config?.value !== undefined ? currentAction.config.value : (field.defaultValue ?? ''),
    });
    setBotFieldDropdownOpen(false);
    setBotFieldSearch('');
  };

  const insertVariable = (tag: string) => {
    const currentVal = currentAction?.config?.value !== undefined ? String(currentAction.config.value) : '';
    handleUpdateCurrentActionConfig({
      value: currentVal + tag,
    });
    setVariablePickerOpen(false);
  };

  // Filtered queries
  const filteredTags = tags.filter((t) =>
    t.name.toLowerCase().includes(tagSearch.toLowerCase().trim())
  );
  const filteredUserFields = userFields.filter((f) =>
    f.name.toLowerCase().includes(userFieldSearch.toLowerCase().trim())
  );
  const filteredBotFields = botFields.filter((f) =>
    f.name.toLowerCase().includes(botFieldSearch.toLowerCase().trim())
  );

  const renderFieldTypeIcon = (type: string) => {
    switch (type) {
      case 'number':
        return <Hash className="w-3.5 h-3.5 text-blue-500" />;
      case 'date':
        return <Calendar className="w-3.5 h-3.5 text-emerald-500" />;
      case 'datetime':
        return <Clock className="w-3.5 h-3.5 text-purple-500" />;
      case 'boolean':
        return <ToggleLeft className="w-3.5 h-3.5 text-amber-500" />;
      default:
        return <TypeIcon className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  return (
    <div className="w-80 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col h-full shadow-lg z-20 select-none text-xs">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {isEditingTitle ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={titleValue}
                onChange={(e) => setTitleValue(e.target.value)}
                onBlur={handleTitleSubmit}
                onKeyDown={(e) => e.key === 'Enter' && handleTitleSubmit()}
                autoFocus
                className="px-1.5 py-0.5 border border-blue-500 rounded font-bold text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                onClick={handleTitleSubmit}
                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div
              onClick={() => setIsEditingTitle(true)}
              className="flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 py-0.5 px-1.5 rounded-lg transition-colors group"
            >
              <span className="font-bold text-slate-900 dark:text-white text-xs truncate">
                {titleValue}
              </span>
              <Edit2 className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          )}
        </div>

        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Section Heading */}
        <div>
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
            Perform following actions:
          </p>

          {/* List of Actions in this Node */}
          <div className="space-y-2">
            {actions.map((act, index) => {
              const isActive = index === activeActionIndex;
              let actTitle = 'Action';
              let actSummary = '';
              let ActIcon = Tag;

              if (act.type === 'set_bot_field') {
                actTitle = 'Set Bot Field';
                ActIcon = Package;
                const fieldName = act.config?.botFieldName || act.config?.name || 'Unknown field';
                const val =
                  act.config?.value !== undefined && act.config?.value !== ''
                    ? String(act.config.value)
                    : 'undefined';
                actSummary = `${fieldName} (${val})`;
              } else if (act.type === 'add_tag') {
                actTitle = 'Add Tag';
                ActIcon = Tag;
                const tagList = Array.isArray(act.config?.tags)
                  ? act.config.tags
                  : act.config?.tag
                  ? [act.config.tag]
                  : act.config?.value
                  ? [act.config.value]
                  : [];
                actSummary = tagList.length > 0 ? tagList.join(', ') : 'Select tag...';
              } else if (act.type === 'remove_tag') {
                actTitle = 'Remove Tag';
                ActIcon = Tag;
                const tagList = Array.isArray(act.config?.tags)
                  ? act.config.tags
                  : act.config?.tag
                  ? [act.config.tag]
                  : act.config?.value
                  ? [act.config.value]
                  : [];
                actSummary = tagList.length > 0 ? tagList.join(', ') : 'Select tag...';
              } else if (act.type === 'set_user_field') {
                actTitle = 'Set User Field';
                ActIcon = UserCheck;
                const fName = act.config?.fieldName || act.config?.name || 'Unknown field';
                const val =
                  act.config?.value !== undefined && act.config?.value !== ''
                    ? String(act.config.value)
                    : 'undefined';
                actSummary = `${fName} (${val})`;
              } else if (act.type === 'clear_user_field') {
                actTitle = 'Clear User Field';
                ActIcon = UserCheck;
                const fName = act.config?.fieldName || act.config?.name || 'Select field...';
                actSummary = fName;
              } else if (act.type === 'delete_contact') {
                actTitle = 'Delete Contact';
                ActIcon = Trash2;
                actSummary = act.config?.confirmed ? 'Confirmed permanent delete' : 'Unconfirmed';
              } else if (act.type === 'make_external_request') {
                actTitle = 'Make External Request';
                ActIcon = Send;
                const m = act.config?.method || 'POST';
                const u = act.config?.url;
                actSummary = u ? `${m} – ${u}` : 'Click to configure request';
              } else if (act.type === 'log_conversion_event') {
                actTitle = 'Log Conversion Event';
                ActIcon = Sparkles;
                actSummary = act.config?.eventName || 'Please select Conversion Event';
              } else if (act.type === 'pause_all_automations') {
                actTitle = 'Pause all automations';
                ActIcon = Clock;
                const durMap: Record<string, string> = {
                  '30_minutes': '30 minutes',
                  '1_hour': '1 hour',
                  '3_hours': '3 hours',
                  '6_hours': '6 hours',
                  '12_hours': '12 hours',
                  '1_day': '1 day',
                  forever: 'Forever',
                };
                const dur = act.config?.pauseDuration || act.config?.duration;
                actSummary = dur ? durMap[dur] || dur : 'Select amount of time';
              } else if (act.type === 'mark_conversation_open' || act.type === 'mark_open') {
                actTitle = 'Mark conversation as Open';
                ActIcon = MessageSquare;
                actSummary = 'Set status to Open';
              } else if (act.type === 'mark_conversation_closed' || act.type === 'mark_done') {
                actTitle = 'Mark conversation as Closed';
                ActIcon = CheckCircle2;
                actSummary = 'Set status to Closed';
              } else if (act.type === 'assign_conversation' || act.type === 'assign_agent') {
                actTitle = 'Assign conversation';
                ActIcon = UserCheck;
                actSummary = act.config?.assigneeName || 'Choose a team member or a group';
              } else if (act.type === 'notify_assignees') {
                actTitle = 'Notify Assignees';
                ActIcon = Bell;
                if (act.config?.wholeTeam) {
                  actSummary = 'Whole team via E-mail';
                } else if (Array.isArray(act.config?.recipients) && act.config.recipients.length > 0) {
                  const cnt = act.config.recipients.length;
                  actSummary = `${cnt} ${cnt === 1 ? 'person' : 'people'} via E-mail`;
                } else {
                  actSummary = 'Select recipients';
                }
              } else if (
                act.type === 'google_sheets_insert_row' ||
                act.type === 'gsheets_insert_row' ||
                act.type === 'insert_row'
              ) {
                actTitle = 'Google Sheets: Insert Row';
                ActIcon = FileSpreadsheet;
                const sName = act.config?.spreadsheetName || act.config?.sheetName;
                actSummary = sName ? `${sName}` : 'Send data to Google Sheets';
              } else if (
                act.type === 'google_sheets_get_row' ||
                act.type === 'gsheets_get_row' ||
                act.type === 'get_row'
              ) {
                actTitle = 'Google Sheets: Get Row by Value';
                ActIcon = FileSpreadsheet;
                const col = act.config?.searchColumn || act.config?.lookupColumn;
                actSummary = col ? `Lookup by ${col}` : 'Return Google Sheets data';
              } else if (
                act.type === 'google_sheets_update_row' ||
                act.type === 'gsheets_update_row' ||
                act.type === 'update_row'
              ) {
                actTitle = 'Google Sheets: Update Row';
                ActIcon = FileSpreadsheet;
                const sName = act.config?.spreadsheetName || act.config?.sheetName;
                actSummary = sName ? `${sName}` : 'Update Google Sheets row';
              }

              return (
                <div
                  key={act.id || index}
                  onClick={() => setActiveActionIndex(index)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer relative ${
                    isActive
                      ? 'border-blue-500 bg-blue-50/20 dark:bg-blue-950/20 shadow-xs ring-1 ring-blue-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <ActIcon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 dark:text-slate-200 text-xs truncate">
                          {actTitle}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {actSummary}
                        </p>
                      </div>
                    </div>

                    {/* Action Item Reorder & Delete controls */}
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => handleMoveAction(index, 'up')}
                        disabled={index === 0}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none rounded"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleMoveAction(index, 'down')}
                        disabled={index === actions.length - 1}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none rounded"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteAction(index)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* "+ Action" Button */}
            <button
              onClick={onOpenPerformActionsModal}
              className="w-full py-2.5 px-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>+ Action</span>
            </button>
          </div>
        </div>

        {/* -------------------- CONFIGURATION BOX FOR SELECTED ACTION -------------------- */}

        {/* 1. Add Tag Configuration */}
        {currentAction && currentAction.type === 'add_tag' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-blue-500" />
                <span>Add Tag</span>
              </span>
            </div>

            {/* Selected Tags Chips */}
            {currentTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {currentTags.map((tName) => (
                  <span
                    key={tName}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-blue-100/70 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-semibold text-[11px] border border-blue-200 dark:border-blue-800"
                  >
                    <span>{tName}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTagChip(tName)}
                      className="hover:text-rose-600 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Searchable Tag Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setTagDropdownOpen(!tagDropdownOpen)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-blue-400 transition-colors"
              >
                <span className="truncate">
                  {currentTags.length > 0 ? `${currentTags.length} tag(s) selected` : 'Select or search tag...'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {tagDropdownOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={tagSearch}
                      onChange={(e) => setTagSearch(e.target.value)}
                      placeholder="Search tags..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {filteredTags.length > 0 ? (
                      filteredTags.map((t) => {
                        const isSelected = currentTags.includes(t.name);
                        return (
                          <div
                            key={t._id}
                            onClick={() => handleToggleTag(t.name)}
                            className={`flex items-center justify-between px-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: t.color || '#3B82F6' }}
                              />
                              <span className="truncate text-xs">{t.name}</span>
                            </div>
                            {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-3 text-center text-slate-400 text-[11px]">
                        No matching tags found.
                      </div>
                    )}
                  </div>

                  {/* "+ Tag" Action Button inside dropdown */}
                  <button
                    type="button"
                    onClick={() => {
                      setTagDropdownOpen(false);
                      onOpenCreateTagModal();
                    }}
                    className="w-full py-2 px-3 bg-blue-50 hover:bg-blue-100/70 dark:bg-blue-950/40 dark:hover:bg-blue-950/80 text-blue-600 dark:text-blue-400 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors border border-blue-200/50 dark:border-blue-900/40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Tag</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. Remove Tag Configuration */}
        {currentAction && currentAction.type === 'remove_tag' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-rose-500" />
                <span>Remove Tag</span>
              </span>
            </div>

            {/* Selected Tags Chips to Remove */}
            {currentTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {currentTags.map((tName) => (
                  <span
                    key={tName}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-100/70 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-semibold text-[11px] border border-rose-200 dark:border-rose-800"
                  >
                    <span>{tName}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTagChip(tName)}
                      className="hover:text-rose-600 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Contact Selector to filter tags */}
            {contacts.length > 0 && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                  <span>Show tags from contact:</span>
                  {selectedContact && (
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                      {removeAvailableTagNames.length} tag(s) on this contact
                    </span>
                  )}
                </label>
                <select
                  value={selectedRemoveContactId}
                  onChange={(e) => {
                    setSelectedRemoveContactId(e.target.value);
                    setTagSearch('');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer shadow-2xs"
                >
                  <option value="all">Active Contacts (Tags in use: {tagsOnContacts.length})</option>
                  {contacts.map((c) => (
                    <option key={c._id} value={c._id}>
                      @{c.username || 'user'} ({(c.tags || []).length} tags)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Searchable Tag Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setTagDropdownOpen(!tagDropdownOpen)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-blue-400 transition-colors"
              >
                <span className="truncate">
                  {currentTags.length > 0 ? `${currentTags.length} tag(s) to remove` : 'Select tag to remove...'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {tagDropdownOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={tagSearch}
                      onChange={(e) => setTagSearch(e.target.value)}
                      placeholder="Search tags..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {filteredRemoveTags.length > 0 ? (
                      filteredRemoveTags.map((t) => {
                        const isSelected = currentTags.includes(t.name);
                        return (
                          <div
                            key={t._id}
                            onClick={() => handleToggleTag(t.name)}
                            className={`flex items-center justify-between px-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-bold'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: t.color || '#EF4444' }}
                              />
                              <span className="truncate text-xs">{t.name}</span>
                            </div>
                            {isSelected && <Check className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-3 text-center text-slate-400 text-[11px]">
                        {selectedContact
                          ? `@${selectedContact.username} does not have any tags.`
                          : 'No tags currently assigned to contacts.'}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. Set User Field Configuration (Matching ManyChat Screenshot 2) */}
        {currentAction && currentAction.type === 'set_user_field' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-blue-500" />
                <span>Set User Field</span>
              </span>
            </div>

            {/* User Field Selector Dropdown */}
            <div className="relative">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                User Field
              </label>

              <button
                type="button"
                onClick={() => setUserFieldDropdownOpen(!userFieldDropdownOpen)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-blue-400 transition-colors"
              >
                <span className="truncate flex items-center gap-2">
                  {selectedUserField ? (
                    <>
                      {renderFieldTypeIcon(selectedUserField.type)}
                      <span>{selectedUserField.name}</span>
                    </>
                  ) : (
                    currentAction.config?.fieldName || 'Select User Field...'
                  )}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {userFieldDropdownOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={userFieldSearch}
                      onChange={(e) => setUserFieldSearch(e.target.value)}
                      placeholder="Search user fields..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {filteredUserFields.length > 0 ? (
                      filteredUserFields.map((field) => (
                        <div
                          key={field._id}
                          onClick={() => handleSelectUserField(field)}
                          className={`flex items-center justify-between px-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
                            field._id === currentAction.config?.fieldId ||
                            field.name === currentAction.config?.fieldName
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {renderFieldTypeIcon(field.type)}
                            <span className="truncate text-xs">{field.name}</span>
                          </div>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700 shrink-0">
                            {field.type}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="p-3 text-center text-slate-400 text-[11px]">
                        No user fields found.
                      </div>
                    )}
                  </div>

                  {/* "+ User Field" Action Button inside dropdown */}
                  <button
                    type="button"
                    onClick={() => {
                      setUserFieldDropdownOpen(false);
                      onOpenCreateUserFieldModal();
                    }}
                    className="w-full py-2 px-3 bg-blue-50 hover:bg-blue-100/70 dark:bg-blue-950/40 dark:hover:bg-blue-950/80 text-blue-600 dark:text-blue-400 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors border border-blue-200/50 dark:border-blue-900/40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ User Field</span>
                  </button>
                </div>
              )}
            </div>

            {/* Dynamic Value Input */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                  Value
                </label>

                {/* Variable Inserter Button */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setVariablePickerOpen(!variablePickerOpen)}
                    title="Insert dynamic contact variable"
                    className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline"
                  >
                    <Braces className="w-3 h-3" />
                    <span>Variables</span>
                  </button>

                  {variablePickerOpen && (
                    <div
                      className="absolute right-0 top-full mt-1.5 z-40 w-48 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Contact Variables
                      </div>
                      {CONTACT_VARIABLES.map((v) => (
                        <button
                          key={v.tag}
                          type="button"
                          onClick={() => insertVariable(v.tag)}
                          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <span>{v.label}</span>
                          <span className="font-mono text-[10px] text-blue-500 opacity-80">{v.tag}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {effectiveUserFieldType === 'text' && (
                <input
                  type="text"
                  value={currentAction.config?.value !== undefined ? currentAction.config.value : ''}
                  onChange={(e) => handleUpdateCurrentActionConfig({ value: e.target.value })}
                  placeholder="Enter value or {{variable}}"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              )}

              {effectiveUserFieldType === 'number' && (
                <input
                  type="text"
                  value={currentAction.config?.value !== undefined ? currentAction.config.value : ''}
                  onChange={(e) => handleUpdateCurrentActionConfig({ value: e.target.value })}
                  placeholder="Enter number (e.g. 5) or {{variable}}"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              )}

              {effectiveUserFieldType === 'date' && (
                <input
                  type="date"
                  value={currentAction.config?.value !== undefined ? currentAction.config.value : ''}
                  onChange={(e) => handleUpdateCurrentActionConfig({ value: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              )}

              {effectiveUserFieldType === 'datetime' && (
                <input
                  type="datetime-local"
                  value={currentAction.config?.value !== undefined ? currentAction.config.value : ''}
                  onChange={(e) => handleUpdateCurrentActionConfig({ value: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              )}

              {effectiveUserFieldType === 'boolean' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateCurrentActionConfig({ value: true })}
                    className={`flex-1 py-1.5 px-3 rounded-xl border font-bold text-xs transition-all ${
                      currentAction.config?.value === true || currentAction.config?.value === 'true'
                        ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    True
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateCurrentActionConfig({ value: false })}
                    className={`flex-1 py-1.5 px-3 rounded-xl border font-bold text-xs transition-all ${
                      currentAction.config?.value === false || currentAction.config?.value === 'false'
                        ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    False
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. Clear User Field Configuration */}
        {currentAction && currentAction.type === 'clear_user_field' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-amber-500" />
                <span>Clear User Field</span>
              </span>
            </div>

            <div className="relative">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                User Field to Clear
              </label>

              <button
                type="button"
                onClick={() => setUserFieldDropdownOpen(!userFieldDropdownOpen)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-blue-400 transition-colors"
              >
                <span className="truncate flex items-center gap-2">
                  {selectedUserField ? (
                    <>
                      {renderFieldTypeIcon(selectedUserField.type)}
                      <span>{selectedUserField.name}</span>
                    </>
                  ) : (
                    currentAction.config?.fieldName || 'Select User Field to Clear...'
                  )}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {userFieldDropdownOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={userFieldSearch}
                      onChange={(e) => setUserFieldSearch(e.target.value)}
                      placeholder="Search fields..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {filteredUserFields.map((field) => (
                      <div
                        key={field._id}
                        onClick={() => handleSelectUserField(field)}
                        className={`flex items-center justify-between px-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
                          field._id === currentAction.config?.fieldId ||
                          field.name === currentAction.config?.fieldName
                            ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {renderFieldTypeIcon(field.type)}
                          <span className="truncate text-xs">{field.name}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              When automation reaches this step, it resets and clears the stored value for this field on the
              contact. The field definition remains intact.
            </p>
          </div>
        )}

        {/* 5. Delete Contact Configuration */}
        {currentAction && currentAction.type === 'delete_contact' && (
          <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-rose-200/80 dark:border-rose-800/60 pb-2">
              <span className="font-bold text-rose-700 dark:text-rose-400 text-xs flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span>Delete Contact</span>
              </span>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Permanently delete this contact from your CRM.
            </p>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-[11px] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                This action will permanently delete the contact and its associated CRM data. This cannot be
                undone.
              </span>
            </div>

            <label className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-rose-100/40 dark:hover:bg-rose-900/20 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={Boolean(currentAction.config?.confirmed)}
                onChange={(e) => handleUpdateCurrentActionConfig({ confirmed: e.target.checked })}
                className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300 dark:border-slate-600"
              />
              <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                Confirm contact deletion
              </span>
            </label>
          </div>
        )}

        {/* 6. Set Bot Field Configuration (Preserved) */}
        {currentAction && currentAction.type === 'set_bot_field' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-blue-500" />
                <span>Configure Set Bot Field</span>
              </span>
            </div>

            {/* Bot Field Selector Dropdown */}
            <div className="relative">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                Bot Field
              </label>

              <button
                type="button"
                onClick={() => setBotFieldDropdownOpen(!botFieldDropdownOpen)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-blue-400 transition-colors"
              >
                <span className="truncate">
                  {selectedBotField?.name || currentAction.config?.botFieldName || 'Select Bot Field...'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {botFieldDropdownOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={botFieldSearch}
                      onChange={(e) => setBotFieldSearch(e.target.value)}
                      placeholder="Search bot fields..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {filteredBotFields.length > 0 ? (
                      filteredBotFields.map((field) => (
                        <div
                          key={field._id}
                          onClick={() => handleSelectBotField(field)}
                          className={`flex items-center justify-between px-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
                            field._id === currentAction.config?.botFieldId
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <span className="truncate text-xs">{field.name}</span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700 shrink-0">
                            {field.type}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="p-3 text-center text-slate-400 text-[11px]">
                        No bot fields found.
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setBotFieldDropdownOpen(false);
                      onOpenCreateBotFieldModal();
                    }}
                    className="w-full py-2 px-3 bg-blue-50 hover:bg-blue-100/70 dark:bg-blue-950/40 dark:hover:bg-blue-950/80 text-blue-600 dark:text-blue-400 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors border border-blue-200/50 dark:border-blue-900/40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Bot Field</span>
                  </button>
                </div>
              )}
            </div>

            {/* Value Input */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                  Value
                </label>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setVariablePickerOpen(!variablePickerOpen)}
                    title="Insert dynamic contact variable"
                    className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline"
                  >
                    <Braces className="w-3 h-3" />
                    <span>Variables</span>
                  </button>

                  {variablePickerOpen && (
                    <div
                      className="absolute right-0 top-full mt-1.5 z-40 w-48 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Contact Variables
                      </div>
                      {CONTACT_VARIABLES.map((v) => (
                        <button
                          key={v.tag}
                          type="button"
                          onClick={() => insertVariable(v.tag)}
                          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <span>{v.label}</span>
                          <span className="font-mono text-[10px] text-blue-500 opacity-80">{v.tag}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {effectiveBotFieldType === 'text' && (
                <input
                  type="text"
                  value={currentAction.config?.value !== undefined ? currentAction.config.value : ''}
                  onChange={(e) => handleUpdateCurrentActionConfig({ value: e.target.value })}
                  placeholder="Enter value or {{variable}}"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              )}

              {effectiveBotFieldType === 'number' && (
                <input
                  type="text"
                  value={currentAction.config?.value !== undefined ? currentAction.config.value : ''}
                  onChange={(e) => handleUpdateCurrentActionConfig({ value: e.target.value })}
                  placeholder="Enter number (e.g. 5) or {{variable}}"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              )}

              {effectiveBotFieldType === 'date' && (
                <input
                  type="date"
                  value={currentAction.config?.value !== undefined ? currentAction.config.value : ''}
                  onChange={(e) => handleUpdateCurrentActionConfig({ value: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              )}

              {effectiveBotFieldType === 'datetime' && (
                <input
                  type="datetime-local"
                  value={currentAction.config?.value !== undefined ? currentAction.config.value : ''}
                  onChange={(e) => handleUpdateCurrentActionConfig({ value: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              )}

              {effectiveBotFieldType === 'boolean' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateCurrentActionConfig({ value: true })}
                    className={`flex-1 py-1.5 px-3 rounded-xl border font-bold text-xs transition-all ${
                      currentAction.config?.value === true || currentAction.config?.value === 'true'
                        ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    True
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateCurrentActionConfig({ value: false })}
                    className={`flex-1 py-1.5 px-3 rounded-xl border font-bold text-xs transition-all ${
                      currentAction.config?.value === false || currentAction.config?.value === 'false'
                        ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    False
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 7. Make External Request Configuration */}
        {currentAction && currentAction.type === 'make_external_request' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-purple-500" />
                <span>Make External Request</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                HTTP API
              </span>
            </div>

            {/* Request Summary / Launch Editor Card */}
            <div
              onClick={() => setIsDynamicRequestModalOpen(true)}
              className="p-3.5 rounded-xl border border-dashed border-purple-300 dark:border-purple-800 bg-purple-50/50 dark:bg-purple-950/20 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer transition-all space-y-2 group shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-200/60 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 font-mono">
                  {currentAction.config?.method || 'POST'}
                </span>
                <span className="text-xs font-bold text-purple-600 dark:text-purple-400 group-hover:underline flex items-center gap-1">
                  <span>Edit Request</span>
                  <ExternalLink className="w-3 h-3" />
                </span>
              </div>
              <p className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate">
                {currentAction.config?.url || 'Add a request for dynamic content'}
              </p>
              <div className="flex items-center gap-3 text-[10px] text-slate-500 dark:text-slate-400">
                <span>Headers: {(currentAction.config?.headers || []).length}</span>
                <span>Mappings: {(currentAction.config?.responseMappings || []).length}</span>
                <span>Mode: {currentAction.config?.bodyMode || 'fields'}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Click <strong>Edit Request</strong> to configure HTTP method, headers, query parameters, request body with dynamic contact variables, and response-to-bot-field mappings.
            </p>
          </div>
        )}

        {/* 8. Log Conversion Event Configuration (Matching ManyChat Screenshot) */}
        {currentAction && currentAction.type === 'log_conversion_event' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                <span>Log Conversion Event</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                Meta CAPI
              </span>
            </div>

            {/* Event Name Selector */}
            <div className="relative">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                Conversion Event
              </label>

              <button
                type="button"
                onClick={() => setConversionDropdownOpen(!conversionDropdownOpen)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-blue-400 transition-colors"
              >
                <span className="truncate">
                  {currentAction.config?.eventName || 'Please select Conversion Event'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {/* Conversion Event Search Popover (Matching ManyChat Screenshot 1) */}
              {conversionDropdownOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-1 pt-0.5 pb-1 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    Conversion Event
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={conversionSearch}
                      onChange={(e) => setConversionSearch(e.target.value)}
                      placeholder="Enter event name"
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {(() => {
                      const filtered = STANDARD_CONVERSION_EVENTS.filter((evt) =>
                        evt.toLowerCase().includes(conversionSearch.toLowerCase().trim())
                      );
                      if (filtered.length === 0) {
                        return (
                          <div className="p-3 text-center text-slate-400 text-xs">
                            No items Found
                          </div>
                        );
                      }
                      return filtered.map((evt) => (
                        <div
                          key={evt}
                          onClick={() => {
                            handleUpdateCurrentActionConfig({ eventName: evt });
                            setConversionDropdownOpen(false);
                            setConversionSearch('');
                          }}
                          className={`flex items-center justify-between px-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
                            currentAction.config?.eventName === evt
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <span className="truncate text-xs">{evt}</span>
                          {currentAction.config?.eventName === evt && (
                            <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          )}
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              )}
            </div>

            {/* Event Value & Currency Input */}
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                  Event Value (optional)
                </label>
                <input
                  type="text"
                  value={currentAction.config?.eventValue !== undefined ? currentAction.config.eventValue : ''}
                  onChange={(e) => handleUpdateCurrentActionConfig({ eventValue: e.target.value })}
                  placeholder="e.g. 49.99 or {{amount}}"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                  Currency
                </label>
                <input
                  type="text"
                  value={currentAction.config?.currency || 'USD'}
                  onChange={(e) => handleUpdateCurrentActionConfig({ currency: e.target.value.toUpperCase() })}
                  maxLength={3}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white uppercase focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Event ID (Deduplication) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                  Event ID (optional deduplication)
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setConversionVariablePickerOpen(!conversionVariablePickerOpen)}
                    title="Insert dynamic variable"
                    className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline"
                  >
                    <Braces className="w-3 h-3" />
                    <span>Variables</span>
                  </button>

                  {conversionVariablePickerOpen && (
                    <div
                      className="absolute right-0 top-full mt-1.5 z-40 w-48 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Contact Variables
                      </div>
                      {CONTACT_VARIABLES.map((v) => (
                        <button
                          key={v.tag}
                          type="button"
                          onClick={() => {
                            const cur = currentAction.config?.eventId || '';
                            handleUpdateCurrentActionConfig({ eventId: `${cur}${v.tag}` });
                            setConversionVariablePickerOpen(false);
                          }}
                          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <span>{v.label}</span>
                          <span className="font-mono text-[10px] text-blue-500 opacity-80">{v.tag}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={currentAction.config?.eventId || ''}
                onChange={(e) => handleUpdateCurrentActionConfig({ eventId: e.target.value })}
                placeholder="Unique event ID for deduplication"
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        {/* 9. Pause All Automations Configuration (Matching ManyChat Screenshot 2) */}
        {currentAction && currentAction.type === 'pause_all_automations' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                <span>Pause all automations</span>
              </span>
            </div>

            {/* Duration Dropdown matching ManyChat Screenshot 2 */}
            <div className="relative">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                Pause all automations
              </label>

              <button
                type="button"
                onClick={() => setPauseDropdownOpen(!pauseDropdownOpen)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-blue-400 transition-colors"
              >
                <span className="truncate">
                  {(() => {
                    const dur = currentAction.config?.pauseDuration || currentAction.config?.duration;
                    const match = PAUSE_DURATION_OPTIONS.find((opt) => opt.value === dur);
                    return match ? match.label : 'Select amount of time';
                  })()}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {pauseDropdownOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  {PAUSE_DURATION_OPTIONS.map((opt) => {
                    const isSelected =
                      (currentAction.config?.pauseDuration || currentAction.config?.duration) === opt.value;
                    return (
                      <div
                        key={opt.value}
                        onClick={() => {
                          handleUpdateCurrentActionConfig({ pauseDuration: opt.value });
                          setPauseDropdownOpen(false);
                        }}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-xs transition-colors ${
                          isSelected
                            ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Pause messages for certain contacts, for as long as you like. All active automations will be paused and automatically resumed when the selected time expires.
            </p>
          </div>
        )}

        {/* 10. Mark Conversation as Open */}
        {currentAction && (currentAction.type === 'mark_conversation_open' || currentAction.type === 'mark_open') && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                <span>Mark conversation as Open</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                Inbox
              </span>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              When the automation reaches this action, the contact&apos;s conversation is updated to <strong>Open</strong> status and appears in the Open filter of your CRM Inbox in real time.
            </p>

            <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/40 text-blue-800 dark:text-blue-300 text-[11px] flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Real-time Inbox socket events are automatically dispatched to active agents.</span>
            </div>
          </div>
        )}

        {/* 11. Mark Conversation as Closed */}
        {currentAction && (currentAction.type === 'mark_conversation_closed' || currentAction.type === 'mark_done') && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Mark conversation as Closed</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                Inbox
              </span>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              When the automation reaches this action, the contact&apos;s conversation is marked as <strong>Closed</strong> (Resolved). Message history is preserved, and the conversation is moved to the Closed/Resolved Inbox filter.
            </p>

            <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-[11px] flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>If the contact sends a new message later, existing CRM rules will automatically reopen it.</span>
            </div>
          </div>
        )}

        {/* 12. Assign Conversation (Matching ManyChat Screenshot 2) */}
        {currentAction && (currentAction.type === 'assign_conversation' || currentAction.type === 'assign_agent') && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-amber-500" />
                <span>Assign conversation</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                Inbox
              </span>
            </div>

            {/* Dropdown matching ManyChat Screenshot 2 */}
            <div className="relative">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px] mb-1">
                Assign conversation
              </label>

              <button
                type="button"
                onClick={() => setAssignDropdownOpen(!assignDropdownOpen)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-blue-400 transition-colors"
              >
                <span className="truncate">
                  {currentAction.config?.assigneeName || 'Choose a team member or a group'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {assignDropdownOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2 space-y-2 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={assignSearch}
                      onChange={(e) => setAssignSearch(e.target.value)}
                      placeholder="Search member..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1">
                    <div className="px-2 pt-1 pb-0.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Agents
                    </div>
                    {teamMembers
                      .filter((m) =>
                        (m.name || m.email || '').toLowerCase().includes(assignSearch.toLowerCase().trim())
                      )
                      .map((m) => {
                        const mId = m.userId || m.id;
                        const isSelected =
                          currentAction.config?.assignedTo === mId ||
                          currentAction.config?.assigneeName === m.name;
                        return (
                          <div
                            key={m.id || m.userId}
                            onClick={() => {
                              handleUpdateCurrentActionConfig({
                                assignedTo: mId,
                                assigneeName: m.name,
                              });
                              setAssignDropdownOpen(false);
                            }}
                            className={`flex items-center justify-between px-2.5 py-2 rounded-xl cursor-pointer text-xs transition-colors ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-[10px] shrink-0">
                                {(m.name || 'U').charAt(0).toUpperCase()}
                              </div>
                              <span className="truncate">{m.name}</span>
                            </div>
                            {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                          </div>
                        );
                      })}

                    {teamMembers.length === 0 && (
                      <div className="p-3 text-center text-slate-400 text-xs">
                        No team members found.
                      </div>
                    )}
                  </div>

                  {/* "+ Team members" Action Button at bottom matching screenshot */}
                  <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                    <a
                      href="/settings"
                      className="w-full py-1.5 px-2 text-center text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg flex items-center justify-center gap-1 transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Team members</span>
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 13. Notify Assignees (Matching ManyChat Screenshot 3) */}
        {currentAction && currentAction.type === 'notify_assignees' && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-amber-500" />
                <span>Notify Assignees</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                Inbox
              </span>
            </div>

            {/* Popover / Config Card matching ManyChat Screenshot 3 */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-3 shadow-xs">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Edit &apos;Notify Assignees&apos; Action
              </div>

              {/* Notification Text */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Notification Text
                  </label>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setNotifyVariablePickerOpen(!notifyVariablePickerOpen)}
                      className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700"
                    >
                      <Braces className="w-3 h-3" />
                      <span>Variables</span>
                    </button>

                    {notifyVariablePickerOpen && (
                      <div
                        className="absolute right-0 top-full mt-1.5 z-40 w-48 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Contact Variables
                        </div>
                        {CONTACT_VARIABLES.map((v) => (
                          <button
                            key={v.tag}
                            type="button"
                            onClick={() => {
                              const cur = currentAction.config?.notificationText || '';
                              handleUpdateCurrentActionConfig({
                                notificationText: `${cur} ${v.tag}`,
                              });
                              setNotifyVariablePickerOpen(false);
                            }}
                            className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <span>{v.label}</span>
                            <span className="font-mono text-[10px] text-blue-500 opacity-80">{v.tag}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={
                    currentAction.config?.notificationText !== undefined
                      ? currentAction.config.notificationText
                      : 'Full Name just did something you wanted to know about.'
                  }
                  onChange={(e) => handleUpdateCurrentActionConfig({ notificationText: e.target.value })}
                  placeholder="Enter notification message..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <div className="flex justify-end text-[10px] text-slate-400 mt-0.5">
                  {(currentAction.config?.notificationText || 'Full Name just did something you wanted to know about.').length} / 600
                </div>
              </div>

              {/* View in Inbox Button Toggle */}
              <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    &apos;View in Inbox&apos; Button
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateCurrentActionConfig({
                      viewInInbox: currentAction.config?.viewInInbox === false ? true : false,
                    })
                  }
                  className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors ${
                    currentAction.config?.viewInInbox !== false ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      currentAction.config?.viewInInbox !== false ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Send To Section */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-blue-500" />
                    <span>Send to</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-normal">
                    {currentAction.config?.wholeTeam
                      ? 'Whole team'
                      : `${(currentAction.config?.recipients || []).length} selected`}
                  </span>
                </div>

                {/* Whole Team Checkbox */}
                <label className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(currentAction.config?.wholeTeam)}
                    onChange={(e) =>
                      handleUpdateCurrentActionConfig({
                        wholeTeam: e.target.checked,
                      })
                    }
                    className="w-3.5 h-3.5 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                  />
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Whole team
                  </span>
                </label>

                {/* Individual Members List */}
                <div className="space-y-1 pl-2 max-h-36 overflow-y-auto">
                  {teamMembers.map((m) => {
                    const mId = m.userId || m.id;
                    const isChecked =
                      Boolean(currentAction.config?.wholeTeam) ||
                      (currentAction.config?.recipients || []).includes(mId);
                    const isYou = user?._id === mId || user?.email === m.email;

                    return (
                      <label
                        key={mId}
                        className={`flex items-center justify-between p-1.5 rounded-lg text-xs cursor-pointer ${
                          currentAction.config?.wholeTeam
                            ? 'opacity-60 pointer-events-none'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            disabled={Boolean(currentAction.config?.wholeTeam)}
                            checked={isChecked}
                            onChange={(e) => {
                              const curRecipients: string[] = currentAction.config?.recipients || [];
                              const updated = e.target.checked
                                ? [...curRecipients, mId]
                                : curRecipients.filter((id) => id !== mId);
                              handleUpdateCurrentActionConfig({ recipients: updated });
                            }}
                            className="w-3.5 h-3.5 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                          />
                          <span className="truncate text-slate-700 dark:text-slate-300">
                            {m.name || m.email} {isYou && <span className="text-slate-400">(you)</span>}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 14. Google Sheets Actions Card */}
        {currentAction &&
          (currentAction.type === 'google_sheets_insert_row' ||
            currentAction.type === 'google_sheets_get_row' ||
            currentAction.type === 'google_sheets_update_row' ||
            currentAction.type === 'gsheets_insert_row' ||
            currentAction.type === 'gsheets_update_row') && (
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3.5 animate-in fade-in duration-100">
              <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
                <span className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    {currentAction.type.includes('insert')
                      ? 'Insert Row'
                      : currentAction.type.includes('get')
                      ? 'Get Row by Value'
                      : 'Update Row'}
                  </span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                  Google Sheets
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Configuration
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsGoogleSheetsModalOpen(true)}
                    className="flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit Action</span>
                  </button>
                </div>

                <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                  <div>
                    <span className="text-slate-400">Spreadsheet: </span>
                    <span className="font-medium">
                      {currentAction.config?.spreadsheetName ||
                        currentAction.config?.spreadsheetId ||
                        'Not selected'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Worksheet: </span>
                    <span className="font-medium">
                      {currentAction.config?.sheetName ||
                        currentAction.config?.worksheet ||
                        'Not selected'}
                    </span>
                  </div>
                  {currentAction.config?.searchColumn && (
                    <div>
                      <span className="text-slate-400">Lookup Column: </span>
                      <span className="font-medium">{currentAction.config.searchColumn}</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsGoogleSheetsModalOpen(true)}
                  className="w-full mt-2 py-2 px-3 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold border border-emerald-200/60 dark:border-emerald-800/60 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Configure Google Sheets Action</span>
                </button>
              </div>
            </div>
          )}

        {/* "Choose Next Step" Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onChooseNextStep}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300 font-bold text-xs shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2 transition-all"
          >
            <span>Choose Next Step</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Edit Dynamic Request Modal for Make External Request */}
      {isDynamicRequestModalOpen && currentAction && currentAction.type === 'make_external_request' && (
        <EditDynamicRequestModal
          isOpen={isDynamicRequestModalOpen}
          block={{
            id: currentAction.id,
            type: 'dynamic',
            config: currentAction.config,
            dynamicRequest: currentAction.config,
          } as any}
          nodeId={nodeId}
          onSave={(updatedBlock) => {
            const updatedConfig = updatedBlock.dynamicRequest || updatedBlock.config || {};
            handleUpdateCurrentActionConfig(updatedConfig);
            setIsDynamicRequestModalOpen(false);
          }}
          onClose={() => setIsDynamicRequestModalOpen(false)}
        />
      )}

      {/* Edit Google Sheets Action Modal */}
      {isGoogleSheetsModalOpen && currentAction && (
        <EditGoogleSheetsActionModal
          isOpen={isGoogleSheetsModalOpen}
          actionId={currentAction.id}
          actionType={currentAction.type}
          initialConfig={currentAction.config || {}}
          onSave={(updatedConfig) => {
            handleUpdateCurrentActionConfig(updatedConfig);
            setIsGoogleSheetsModalOpen(false);
          }}
          onClose={() => setIsGoogleSheetsModalOpen(false)}
        />
      )}
    </div>
  );
};
