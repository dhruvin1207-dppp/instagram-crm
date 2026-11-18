import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, RefreshCw } from 'lucide-react';
import { ConversationList } from './ConversationList';
import { MessageThread } from './MessageThread';
import { ContactDetails } from './ContactDetails';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { api } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { Conversation } from '../../types';

export const InboxPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const { currentWorkspace, user } = useAuthStore();
  const { selectedAccountId } = useAccountStore();

  const initialConvId = searchParams.get('conversationId');
  const initialSearch = searchParams.get('search') || '';

  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>(initialSearch);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  // Fetch conversations list
  const {
    data: conversationsData,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['conversations', currentWorkspace?.id, selectedAccountId, filterStatus, searchTerm, user?.id],
    queryFn: async () => {
      const params: any = {
        limit: 50,
      };

      if (filterStatus === 'my_leads') {
        params.assignedTo = user?.id;
      } else if (filterStatus === 'unassigned') {
        params.assignedTo = 'unassigned';
      } else if (filterStatus === 'follow_up') {
        params.status = 'follow_up';
      } else if (filterStatus !== 'all') {
        params.status = filterStatus;
      }

      if (searchTerm) {
        params.search = searchTerm.trim();
      }

      if (selectedAccountId !== 'all') {
        params.instagramAccountId = selectedAccountId;
      }
      const res = await api.get('/conversations', { params });
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
    refetchInterval: 4000,
  });

  const conversations: Conversation[] = conversationsData || [];

  // Handle initial or selected conversation
  useEffect(() => {
    if (conversations.length > 0) {
      if (initialConvId) {
        const match = conversations.find((c) => c._id === initialConvId);
        if (match) setSelectedConversation(match);
      } else if (!selectedConversation) {
        setSelectedConversation(conversations[0]);
      } else {
        // Keep selected conversation in sync with latest data
        const match = conversations.find((c) => c._id === selectedConversation._id);
        if (match) setSelectedConversation(match);
      }
    }
  }, [conversations, initialConvId]);

  // Real-time listener via Socket.IO for new incoming messages across the workspace
  useEffect(() => {
    const socket = getSocket();

    const handleMessageReceived = (data: any) => {
      if (data?.workspaceId && currentWorkspace?.id && data.workspaceId !== currentWorkspace.id) {
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.refetchQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    };

    const handleConversationUpdated = (data: any) => {
      if (data?.workspaceId && currentWorkspace?.id && data.workspaceId !== currentWorkspace.id) {
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.refetchQueries({ queryKey: ['conversations'] });
    };

    const handleConversationDeletedSocket = (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.refetchQueries({ queryKey: ['conversations'] });
      if (data?.conversationId && selectedConversation?._id === data.conversationId) {
        setSelectedConversation(null);
        setSearchParams({});
        setIsDetailsOpen(false);
      }
    };

    socket.on('message:received', handleMessageReceived);
    socket.on('conversation:updated', handleConversationUpdated);
    socket.on('conversation:deleted', handleConversationDeletedSocket);

    return () => {
      socket.off('message:received', handleMessageReceived);
      socket.off('conversation:updated', handleConversationUpdated);
      socket.off('conversation:deleted', handleConversationDeletedSocket);
    };
  }, [queryClient, currentWorkspace?.id, selectedConversation?._id]);

  const handleSelectConversation = (conv: Conversation) => {
    const updatedConv =
      conv.status === 'unread' || conv.unreadCount > 0
        ? { ...conv, status: 'open' as const, unreadCount: 0 }
        : conv;
    setSelectedConversation(updatedConv);
    setSearchParams({ conversationId: conv._id });

    if (conv.status === 'unread' || conv.unreadCount > 0) {
      api
        .patch(`/conversations/${conv._id}`, { status: 'open', unreadCount: 0 })
        .then((res) => {
          if (res.data?.data) {
            handleConversationUpdated(res.data.data);
          }
        })
        .catch(() => {});
    }
  };

  const handleConversationUpdated = (updated: Conversation) => {
    setSelectedConversation(updated);
    queryClient.invalidateQueries({ queryKey: ['conversations'] });
  };

  const handleConversationDeleted = (convId: string) => {
    queryClient.invalidateQueries({ queryKey: ['conversations'] });
    setSelectedConversation(null);
    setSearchParams({});
    setIsDetailsOpen(false);
  };

  const handleMessagesCleared = () => {
    queryClient.invalidateQueries({ queryKey: ['conversations'] });
  };

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Column 1: Conversations List (w-80 or w-96) */}
      <div className="w-80 md:w-96 h-full shrink-0">
        <ConversationList
          conversations={conversations}
          selectedConversationId={selectedConversation?._id || null}
          onSelect={handleSelectConversation}
          isLoading={isLoading}
          filterStatus={filterStatus}
          onFilterChange={setFilterStatus}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
        />
      </div>

      {/* Column 2: Active Message Thread */}
      <div className="flex-1 h-full min-w-0">
        {selectedConversation ? (
          <MessageThread
            key={selectedConversation._id}
            conversation={selectedConversation}
            onConversationUpdated={handleConversationUpdated}
            onToggleDetails={() => setIsDetailsOpen((prev) => !prev)}
            isDetailsOpen={isDetailsOpen}
          />
        ) : (
          <div className="h-full flex items-center justify-center p-6 bg-white dark:bg-slate-900">
            <EmptyState
              icon={<MessageSquare className="w-8 h-8 text-brand-pink" />}
              title="Select a conversation"
              description="Choose a conversation from the left inbox column to review messages and send replies."
            />
          </div>
        )}
      </div>

      {/* Column 3: Contact Profile & Notes Details (Opens when user clicks contact header or info button) */}
      {selectedConversation && isDetailsOpen && (
        <div className="w-80 h-full shrink-0 border-l border-charcoal-200/80 dark:border-slate-800 animate-in fade-in slide-in-from-right-4 duration-200">
          <ContactDetails
            key={selectedConversation._id}
            conversation={selectedConversation}
            onUpdate={handleConversationUpdated}
            onClose={() => setIsDetailsOpen(false)}
            onDeleteConversation={handleConversationDeleted}
            onClearMessages={handleMessagesCleared}
          />
        </div>
      )}
    </div>
  );
};

