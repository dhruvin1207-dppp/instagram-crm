import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, X, Check, Loader2, Plus } from 'lucide-react';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../stores/authStore';
import { useAccountStore } from '../../../stores/accountStore';

export interface TagOption {
  _id: string;
  name: string;
  color?: string;
  contactsCount?: number;
  contactCount?: number;
}

interface TagSelectionPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTag: (tag: { id: string; name: string }) => void;
  selectedTagId?: string;
  selectedTagName?: string;
}

export const TagSelectionPopup: React.FC<TagSelectionPopupProps> = ({
  isOpen,
  onClose,
  onSelectTag,
  selectedTagId,
  selectedTagName,
}) => {
  const { currentWorkspace } = useAuthStore();
  const { selectedAccountId } = useAccountStore();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Fetch tags dynamically from backend MongoDB for this specific user account
  const { data: tagsData, isLoading } = useQuery<TagOption[]>({
    queryKey: ['workspace-tags-conditions', currentWorkspace?.id, selectedAccountId],
    queryFn: async () => {
      const params =
        selectedAccountId && selectedAccountId !== 'all'
          ? { instagramAccountId: selectedAccountId }
          : undefined;
      const res = await api.get('/instagram/tags', { params });
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id) && isOpen,
  });

  const tags = tagsData || [];

  // Filter tags in real-time by search query
  const filteredTags = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tags;
    return tags.filter((t) => t.name.toLowerCase().includes(q));
  }, [tags, searchQuery]);

  // Check if search query matches an existing tag exactly (case-insensitive)
  const exactMatchExists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return tags.some((t) => t.name.toLowerCase() === q);
  }, [tags, searchQuery]);

  const handleCreateTag = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed || isCreating) return;

    try {
      setIsCreating(true);
      const payload: { name: string; color: string; instagramAccountId?: string } = {
        name: trimmed,
        color: '#3B82F6',
      };
      if (selectedAccountId && selectedAccountId !== 'all') {
        payload.instagramAccountId = selectedAccountId;
      }

      const res = await api.post('/instagram/tags', payload);
      const createdTag: TagOption = res.data?.data;

      // Invalidate queries so lists update everywhere
      await queryClient.invalidateQueries({ queryKey: ['workspace-tags-conditions'] });
      await queryClient.invalidateQueries({ queryKey: ['tags-list'] });

      if (createdTag) {
        onSelectTag({ id: createdTag._id, name: createdTag.name });
      }
      onClose();
    } catch (err) {
      console.error('Failed to create tag', err);
    } finally {
      setIsCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/10 dark:bg-black/30 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Floating Popup Dialog (ManyChat Style) */}
      <div className="absolute left-6 right-6 top-16 z-50 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 max-w-sm w-80 overflow-hidden animate-in fade-in zoom-in-95 duration-150 select-none">
        {/* Search Header */}
        <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-slate-50/70 dark:bg-slate-800/50">
          <Search className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tags..."
            autoFocus
            className="w-full bg-transparent text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Table Column Labels */}
        <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-slate-400">
          <span>Tag</span>
          <span>Contacts</span>
        </div>

        {/* Scrollable Tag List */}
        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
          {isLoading ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-teal-500" />
              <span>Loading tags...</span>
            </div>
          ) : filteredTags.length === 0 ? (
            <div className="py-6 px-4 text-center text-xs text-slate-400">
              {searchQuery ? (
                <span>No existing tag matching "{searchQuery}"</span>
              ) : (
                <span>No tags created in this user account yet</span>
              )}
            </div>
          ) : (
            filteredTags.map((tag) => {
              const isSelected =
                tag._id === selectedTagId ||
                tag.name.toLowerCase() === (selectedTagName || '').toLowerCase();
              const contactCount = tag.contactsCount ?? tag.contactCount ?? 0;

              return (
                <button
                  key={tag._id}
                  type="button"
                  onClick={() => {
                    onSelectTag({ id: tag._id, name: tag.name });
                    onClose();
                  }}
                  className={`w-full px-3 py-2 flex items-center justify-between text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 group ${
                    isSelected ? 'bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: tag.color || '#3B82F6' }}
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-200 truncate group-hover:text-slate-900 dark:group-hover:text-white">
                      {tag.name}
                    </span>
                    {isSelected && <Check className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />}
                  </div>
                  <span className="text-xs font-semibold text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 tabular-nums">
                    {contactCount}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Quick Create Tag Option when user searches a new tag name */}
        {searchQuery.trim().length > 0 && !exactMatchExists && (
          <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60">
            <button
              type="button"
              onClick={handleCreateTag}
              disabled={isCreating}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors"
            >
              {isCreating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span className="truncate">Create tag "{searchQuery.trim()}"</span>
            </button>
          </div>
        )}
      </div>
    </>
  );
};
