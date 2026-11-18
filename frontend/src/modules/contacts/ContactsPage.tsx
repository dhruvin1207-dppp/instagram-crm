import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Search,
  Download,
  Filter,
  MessageSquare,
  Tag,
  ExternalLink,
  ChevronRight,
  Shield,
  StickyNote,
  UserCheck,
  UserPlus,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Check,
  Edit3,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { api } from '../../lib/api';
import { formatDateTime, formatTimeAgo } from '../../lib/utils';
import { Contact, WorkspaceMember } from '../../types';

export const ContactsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { currentWorkspace, user } = useAuthStore();
  const isAdminOrOwner = currentWorkspace?.role === 'owner' || currentWorkspace?.role === 'admin';
  const { selectedAccountId } = useAccountStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [leadFilter, setLeadFilter] = useState<'all' | 'my_leads' | 'unassigned' | 'follow_up'>('all');
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Quick Follow-Up Modal from table
  const [quickFollowUpContact, setQuickFollowUpContact] = useState<Contact | null>(null);
  const [followUpDateInput, setFollowUpDateInput] = useState('');
  const [followUpNoteInput, setFollowUpNoteInput] = useState('');
  const [isSavingFollowUp, setIsSavingFollowUp] = useState(false);

  // Fetch workspace members for assignment dropdowns
  const { data: membersData } = useQuery({
    queryKey: ['workspace-members', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get(`/workspaces/${currentWorkspace?.id}/members`);
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const members: WorkspaceMember[] = membersData || [];

  // Fetch contacts list
  const { data: contactsData, isLoading } = useQuery({
    queryKey: [
      'contacts',
      currentWorkspace?.id,
      selectedAccountId,
      searchTerm,
      selectedTag,
      leadFilter,
      selectedAssigneeId,
      user?.id,
    ],
    queryFn: async () => {
      const params: any = {
        search: searchTerm || undefined,
        tag: selectedTag !== 'all' ? selectedTag : undefined,
        limit: 100,
      };

      if (leadFilter === 'my_leads') {
        params.assignedTo = user?.id;
      } else if (leadFilter === 'unassigned') {
        params.assignedTo = 'unassigned';
      } else if (leadFilter === 'follow_up') {
        params.followUpStatus = 'pending';
      } else if (selectedAssigneeId !== 'all') {
        params.assignedTo = selectedAssigneeId;
      }

      if (selectedAccountId !== 'all') {
        params.instagramAccountId = selectedAccountId;
      }
      const res = await api.get('/contacts', { params });
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const contacts: Contact[] = contactsData || [];

  // Extract unique tags for filtering
  const allTags = Array.from(new Set(contacts.flatMap((c) => c.tags || [])));

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const params = selectedAccountId !== 'all' ? `?instagramAccountId=${selectedAccountId}` : '';
      const response = await api.get(`/contacts/export/csv${params}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `instaflow-contacts-${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Failed to export CSV:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleAssignContact = async (contactId: string, memberUserId: string | null) => {
    if (!isAdminOrOwner) return;
    try {
      await api.patch(`/contacts/${contactId}`, {
        assignedTo: memberUserId || null,
      });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      if (selectedContact && selectedContact._id === contactId) {
        const foundMember = members.find((m) => m.userId === memberUserId);
        setSelectedContact({
          ...selectedContact,
          assignedTo: foundMember
            ? { _id: foundMember.userId, name: foundMember.name, email: foundMember.email, avatarUrl: foundMember.avatarUrl }
            : undefined,
        });
      }
    } catch (err) {
      console.error('Failed to assign contact:', err);
    }
  };

  const openFollowUpModal = (contact: Contact) => {
    if (!isAdminOrOwner) return;
    setQuickFollowUpContact(contact);
    if (contact.followUpDate) {
      setFollowUpDateInput(
        new Date(new Date(contact.followUpDate).getTime() - new Date().getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)
      );
    } else {
      setFollowUpDateInput('');
    }
    setFollowUpNoteInput(contact.followUpNotes || '');
  };

  const handleSaveContactFollowUp = async (contactId: string, dateStr: string, noteStr: string) => {
    if (!isAdminOrOwner) return;
    try {
      setIsSavingFollowUp(true);
      await api.patch(`/contacts/${contactId}`, {
        followUpDate: dateStr ? new Date(dateStr).toISOString() : null,
        followUpNotes: noteStr.trim(),
        followUpStatus: dateStr ? 'pending' : null,
        followUpCompletedAt: null,
      });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      setQuickFollowUpContact(null);
      if (selectedContact && selectedContact._id === contactId) {
        setSelectedContact({
          ...selectedContact,
          followUpDate: dateStr ? new Date(dateStr).toISOString() : undefined,
          followUpNotes: noteStr.trim(),
          followUpStatus: dateStr ? 'pending' : undefined,
        });
      }
    } catch (err) {
      console.error('Failed to save follow-up:', err);
    } finally {
      setIsSavingFollowUp(false);
    }
  };

  const handleMarkContactFollowUpDone = async (contactId: string) => {
    try {
      await api.patch(`/contacts/${contactId}`, {
        followUpStatus: 'completed',
        followUpCompletedAt: new Date().toISOString(),
      });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      if (selectedContact && selectedContact._id === contactId) {
        setSelectedContact({
          ...selectedContact,
          followUpStatus: 'completed',
          followUpCompletedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      console.error('Failed to mark follow-up complete:', err);
    }
  };

  const setPresetFollowUp = (offsetHours: number) => {
    const d = new Date(Date.now() + offsetHours * 3600 * 1000);
    const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setFollowUpDateInput(localIso);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-charcoal-200/60 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-charcoal-900 dark:text-white tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-pink" />
            Lead & Contact Management
          </h1>
          <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-0.5">
            Assign leads to teammates, schedule follow-ups, and track customer interaction status.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            isLoading={isExporting}
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filter Tabs & Lead View Selection */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Lead View Pills */}
        <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            onClick={() => setLeadFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              leadFilter === 'all'
                ? 'bg-white dark:bg-slate-900 text-charcoal-900 dark:text-white shadow-xs'
                : 'text-charcoal-500 hover:text-charcoal-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            All Leads ({contacts.length})
          </button>
          <button
            onClick={() => setLeadFilter('my_leads')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              leadFilter === 'my_leads'
                ? 'bg-brand-pink text-white shadow-xs'
                : 'text-charcoal-500 hover:text-charcoal-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" /> My Assigned Leads
          </button>
          <button
            onClick={() => setLeadFilter('follow_up')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
              leadFilter === 'follow_up'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-charcoal-500 hover:text-charcoal-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> Pending Follow-Ups
          </button>
          <button
            onClick={() => setLeadFilter('unassigned')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              leadFilter === 'unassigned'
                ? 'bg-white dark:bg-slate-900 text-charcoal-900 dark:text-white shadow-xs'
                : 'text-charcoal-500 hover:text-charcoal-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Unassigned
          </button>
        </div>

        {/* Teammate Filter Dropdown - Only for Admins */}
        {isAdminOrOwner && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-charcoal-500 dark:text-slate-400 font-medium">Filter by Teammate:</span>
            <select
              value={selectedAssigneeId}
              onChange={(e) => setSelectedAssigneeId(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-charcoal-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-brand-pink"
            >
              <option value="all">👥 All Teammates</option>
              {members.map((m) => (
                <option key={m.id || m.userId} value={m.userId}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-charcoal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search contacts by Instagram handle or full name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-charcoal-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink"
            />
          </div>

          {/* Tags Dropdown Filter */}
          <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setSelectedTag('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedTag === 'all'
                  ? 'bg-charcoal-900 text-white dark:bg-white dark:text-charcoal-900'
                  : 'bg-gray-100 text-charcoal-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              All Tags
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedTag === tag
                    ? 'bg-brand-pink text-white'
                    : 'bg-gray-100 text-charcoal-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Contacts Table */}
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-slate-800/60 border-b border-charcoal-200/80 dark:border-slate-700 text-charcoal-500 uppercase tracking-wider text-[11px] font-semibold">
              <tr>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Assigned Teammate</th>
                <th className="py-3 px-4">Follow-Up Status</th>
                <th className="py-3 px-4">Tags</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal-100 dark:divide-slate-800">
              {isLoading ? (
                [1, 2, 3, 4].map((i) => (
                  <tr key={i}>
                    <td colSpan={7} className="py-4 px-4">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <EmptyState
                      icon={<Users className="w-6 h-6" />}
                      title="No contacts found"
                      description="Contacts will automatically appear when leads send direct messages or comments."
                    />
                  </td>
                </tr>
              ) : (
                contacts.map((contact) => {
                  const isAssigned = Boolean(contact.assignedTo);
                  const hasFollowUp = Boolean(contact.followUpDate);
                  const isOverdue =
                    hasFollowUp &&
                    contact.followUpStatus !== 'completed' &&
                    new Date(contact.followUpDate!) < new Date();

                  return (
                    <tr
                      key={contact._id}
                      className="hover:bg-gray-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                      onClick={() => setSelectedContact(contact)}
                    >
                      {/* 1. Contact Avatar & Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={contact.profilePictureUrl}
                            name={contact.username}
                            username={contact.username}
                            size="md"
                            withGradientRing
                          />
                          <div>
                            <span className="font-bold text-charcoal-900 dark:text-white block group-hover:text-brand-pink transition-colors">
                              @{contact.username}
                            </span>
                            {contact.fullName && (
                              <span className="text-[11px] text-charcoal-400">
                                {contact.fullName}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 2. Assigned Teammate */}
                      <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          {isAdminOrOwner ? (
                            <select
                              value={contact.assignedTo?._id || ''}
                              onChange={(e) => handleAssignContact(contact._id, e.target.value || null)}
                              className="bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-charcoal-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-brand-pink max-w-[140px] truncate"
                            >
                              <option value="">⚪ Unassigned</option>
                              {members.map((m) => (
                                <option key={m.id || m.userId} value={m.userId}>
                                  👤 {m.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              {contact.assignedTo ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-charcoal-800 dark:text-slate-200 text-xs font-medium">
                                  👤 {contact.assignedTo.name}
                                </span>
                              ) : (
                                <span className="text-xs text-charcoal-400">⚪ Unassigned</span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 3. Follow-Up Status */}
                      <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                        {hasFollowUp ? (
                          <div className="flex items-center gap-1.5">
                            {contact.followUpStatus === 'completed' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Done
                              </span>
                            ) : isOverdue ? (
                              isAdminOrOwner ? (
                                <button
                                  type="button"
                                  onClick={() => openFollowUpModal(contact)}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 px-2 py-0.5 rounded-md hover:scale-105 transition-all"
                                  title={contact.followUpNotes || 'Overdue Follow-up'}
                                >
                                  <AlertTriangle className="w-3 h-3 text-rose-600" /> Overdue
                                </button>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 px-2 py-0.5 rounded-md"
                                  title={contact.followUpNotes || 'Overdue Follow-up'}
                                >
                                  <AlertTriangle className="w-3 h-3 text-rose-600" /> Overdue
                                </span>
                              )
                            ) : (
                              isAdminOrOwner ? (
                                <button
                                  type="button"
                                  onClick={() => openFollowUpModal(contact)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 px-2 py-0.5 rounded-md hover:scale-105 transition-all"
                                  title={contact.followUpNotes || 'Follow-Up Scheduled'}
                                >
                                  <Clock className="w-3 h-3 text-amber-600" />{' '}
                                  {formatDateTime(contact.followUpDate!).split(',')[0]}
                                </button>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 px-2 py-0.5 rounded-md"
                                  title={contact.followUpNotes || 'Follow-Up Scheduled'}
                                >
                                  <Clock className="w-3 h-3 text-amber-600" />{' '}
                                  {formatDateTime(contact.followUpDate!).split(',')[0]}
                                </span>
                              )
                            )}
                            {contact.followUpStatus !== 'completed' && (
                              <button
                                type="button"
                                onClick={() => handleMarkContactFollowUpDone(contact._id)}
                                className="p-1 rounded text-charcoal-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                                title="Mark Follow-up Completed"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : isAdminOrOwner ? (
                          <button
                            type="button"
                            onClick={() => openFollowUpModal(contact)}
                            className="text-xs text-charcoal-400 hover:text-brand-pink hover:underline flex items-center gap-1"
                          >
                            <Calendar className="w-3 h-3" /> + Schedule
                          </button>
                        ) : (
                          <span className="text-xs text-charcoal-400">—</span>
                        )}
                      </td>

                      {/* 4. Tags */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {contact.tags && contact.tags.length > 0 ? (
                            contact.tags.map((t) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded-md bg-pink-50 dark:bg-pink-950/40 text-brand-pink text-[10px] font-semibold border border-pink-100 dark:border-pink-900/50"
                              >
                                {t}
                              </span>
                            ))
                          ) : (
                            <span className="text-charcoal-400 text-[11px]">—</span>
                          )}
                        </div>
                      </td>

                      {/* 5. Account */}
                      <td className="py-3.5 px-4 font-medium text-charcoal-700 dark:text-slate-300">
                        @{contact.instagramAccountId?.username || 'instagram_account'}
                      </td>

                      {/* 6. Last Activity */}
                      <td className="py-3.5 px-4 text-charcoal-500 dark:text-slate-400">
                        {formatTimeAgo(contact.lastInteractionAt)}
                      </td>

                      {/* 7. Action */}
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/inbox?search=${contact.username}`)}
                          rightIcon={<MessageSquare className="w-3.5 h-3.5" />}
                          className="text-xs"
                        >
                          Message
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Quick Follow-Up Modal */}
      {quickFollowUpContact && (
        <Modal
          isOpen={Boolean(quickFollowUpContact)}
          onClose={() => setQuickFollowUpContact(null)}
          title={`Take Follow-Up: @${quickFollowUpContact.username}`}
          description="Schedule next action or follow-up call with this customer."
        >
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 dark:bg-slate-800 rounded-xl space-y-2">
              <span className="text-xs font-bold text-charcoal-700 dark:text-slate-300 block">
                Quick Presets:
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setPresetFollowUp(1)}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 text-xs font-medium text-charcoal-700 dark:text-slate-200 hover:border-brand-pink"
                >
                  +1 Hour
                </button>
                <button
                  type="button"
                  onClick={() => setPresetFollowUp(24)}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 text-xs font-medium text-charcoal-700 dark:text-slate-200 hover:border-brand-pink"
                >
                  Tomorrow
                </button>
                <button
                  type="button"
                  onClick={() => setPresetFollowUp(48)}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 text-xs font-medium text-charcoal-700 dark:text-slate-200 hover:border-brand-pink"
                >
                  In 2 Days
                </button>
                <button
                  type="button"
                  onClick={() => setPresetFollowUp(168)}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 text-xs font-medium text-charcoal-700 dark:text-slate-200 hover:border-brand-pink"
                >
                  Next Week
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-charcoal-700 dark:text-slate-300 uppercase block mb-1">
                Follow-Up Date & Time
              </label>
              <input
                type="datetime-local"
                value={followUpDateInput}
                onChange={(e) => setFollowUpDateInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-charcoal-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-pink"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-charcoal-700 dark:text-slate-300 uppercase block mb-1">
                Follow-Up Note / Task
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Call customer, discuss bulk discount, check delivery address..."
                value={followUpNoteInput}
                onChange={(e) => setFollowUpNoteInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-charcoal-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-pink"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-charcoal-100 dark:border-slate-800">
              <Button variant="outline" size="sm" onClick={() => setQuickFollowUpContact(null)}>
                Cancel
              </Button>
              <Button
                variant="brand"
                size="sm"
                disabled={!followUpDateInput || isSavingFollowUp}
                isLoading={isSavingFollowUp}
                onClick={() =>
                  handleSaveContactFollowUp(quickFollowUpContact._id, followUpDateInput, followUpNoteInput)
                }
              >
                Save Follow-Up
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Contact Details Modal */}
      {selectedContact && (
        <Modal
          isOpen={Boolean(selectedContact)}
          onClose={() => setSelectedContact(null)}
          title={`Contact Details — @${selectedContact.username}`}
          maxWidth="lg"
        >
          <div className="space-y-4">
            {/* Header Card */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-charcoal-200/60 dark:border-slate-700">
              <Avatar
                src={selectedContact.profilePictureUrl}
                name={selectedContact.username}
                size="lg"
                withGradientRing
              />
              <div className="flex-1 min-w-0">
                <h4 className="text-base font-bold text-charcoal-900 dark:text-white truncate">
                  @{selectedContact.username}
                </h4>
                {selectedContact.fullName && (
                  <p className="text-xs text-charcoal-500 truncate">{selectedContact.fullName}</p>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant="brand" size="sm">
                    {selectedContact.conversationCount} interactions
                  </Badge>
                  <span className="text-[11px] text-charcoal-400">
                    Last active {formatDateTime(selectedContact.lastInteractionAt)}
                  </span>
                </div>
              </div>
            </div>

            {/* 1. Assigned Teammate Section */}
            <div className="p-3.5 bg-gray-50 dark:bg-slate-800/60 rounded-xl border border-charcoal-200/60 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-charcoal-800 dark:text-slate-200 uppercase flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-brand-pink" /> Assigned Teammate
                </span>
                {!isAdminOrOwner && (
                  <span className="text-[10px] text-charcoal-400 flex items-center gap-1">
                    <Shield className="w-3 h-3" /> Managed by Admin
                  </span>
                )}
              </div>
              {isAdminOrOwner ? (
                <div className="flex items-center gap-2">
                  <select
                    value={selectedContact.assignedTo?._id || ''}
                    onChange={(e) => handleAssignContact(selectedContact._id, e.target.value || null)}
                    className="w-full bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-charcoal-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-brand-pink"
                  >
                    <option value="">⚪ Unassigned</option>
                    {members.map((m) => (
                      <option key={m.id || m.userId} value={m.userId}>
                        👤 {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-charcoal-100 dark:border-slate-800 text-xs text-charcoal-800 dark:text-slate-200 font-medium">
                  {selectedContact.assignedTo ? (
                    <span className="flex items-center gap-1.5">👤 {selectedContact.assignedTo.name}</span>
                  ) : (
                    <span className="text-charcoal-400">⚪ Unassigned</span>
                  )}
                </div>
              )}
            </div>

            {/* 2. Follow-Up Section */}
            <div className="p-3.5 bg-gray-50 dark:bg-slate-800/60 rounded-xl border border-charcoal-200/60 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-charcoal-800 dark:text-slate-200 uppercase flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-brand-pink" /> Follow-Up Status
                </span>
                {isAdminOrOwner && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => openFollowUpModal(selectedContact)}
                    leftIcon={<Edit3 className="w-3 h-3" />}
                  >
                    {selectedContact.followUpDate ? 'Change' : 'Schedule'}
                  </Button>
                )}
              </div>

              {selectedContact.followUpDate ? (
                <div className="text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-charcoal-500">Scheduled Date:</span>
                    <span className="font-semibold text-charcoal-900 dark:text-white">
                      {formatDateTime(selectedContact.followUpDate)}
                    </span>
                  </div>
                  {selectedContact.followUpNotes && (
                    <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-charcoal-100 dark:border-slate-800 text-[11px] text-charcoal-700 dark:text-slate-300">
                      <span className="font-bold text-[10px] text-charcoal-400 block">Note:</span>
                      {selectedContact.followUpNotes}
                    </div>
                  )}
                  {selectedContact.followUpStatus !== 'completed' && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full text-xs mt-2"
                      onClick={() => handleMarkContactFollowUpDone(selectedContact._id)}
                      leftIcon={<Check className="w-3.5 h-3.5" />}
                    >
                      Mark Follow-Up Completed
                    </Button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-charcoal-400 py-1">No follow-up scheduled for this contact.</p>
              )}
            </div>

            {/* Scoped IDs */}
            <div className="p-3 bg-gray-50 dark:bg-slate-800/40 rounded-xl text-xs space-y-1.5 border border-charcoal-100 dark:border-slate-800">
              <div className="flex justify-between">
                <span className="text-charcoal-400">Instagram Scoped ID (IGSID):</span>
                <span className="font-mono text-charcoal-800 dark:text-slate-200">
                  {selectedContact.instagramScopedId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-charcoal-400">Connected Profile:</span>
                <span className="font-semibold text-charcoal-800 dark:text-slate-200">
                  @{selectedContact.instagramAccountId?.username}
                </span>
              </div>
            </div>

            {/* Internal Notes */}
            <div>
              <h5 className="text-xs font-bold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <StickyNote className="w-3.5 h-3.5" /> Internal Notes
              </h5>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {selectedContact.notes?.length === 0 ? (
                  <p className="text-xs text-charcoal-400 py-2">No notes added.</p>
                ) : (
                  selectedContact.notes?.map((n: any, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800 border border-charcoal-100 dark:border-slate-700 text-xs"
                    >
                      <p className="text-charcoal-800 dark:text-slate-200">{n.content}</p>
                      <span className="text-[10px] text-charcoal-400 block mt-1">
                        {formatDateTime(n.createdAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-charcoal-100 dark:border-slate-800">
              <Button variant="outline" size="sm" onClick={() => setSelectedContact(null)}>
                Close
              </Button>
              <Button
                variant="brand"
                size="sm"
                onClick={() => {
                  const u = selectedContact.username;
                  setSelectedContact(null);
                  navigate(`/inbox?search=${u}`);
                }}
                rightIcon={<MessageSquare className="w-3.5 h-3.5" />}
              >
                Open Conversation in Inbox
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
