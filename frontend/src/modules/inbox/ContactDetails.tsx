import React, { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  User,
  Tag,
  StickyNote,
  Plus,
  CheckCircle2,
  Archive,
  ExternalLink,
  Calendar,
  MessageSquare,
  Shield,
  X,
  Camera,
  Upload,
  RefreshCw,
  Check,
  ImageIcon,
  Sparkles,
  Trash2,
  Eraser,
  AlertCircle,
  UserCheck,
  UserPlus,
  Clock,
  Edit3,
  AlertTriangle,
} from 'lucide-react';
import { Conversation, Contact, WorkspaceMember } from '../../types';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/utils';

export interface ContactDetailsProps {
  conversation: Conversation;
  onUpdate: (updated: Conversation) => void;
  onClose?: () => void;
  onDeleteConversation?: (conversationId: string) => void;
  onClearMessages?: (conversationId: string) => void;
}

export const ContactDetails: React.FC<ContactDetailsProps> = ({
  conversation,
  onUpdate,
  onClose,
  onDeleteConversation,
  onClearMessages,
}) => {
  const contact = conversation.contactId;

  const [newTag, setNewTag] = useState('');
  const [tags, setTags] = useState<string[]>(contact?.tags || []);
  const [noteContent, setNoteContent] = useState('');
  const [notes, setNotes] = useState(contact?.notes || []);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const { currentWorkspace } = useAuthStore();
  const isAdminOrOwner = currentWorkspace?.role === 'owner' || currentWorkspace?.role === 'admin';

  // Fetch workspace team members
  const { data: membersData } = useQuery({
    queryKey: ['workspace-members', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get(`/workspaces/${currentWorkspace?.id}/members`);
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const members: WorkspaceMember[] = membersData || [];
  const [isAssigning, setIsAssigning] = useState(false);

  // Follow-Up States
  const [followUpDateInput, setFollowUpDateInput] = useState(
    conversation.followUpDate
      ? new Date(new Date(conversation.followUpDate).getTime() - new Date().getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)
      : ''
  );
  const [followUpNoteInput, setFollowUpNoteInput] = useState(conversation.followUpNotes || '');
  const [isSettingFollowUp, setIsSettingFollowUp] = useState(false);
  const [isEditingFollowUp, setIsEditingFollowUp] = useState(false);

  useEffect(() => {
    if (conversation.followUpDate) {
      setFollowUpDateInput(
        new Date(new Date(conversation.followUpDate).getTime() - new Date().getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)
      );
    } else {
      setFollowUpDateInput('');
    }
    setFollowUpNoteInput(conversation.followUpNotes || '');
  }, [conversation.followUpDate, conversation.followUpNotes]);

  const handleAssignMember = async (memberUserId: string | null) => {
    if (!isAdminOrOwner) return;
    try {
      setIsAssigning(true);
      const res = await api.patch(`/conversations/${conversation._id}`, {
        assignedTo: memberUserId || null,
      });
      const updated = res.data?.data;
      if (updated) {
        onUpdate(updated);
      }
    } catch (err) {
      console.error('Failed to assign member:', err);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleSaveFollowUp = async (dateStr: string, noteStr: string) => {
    if (!isAdminOrOwner) return;
    try {
      setIsSettingFollowUp(true);
      const res = await api.patch(`/conversations/${conversation._id}`, {
        followUpDate: dateStr ? new Date(dateStr).toISOString() : null,
        followUpNotes: noteStr.trim(),
        followUpStatus: dateStr ? 'pending' : null,
        followUpCompletedAt: null,
      });
      const updated = res.data?.data;
      if (updated) {
        onUpdate(updated);
        setIsEditingFollowUp(false);
      }
    } catch (err) {
      console.error('Failed to save follow-up:', err);
    } finally {
      setIsSettingFollowUp(false);
    }
  };

  const handleMarkFollowUpComplete = async () => {
    try {
      setIsSettingFollowUp(true);
      const res = await api.patch(`/conversations/${conversation._id}`, {
        followUpStatus: 'completed',
        followUpCompletedAt: new Date().toISOString(),
      });
      const updated = res.data?.data;
      if (updated) {
        onUpdate(updated);
      }
    } catch (err) {
      console.error('Failed to mark follow-up completed:', err);
    } finally {
      setIsSettingFollowUp(false);
    }
  };

  const handleClearFollowUp = async () => {
    if (!isAdminOrOwner) return;
    try {
      setIsSettingFollowUp(true);
      const res = await api.patch(`/conversations/${conversation._id}`, {
        followUpDate: null,
        followUpNotes: '',
        followUpStatus: null,
        followUpCompletedAt: null,
      });
      const updated = res.data?.data;
      if (updated) {
        onUpdate(updated);
        setFollowUpDateInput('');
        setFollowUpNoteInput('');
        setIsEditingFollowUp(false);
      }
    } catch (err) {
      console.error('Failed to clear follow-up:', err);
    } finally {
      setIsSettingFollowUp(false);
    }
  };

  const setPresetFollowUp = (offsetHours: number) => {
    const d = new Date(Date.now() + offsetHours * 3600 * 1000);
    const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setFollowUpDateInput(localIso);
  };

  useEffect(() => {
    setTags(conversation.contactId?.tags || []);
    setNotes(conversation.contactId?.notes || []);
  }, [conversation.contactId?._id, conversation.contactId?.tags, conversation.contactId?.notes]);

  const [isEditingPhoto, setIsEditingPhoto] = useState(false);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSavePhotoUrl = async (url: string) => {
    if (!contact) return;
    try {
      setIsSavingPhoto(true);
      const res = await api.patch(`/contacts/${contact._id}`, {
        profilePictureUrl: url.trim(),
      });
      const updatedContact = res.data?.data || { ...contact, profilePictureUrl: url.trim() };
      onUpdate({
        ...conversation,
        contactId: updatedContact,
      });
      setIsEditingPhoto(false);
      setPhotoUrlInput('');
    } catch (err) {
      console.error('Failed to update profile picture:', err);
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      await handleSavePhotoUrl(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleAutoFetchInstagramPhoto = async () => {
    if (!contact) return;
    setIsSavingPhoto(true);
    try {
      const cleanUser = (contact.username || '').replace(/^@+/, '').trim();
      if (!cleanUser) return;
      const autoUrl = `https://unavatar.io/instagram/${cleanUser}`;
      await handleSavePhotoUrl(autoUrl);
    } catch (err) {
      console.error('Failed to auto-fetch Instagram photo:', err);
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTag.trim() || !contact) return;

    const updatedTags = Array.from(new Set([...tags, newTag.trim()]));
    setTags(updatedTags);
    setNewTag('');

    try {
      await api.patch(`/contacts/${contact._id}`, { tags: updatedTags });
    } catch (err) {
      console.error('Failed to update tags:', err);
    }
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    if (!contact) return;
    const updatedTags = tags.filter((t) => t !== tagToRemove);
    setTags(updatedTags);

    try {
      await api.patch(`/contacts/${contact._id}`, { tags: updatedTags });
    } catch (err) {
      console.error('Failed to remove tag:', err);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim() || !contact || isAddingNote) return;

    setIsAddingNote(true);
    try {
      const res = await api.post(`/conversations/${conversation._id}/notes`, {
        contactId: contact._id,
        content: noteContent.trim(),
      });
      setNotes(res.data?.data?.notes || []);
      setNoteContent('');
    } catch (err) {
      console.error('Failed to add note:', err);
    } finally {
      setIsAddingNote(false);
    }
  };

  const handleStatusChange = async (newStatus: 'open' | 'resolved') => {
    setIsUpdatingStatus(true);
    try {
      const res = await api.patch(`/conversations/${conversation._id}`, {
        status: newStatus,
      });
      onUpdate({ ...conversation, status: newStatus });
    } catch (err) {
      console.error('Failed to update status:', err);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleClearChat = async () => {
    try {
      setIsClearing(true);
      setActionError(null);
      await api.delete(`/conversations/${conversation._id}/messages`);
      setShowClearConfirm(false);
      onUpdate({
        ...conversation,
        lastMessagePreview: '',
        unreadCount: 0,
      });
      if (onClearMessages) {
        onClearMessages(conversation._id);
      }
    } catch (err: any) {
      console.error('Failed to clear chat:', err);
      setActionError(err.response?.data?.message || 'Failed to clear chat messages');
    } finally {
      setIsClearing(false);
    }
  };

  const handleDeleteChat = async () => {
    try {
      setIsDeleting(true);
      setActionError(null);
      await api.delete(`/conversations/${conversation._id}`);
      setShowDeleteConfirm(false);
      if (onDeleteConversation) {
        onDeleteConversation(conversation._id);
      }
    } catch (err: any) {
      console.error('Failed to delete conversation:', err);
      setActionError(err.response?.data?.message || 'Failed to delete conversation');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col h-full border-l border-charcoal-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 select-none">
      {/* Top Header matching chat thread height */}
      <div className="h-16 px-5 border-b border-charcoal-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-charcoal-600 dark:text-slate-300" />
          <h3 className="text-sm font-bold text-charcoal-900 dark:text-white">
            Contact Details
          </h3>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="Close contact details"
            className="p-1.5 rounded-lg text-charcoal-400 hover:text-charcoal-700 hover:bg-gray-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Contact Profile Header */}
        <div className="p-5 border-b border-charcoal-100 dark:border-slate-800 text-center flex flex-col items-center">
          <div className="relative mb-3.5 group inline-block">
            <Avatar
              src={contact?.profilePictureUrl}
              name={contact?.username || 'User'}
              username={contact?.username}
              size="xl"
              withGradientRing
            />
            {/* Edit Photo Action Button */}
            <button
              type="button"
              onClick={() => setIsEditingPhoto((prev) => !prev)}
              title="Set / Update Instagram Profile Photo"
              className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-brand-pink text-white shadow-md hover:scale-110 active:scale-95 transition-all cursor-pointer border-2 border-white dark:border-slate-900"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Inline Photo Editor */}
          {isEditingPhoto && (
            <div className="w-full mb-3.5 p-3 rounded-xl bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 space-y-2.5 text-left animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-charcoal-700 dark:text-slate-200">
                  Instagram Profile Image
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingPhoto(false)}
                  className="text-charcoal-400 hover:text-charcoal-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Instant Auto-fetch button */}
              <button
                type="button"
                onClick={handleAutoFetchInstagramPhoto}
                disabled={isSavingPhoto}
                className="w-full py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-700 hover:to-pink-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-Fetch Instagram Avatar</span>
              </button>

              <div className="relative flex py-0.5 items-center">
                <div className="flex-grow border-t border-charcoal-200 dark:border-slate-700" />
                <span className="flex-shrink mx-2 text-[10px] text-charcoal-400">or manual URL</span>
                <div className="flex-grow border-t border-charcoal-200 dark:border-slate-700" />
              </div>

              <div className="flex gap-1.5">
                <input
                  type="url"
                  placeholder="Paste Instagram image URL..."
                  value={photoUrlInput}
                  onChange={(e) => setPhotoUrlInput(e.target.value)}
                  className="flex-1 bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 text-charcoal-900 dark:text-white rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-brand-pink"
                />
                <Button
                  size="sm"
                  variant="brand"
                  disabled={!photoUrlInput.trim() || isSavingPhoto}
                  isLoading={isSavingPhoto}
                  onClick={() => handleSavePhotoUrl(photoUrlInput)}
                >
                  Save
                </Button>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-charcoal-100 dark:border-slate-700 text-[10.5px]">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-brand-pink hover:underline font-semibold cursor-pointer"
                >
                  <Upload className="w-3 h-3" /> Upload Image
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                {contact?.profilePictureUrl && (
                  <button
                    type="button"
                    onClick={() => handleSavePhotoUrl('')}
                    className="text-rose-500 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          )}

          <h3 className="text-base font-bold text-charcoal-900 dark:text-white flex items-center gap-1.5">
            @{contact?.username || 'instagram_user'}
            {contact?.isVerified && (
              <span className="text-[10px] bg-sky-500 text-white rounded-full p-0.5">✓</span>
            )}
          </h3>

          {contact?.fullName && (
            <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-0.5">{contact.fullName}</p>
          )}

          <div className="flex items-center gap-2 mt-4 w-full">
            {conversation.status === 'resolved' ? (
              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs"
                isLoading={isUpdatingStatus}
                onClick={() => handleStatusChange('open')}
              >
                Reopen Conversation
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                className="w-full text-xs"
                isLoading={isUpdatingStatus}
                onClick={() => handleStatusChange('resolved')}
                leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
              >
                Mark Resolved
              </Button>
            )}
          </div>
        </div>

      <div className="p-5 space-y-6">
        {/* 1. Assigned Team Member */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-[11px] font-bold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-brand-pink" />
              Assigned Team Member
            </h4>
            {isAssigning && <span className="text-[10px] text-brand-pink animate-pulse">Updating...</span>}
          </div>

          <div className="bg-gray-50 dark:bg-slate-800/60 rounded-xl p-3 border border-charcoal-200/60 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center gap-2.5">
              {conversation.assignedTo ? (
                <>
                  <Avatar
                    src={conversation.assignedTo.avatarUrl}
                    name={conversation.assignedTo.name}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-charcoal-900 dark:text-white truncate">
                      {conversation.assignedTo.name}
                    </p>
                    <p className="text-[10px] text-charcoal-500 dark:text-slate-400 truncate">
                      {conversation.assignedTo.email}
                    </p>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2 text-xs text-charcoal-500 dark:text-slate-400 flex-1">
                  <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-500">
                    <UserPlus className="w-3.5 h-3.5" />
                  </div>
                  <span>Lead is currently unassigned</span>
                </div>
              )}
            </div>

            {/* Quick Assign Dropdown - Accessible ONLY by Workspace Admin / Owner */}
            {isAdminOrOwner ? (
              <div>
                <label className="text-[10px] font-semibold text-charcoal-400 block mb-1">
                  Assign to Teammate:
                </label>
                <select
                  value={conversation.assignedTo?._id || conversation.assignedTo?.id || ''}
                  onChange={(e) => handleAssignMember(e.target.value || null)}
                  disabled={isAssigning}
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
              <div className="pt-1 flex items-center justify-between text-[11px] text-charcoal-500 dark:text-slate-400 bg-white/60 dark:bg-slate-900/40 p-2 rounded-lg border border-charcoal-100 dark:border-slate-800">
                <span className="flex items-center gap-1.5 font-medium">
                  <Shield className="w-3.5 h-3.5 text-charcoal-400" />
                  Assigned Lead:
                </span>
                <span className="font-semibold text-charcoal-800 dark:text-slate-200">
                  {conversation.assignedTo ? conversation.assignedTo.name : 'Unassigned'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 2. Follow-Up & Reminder */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-[11px] font-bold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-brand-pink" />
              Follow-Up & Reminder
            </h4>
            {isAdminOrOwner && conversation.followUpDate && !isEditingFollowUp && (
              <button
                type="button"
                onClick={() => setIsEditingFollowUp(true)}
                className="text-[11px] text-brand-pink hover:underline font-semibold flex items-center gap-1"
              >
                <Edit3 className="w-3 h-3" /> Edit
              </button>
            )}
          </div>

          <div className="bg-gray-50 dark:bg-slate-800/60 rounded-xl p-3 border border-charcoal-200/60 dark:border-slate-700 space-y-2.5 text-xs">
            {conversation.followUpDate && !isEditingFollowUp ? (
              // Active Follow-Up Card
              <div className="space-y-2.5">
                {conversation.followUpStatus === 'completed' ? (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="font-bold text-xs">Follow-Up Completed</span>
                      {conversation.followUpCompletedAt && (
                        <span className="text-[10px] block opacity-80">
                          {formatDateTime(conversation.followUpCompletedAt)}
                        </span>
                      )}
                    </div>
                  </div>
                ) : new Date(conversation.followUpDate) < new Date() ? (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900/40">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <div>
                      <span className="font-bold text-xs">Follow-Up Overdue!</span>
                      <span className="text-[10px] block text-rose-600 dark:text-rose-400 font-medium">
                        Due: {formatDateTime(conversation.followUpDate)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <span className="font-bold text-xs">Follow-Up Scheduled</span>
                      <span className="text-[10px] block text-amber-700 dark:text-amber-400 font-medium">
                        Due: {formatDateTime(conversation.followUpDate)}
                      </span>
                    </div>
                  </div>
                )}

                {conversation.followUpNotes && (
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-charcoal-100 dark:border-slate-800 text-[11px] text-charcoal-700 dark:text-slate-300">
                    <span className="font-bold block text-charcoal-400 text-[10px]">Follow-up Note:</span>
                    {conversation.followUpNotes}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  {conversation.followUpStatus !== 'completed' && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1 text-xs"
                      isLoading={isSettingFollowUp}
                      onClick={handleMarkFollowUpComplete}
                      leftIcon={<Check className="w-3.5 h-3.5" />}
                    >
                      Mark Done
                    </Button>
                  )}
                  {isAdminOrOwner && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs"
                        onClick={() => setIsEditingFollowUp(true)}
                      >
                        Reschedule
                      </Button>
                      <button
                        type="button"
                        onClick={handleClearFollowUp}
                        className="p-1.5 text-charcoal-400 hover:text-rose-600 transition-colors"
                        title="Remove follow-up"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : isAdminOrOwner ? (
              // Follow-Up Scheduling Form (Admin / Owner Only)
              <div className="space-y-2">
                {/* Quick Preset Buttons */}
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setPresetFollowUp(1)}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 text-[10px] font-medium text-charcoal-600 dark:text-slate-300 hover:border-brand-pink transition-colors"
                  >
                    +1 Hour
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetFollowUp(24)}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 text-[10px] font-medium text-charcoal-600 dark:text-slate-300 hover:border-brand-pink transition-colors"
                  >
                    Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetFollowUp(48)}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 text-[10px] font-medium text-charcoal-600 dark:text-slate-300 hover:border-brand-pink transition-colors"
                  >
                    In 2 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetFollowUp(168)}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 text-[10px] font-medium text-charcoal-600 dark:text-slate-300 hover:border-brand-pink transition-colors"
                  >
                    Next Week
                  </button>
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-charcoal-400 block mb-0.5">
                    Date & Time:
                  </label>
                  <input
                    type="datetime-local"
                    value={followUpDateInput}
                    onChange={(e) => setFollowUpDateInput(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-charcoal-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-pink"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-charcoal-400 block mb-0.5">
                    Follow-Up Goal / Note:
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Call to finalize order, check payment..."
                    value={followUpNoteInput}
                    onChange={(e) => setFollowUpNoteInput(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-charcoal-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-pink"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    variant="brand"
                    size="sm"
                    className="flex-1 text-xs"
                    disabled={!followUpDateInput || isSettingFollowUp}
                    isLoading={isSettingFollowUp}
                    onClick={() => handleSaveFollowUp(followUpDateInput, followUpNoteInput)}
                    leftIcon={<Calendar className="w-3.5 h-3.5" />}
                  >
                    Save Follow-Up
                  </Button>
                  {isEditingFollowUp && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={() => setIsEditingFollowUp(false)}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              // Team Member view when no follow-up is scheduled
              <div className="py-2.5 text-center text-xs text-charcoal-400 dark:text-slate-500">
                <Clock className="w-4 h-4 mx-auto mb-1 opacity-50" />
                <span>No active follow-up scheduled</span>
              </div>
            )}
          </div>
        </div>

        {/* Meta / Account Metadata */}
        <div>
          <h4 className="text-[11px] font-bold text-charcoal-400 dark:text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            Meta Scoped Identity
          </h4>

          <div className="bg-gray-50 dark:bg-slate-800/60 rounded-xl p-3 border border-charcoal-200/60 dark:border-slate-700 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-charcoal-400">IGSID:</span>
              <span className="font-mono text-[11px] text-charcoal-700 dark:text-slate-300">
                {conversation.participantIgsid || 'N/A'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-400">Account:</span>
              <span className="font-semibold text-charcoal-800 dark:text-slate-200">
                @{conversation.instagramAccountId?.username}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-400">Interactions:</span>
              <span className="font-semibold text-charcoal-800 dark:text-slate-200">
                {contact?.conversationCount || 1}
              </span>
            </div>
          </div>
        </div>

        {/* Tags Manager */}
        <div>
          <h4 className="text-[11px] font-bold text-charcoal-400 dark:text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" />
            Contact Tags
          </h4>

          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-50 dark:bg-pink-950/40 text-brand-pink text-xs font-semibold border border-pink-200/60 dark:border-pink-900/40"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="hover:text-rose-600 ml-0.5"
                >
                  ×
                </button>
              </span>
            ))}
          </div>

          <form onSubmit={handleAddTag} className="flex gap-2">
            <input
              type="text"
              placeholder="Add tag..."
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              className="flex-1 bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-xl px-2.5 py-1 text-xs text-charcoal-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-pink"
            />
            <Button type="submit" variant="outline" size="sm" className="px-2.5 py-1 text-xs">
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </form>
        </div>

        {/* Internal Teammate Notes */}
        <div>
          <h4 className="text-[11px] font-bold text-charcoal-400 dark:text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <StickyNote className="w-3.5 h-3.5" />
            Internal Notes
          </h4>

          <form onSubmit={handleAddNote} className="space-y-2 mb-3">
            <textarea
              placeholder="Add private note for your team..."
              rows={2}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              className="w-full bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-charcoal-900 dark:text-white placeholder:text-charcoal-400 focus:outline-none focus:ring-1 focus:ring-brand-pink"
            />
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              className="w-full text-xs"
              isLoading={isAddingNote}
              disabled={!noteContent.trim() || isAddingNote}
            >
              Add Note
            </Button>
          </form>

          {/* Notes List */}
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {notes.length === 0 ? (
              <p className="text-[11px] text-charcoal-400 text-center py-2">
                No internal notes recorded yet.
              </p>
            ) : (
              notes.map((note: any, idx: number) => (
                <div
                  key={note._id || idx}
                  className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800/70 border border-charcoal-100 dark:border-slate-700/80 text-xs"
                >
                  <p className="text-charcoal-800 dark:text-slate-200">{note.content}</p>
                  <div className="flex items-center justify-between text-[10px] text-charcoal-400 mt-1.5">
                    <span>{note.authorId?.name || 'Teammate'}</span>
                    <span>{formatDateTime(note.createdAt)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Management Actions */}
        <div className="pt-4 border-t border-charcoal-200/80 dark:border-slate-800 space-y-3">
          <h4 className="text-[11px] font-bold text-charcoal-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
            Chat Management
          </h4>

          <div className="space-y-2">
            {/* Clear Chat Option */}
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setShowClearConfirm(true);
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Eraser className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Clear User Chat</span>
              </div>
              <span className="text-[10.5px] text-amber-600/80 dark:text-amber-400/80 font-normal">
                Wipe messages
              </span>
            </button>

            {/* Delete Chat Option */}
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setShowDeleteConfirm(true);
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Delete Chat</span>
              </div>
              <span className="text-[10.5px] text-rose-600/80 dark:text-rose-400/80 font-normal">
                Remove thread
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Clear Chat Confirmation Modal */}
      <Modal
        isOpen={showClearConfirm}
        onClose={() => {
          if (!isClearing) setShowClearConfirm(false);
        }}
        title="Clear Chat History"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Clear all messages with @{contact?.username || 'this user'}?</p>
              <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
                All message bubbles and attachments will be deleted from your CRM. The conversation thread and contact details will remain so you can still chat in the future.
              </p>
            </div>
          </div>

          {actionError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{actionError}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isClearing}
              onClick={() => setShowClearConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isClearing}
              onClick={handleClearChat}
              leftIcon={<Eraser className="w-3.5 h-3.5" />}
            >
              Clear Messages
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Chat Confirmation Modal */}
      <Modal
        isOpen={showDeleteConfirm}
        onClose={() => {
          if (!isDeleting) setShowDeleteConfirm(false);
        }}
        title="Delete Conversation"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
            <Trash2 className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Delete entire conversation for @{contact?.username || 'this user'}?</p>
              <p className="mt-1 text-[11px] text-rose-700 dark:text-rose-300">
                This will permanently delete the conversation thread and all associated messages from your inbox. This action cannot be undone.
              </p>
            </div>
          </div>

          {actionError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{actionError}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => setShowDeleteConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isDeleting}
              onClick={handleDeleteChat}
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            >
              Delete Conversation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  </div>
);
};

