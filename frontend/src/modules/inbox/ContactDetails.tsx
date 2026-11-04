import React, { useState } from 'react';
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
} from 'lucide-react';
import { Conversation, Contact } from '../../types';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/utils';

export interface ContactDetailsProps {
  conversation: Conversation;
  onUpdate: (updated: Conversation) => void;
}

export const ContactDetails: React.FC<ContactDetailsProps> = ({
  conversation,
  onUpdate,
}) => {
  const contact = conversation.contactId;

  const [newTag, setNewTag] = useState('');
  const [tags, setTags] = useState<string[]>(contact?.tags || []);
  const [noteContent, setNoteContent] = useState('');
  const [notes, setNotes] = useState(contact?.notes || []);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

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

  return (
    <div className="flex flex-col h-full border-l border-charcoal-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 select-none overflow-y-auto">
      {/* Contact Profile Header */}
      <div className="p-5 border-b border-charcoal-100 dark:border-slate-800 text-center flex flex-col items-center">
        <Avatar
          src={contact?.profilePictureUrl}
          name={contact?.username || 'User'}
          size="lg"
          withGradientRing
          className="mb-3"
        />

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
      </div>
    </div>
  );
};

