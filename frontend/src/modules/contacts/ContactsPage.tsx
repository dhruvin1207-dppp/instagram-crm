import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { Contact } from '../../types';

export const ContactsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuthStore();
  const { selectedAccountId } = useAccountStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const { data: contactsData, isLoading } = useQuery({
    queryKey: ['contacts', currentWorkspace?.id, selectedAccountId, searchTerm, selectedTag],
    queryFn: async () => {
      const params: any = {
        search: searchTerm || undefined,
        tag: selectedTag !== 'all' ? selectedTag : undefined,
        limit: 50,
      };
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
  const allTags = Array.from(
    new Set(contacts.flatMap((c) => c.tags || []))
  );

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

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-charcoal-200/60 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-charcoal-900 dark:text-white tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-pink" />
            Contact Management
          </h1>
          <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-0.5">
            Directory of Instagram customers, interaction history, notes, and tags.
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
                <th className="py-3 px-4">Instagram Account</th>
                <th className="py-3 px-4">Tags</th>
                <th className="py-3 px-4">Interactions</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal-100 dark:divide-slate-800">
              {isLoading ? (
                [1, 2, 3, 4].map((i) => (
                  <tr key={i}>
                    <td colSpan={6} className="py-4 px-4">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <EmptyState
                      icon={<Users className="w-6 h-6" />}
                      title="No contacts found"
                      description="Contacts will automatically be created when users send direct messages or comments."
                    />
                  </td>
                </tr>
              ) : (
                contacts.map((contact) => (
                  <tr
                    key={contact._id}
                    className="hover:bg-gray-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                    onClick={() => setSelectedContact(contact)}
                  >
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

                    <td className="py-3.5 px-4 font-medium text-charcoal-700 dark:text-slate-300">
                      @{contact.instagramAccountId?.username || 'instagram_account'}
                    </td>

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

                    <td className="py-3.5 px-4 text-charcoal-700 dark:text-slate-300 font-semibold">
                      {contact.conversationCount || 1}
                    </td>

                    <td className="py-3.5 px-4 text-charcoal-500 dark:text-slate-400">
                      {formatTimeAgo(contact.lastInteractionAt)}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/inbox?search=${contact.username}`);
                        }}
                        rightIcon={<MessageSquare className="w-3.5 h-3.5" />}
                        className="text-xs"
                      >
                        Message
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Contact Details Modal */}
      {selectedContact && (
        <Modal
          isOpen={Boolean(selectedContact)}
          onClose={() => setSelectedContact(null)}
          title={`Contact Details — @${selectedContact.username}`}
          maxWidth="lg"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-charcoal-200/60 dark:border-slate-700">
              <Avatar
                src={selectedContact.profilePictureUrl}
                name={selectedContact.username}
                size="lg"
                withGradientRing
              />
              <div>
                <h4 className="text-base font-bold text-charcoal-900 dark:text-white">
                  @{selectedContact.username}
                </h4>
                {selectedContact.fullName && (
                  <p className="text-xs text-charcoal-500">{selectedContact.fullName}</p>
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
              <div className="space-y-2 max-h-48 overflow-y-auto">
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

            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedContact(null)}
              >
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

