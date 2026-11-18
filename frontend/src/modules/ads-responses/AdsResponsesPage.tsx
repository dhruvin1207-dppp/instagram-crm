import React, { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Megaphone,
  RefreshCw,
  Sparkles,
  AlertCircle,
  Inbox,
  Filter,
  Layers,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { api } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import {
  InstagramAdResponseItem,
  AdsStats,
  AdLeadStatus,
  PrivateReplyEligibility,
} from './types';
import { AdsResponseStats } from './components/AdsResponseStats';
import { AdsResponseTabs, CategoryTab } from './components/AdsResponseTabs';
import { AdsResponseFilters } from './components/AdsResponseFilters';
import { AdsResponseList } from './components/AdsResponseList';
import { AdsInteractionPanel } from './components/AdsInteractionPanel';
import { AdsDetailsPanel } from './components/AdsDetailsPanel';

export const AdsResponsesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { currentWorkspace } = useAuthStore();
  const isAdminOrOwner = currentWorkspace?.role === 'owner' || currentWorkspace?.role === 'admin';
  const { selectedAccountId } = useAccountStore();

  // State
  const [activeTab, setActiveTab] = useState<CategoryTab>('all');
  const [search, setSearch] = useState('');
  const [campaignId, setCampaignId] = useState('all');
  const [adId, setAdId] = useState('all');
  const [leadStatus, setLeadStatus] = useState('all');
  const [readStatus, setReadStatus] = useState<'all' | 'read' | 'unread'>('all');
  const [page, setPage] = useState(1);
  const [selectedItem, setSelectedItem] = useState<InstagramAdResponseItem | null>(null);

  // Toast / notification banner
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const showNotification = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      setNotification({ type, message });
      setTimeout(() => setNotification(null), 4000);
    },
    []
  );

  // 1. Fetch Stats
  const {
    data: stats,
    isLoading: isLoadingStats,
    refetch: refetchStats,
  } = useQuery<AdsStats>({
    queryKey: ['ads-responses-stats', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/instagram/ads-responses/stats');
      return res.data?.data;
    },
    enabled: Boolean(currentWorkspace?.id),
    refetchInterval: 15000,
  });

  // 2. Fetch Campaigns & Ads for Filters
  const { data: campaignOptionsData } = useQuery({
    queryKey: ['ads-campaigns-filter', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/instagram/ads-responses/campaigns');
      return res.data?.data || { campaigns: [], ads: [] };
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const campaigns = campaignOptionsData?.campaigns || [];
  const ads = campaignOptionsData?.ads || [];

  // 3. Fetch Workspace Team Members for Assignment
  const { data: members = [], isLoading: isLoadingMembers } = useQuery({
    queryKey: ['workspace-members', currentWorkspace?.id],
    queryFn: async () => {
      if (!currentWorkspace?.id) return [];
      const res = await api.get(`/workspaces/${currentWorkspace.id}/members`);
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  // 4. Fetch Ads Responses List
  const {
    data: responsesData,
    isLoading: isLoadingResponses,
    isFetching: isFetchingResponses,
    refetch: refetchResponses,
  } = useQuery({
    queryKey: [
      'ads-responses',
      currentWorkspace?.id,
      activeTab,
      search,
      campaignId,
      adId,
      leadStatus,
      readStatus,
      page,
    ],
    queryFn: async () => {
      const params: any = {
        categoryTab: activeTab,
        page,
        limit: 20,
      };
      if (search.trim()) params.search = search.trim();
      if (campaignId !== 'all') params.campaignId = campaignId;
      if (adId !== 'all') params.adId = adId;
      if (leadStatus !== 'all') params.leadStatus = leadStatus;
      if (readStatus !== 'all') params.readStatus = readStatus;

      const res = await api.get('/instagram/ads-responses', { params });
      return res.data?.data || { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } };
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const items: InstagramAdResponseItem[] = responsesData?.items || [];
  const pagination = responsesData?.pagination || {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  };

  // Sync selectedItem if items change
  useEffect(() => {
    if (items.length > 0) {
      if (!selectedItem) {
        setSelectedItem(items[0]);
      } else {
        const found = items.find((i) => i._id === selectedItem._id);
        if (found) {
          setSelectedItem(found);
        }
      }
    } else {
      setSelectedItem(null);
    }
  }, [items]);

  // 5. Fetch Single Response details (Comment details & Private reply eligibility)
  const { data: singleDetails } = useQuery({
    queryKey: ['ads-response-details', selectedItem?._id],
    queryFn: async () => {
      if (!selectedItem?._id) return null;
      const res = await api.get(`/instagram/ads-responses/${selectedItem._id}`);
      return res.data?.data;
    },
    enabled: Boolean(selectedItem?._id),
  });

  const commentDetails = singleDetails?.commentDetails;
  const privateReplyEligibility: PrivateReplyEligibility | null =
    singleDetails?.privateReplyEligibility || null;

  // 6. Fetch Conversation messages for DM interaction
  const { data: conversationData, isLoading: isLoadingConversation } = useQuery({
    queryKey: ['ads-response-conversation', selectedItem?._id],
    queryFn: async () => {
      if (!selectedItem?._id) return { conversation: null, messages: [] };
      const res = await api.get(`/instagram/ads-responses/${selectedItem._id}/conversation`);
      return res.data?.data || { conversation: null, messages: [] };
    },
    enabled: Boolean(selectedItem?._id),
  });

  const conversationMessages = conversationData?.messages || [];

  // Real-time socket updates
  useEffect(() => {
    const socket = getSocket();

    const handleNewAdResponse = (newResponse: InstagramAdResponseItem) => {
      queryClient.invalidateQueries({ queryKey: ['ads-responses'] });
      queryClient.invalidateQueries({ queryKey: ['ads-responses-stats'] });
      showNotification(`New Ad Response from @${newResponse.username}`, 'info');
    };

    const handleUpdatedAdResponse = (updated: InstagramAdResponseItem) => {
      queryClient.invalidateQueries({ queryKey: ['ads-responses'] });
      queryClient.invalidateQueries({ queryKey: ['ads-responses-stats'] });
      if (selectedItem && selectedItem._id === updated._id) {
        setSelectedItem(updated);
        queryClient.invalidateQueries({ queryKey: ['ads-response-details', updated._id] });
        queryClient.invalidateQueries({ queryKey: ['ads-response-conversation', updated._id] });
      }
    };

    socket.on('new_instagram_ad_response', handleNewAdResponse);
    socket.on('ads_response:updated', handleUpdatedAdResponse);

    return () => {
      socket.off('new_instagram_ad_response', handleNewAdResponse);
      socket.off('ads_response:updated', handleUpdatedAdResponse);
    };
  }, [queryClient, selectedItem, showNotification]);

  // Mutations
  const syncAdsMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/instagram/ads-responses/sync-ads');
      return res.data?.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['ads-responses-stats'] });
      queryClient.invalidateQueries({ queryKey: ['ads-campaigns-filter'] });
      queryClient.invalidateQueries({ queryKey: ['ads-responses'] });
      showNotification(
        `Meta Ads synced successfully: ${data?.syncedAds || 0} active ads, ${data?.syncedCreatives || 0} creatives cached.`
      );
    },
    onError: (err: any) => {
      showNotification(err.response?.data?.error || 'Failed to synchronize Meta Ads', 'error');
    },
  });

  const markRead = async (item: InstagramAdResponseItem) => {
    if (item.isRead) return;
    try {
      await api.post(`/instagram/ads-responses/${item._id}/mark-read`, { isRead: true });
      queryClient.invalidateQueries({ queryKey: ['ads-responses-stats'] });
      queryClient.invalidateQueries({ queryKey: ['ads-responses'] });
    } catch {
      // Non-critical, ignore
    }
  };

  const handleSelectItem = (item: InstagramAdResponseItem) => {
    setSelectedItem(item);
    if (!item.isRead) {
      markRead(item);
    }
  };

  const handleSendPublicReply = async (message: string) => {
    if (!selectedItem) return;
    await api.post(`/instagram/ads-responses/${selectedItem._id}/public-reply`, { message });
    showNotification('Public comment reply posted successfully to Instagram');
    queryClient.invalidateQueries({ queryKey: ['ads-responses'] });
    queryClient.invalidateQueries({ queryKey: ['ads-response-details', selectedItem._id] });
  };

  const handleSendPrivateReply = async (text: string) => {
    if (!selectedItem) return;
    await api.post(`/instagram/ads-responses/${selectedItem._id}/private-reply`, { text });
    showNotification('Private reply DM dispatched successfully to commenter');
    queryClient.invalidateQueries({ queryKey: ['ads-responses'] });
    queryClient.invalidateQueries({ queryKey: ['ads-response-details', selectedItem._id] });
    queryClient.invalidateQueries({ queryKey: ['ads-response-conversation', selectedItem._id] });
  };

  const handleSendDmReply = async (text: string) => {
    if (!selectedItem) return;
    await api.post(`/instagram/ads-responses/${selectedItem._id}/dm-reply`, { text });
    showNotification('Direct message reply sent');
    queryClient.invalidateQueries({ queryKey: ['ads-responses'] });
    queryClient.invalidateQueries({ queryKey: ['ads-response-conversation', selectedItem._id] });
  };

  const handleUpdateLeadStatus = async (status: AdLeadStatus) => {
    if (!selectedItem) return;
    const res = await api.patch(`/instagram/ads-responses/${selectedItem._id}/status`, { status });
    const updated = res.data?.data;
    if (updated) setSelectedItem(updated);
    showNotification(`Lead status updated to ${status}`);
    queryClient.invalidateQueries({ queryKey: ['ads-responses'] });
    queryClient.invalidateQueries({ queryKey: ['ads-responses-stats'] });
  };

  const handleAssignMember = async (userId: string | null) => {
    if (!selectedItem || !isAdminOrOwner) return;
    const res = await api.patch(`/instagram/ads-responses/${selectedItem._id}/assign`, {
      assignedTo: userId,
    });
    const updated = res.data?.data;
    if (updated) setSelectedItem(updated);
    showNotification(userId ? 'Assigned team member' : 'Unassigned response');
    queryClient.invalidateQueries({ queryKey: ['ads-responses'] });
  };

  const handleClearFilters = () => {
    setSearch('');
    setCampaignId('all');
    setAdId('all');
    setLeadStatus('all');
    setReadStatus('all');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    search ||
      campaignId !== 'all' ||
      adId !== 'all' ||
      leadStatus !== 'all' ||
      readStatus !== 'all'
  );

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] p-4 lg:p-6 space-y-4 overflow-hidden">
      {/* Toast Notification Banner */}
      {notification && (
        <div
          className={`fixed top-5 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-semibold animate-in fade-in slide-in-from-top-4 duration-200 ${
            notification.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-900'
              : notification.type === 'info'
              ? 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-900'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-900'
          }`}
        >
          {notification.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-purple-600 to-pink-500 text-white shadow-sm">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                  Instagram Ads Responses
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-gradient-to-r from-purple-500/10 to-pink-500/10 text-pink-600 dark:text-pink-400 border border-pink-200 dark:border-pink-900/60">
                  Meta Marketing API
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage, attribute and reply to DMs and comments originating from your paid Instagram ads
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              refetchStats();
              refetchResponses();
            }}
            disabled={isFetchingResponses}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-2xs cursor-pointer disabled:opacity-50"
            title="Refresh Ads Data"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isFetchingResponses ? 'animate-spin text-blue-500' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Real-time Statistics Cards */}
      <div className="shrink-0">
        <AdsResponseStats
          stats={stats}
          isLoading={isLoadingStats}
          isSyncing={syncAdsMutation.isPending}
          onSyncAds={() => syncAdsMutation.mutate()}
        />
      </div>

      {/* Category Tabs */}
      <div className="shrink-0">
        <AdsResponseTabs
          activeTab={activeTab}
          onChangeTab={(tab) => {
            setActiveTab(tab);
            setPage(1);
          }}
        />
      </div>

      {/* Main 3-Panel Workplace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0 overflow-hidden">
        {/* Left Panel: Filters & Response List (4 cols) */}
        <div className="lg:col-span-4 flex flex-col h-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 shrink-0">
            <AdsResponseFilters
              search={search}
              onSearchChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              campaignId={campaignId}
              onCampaignChange={(val) => {
                setCampaignId(val);
                setPage(1);
              }}
              adId={adId}
              onAdChange={(val) => {
                setAdId(val);
                setPage(1);
              }}
              leadStatus={leadStatus}
              onLeadStatusChange={(val) => {
                setLeadStatus(val);
                setPage(1);
              }}
              readStatus={readStatus}
              onReadStatusChange={(val) => {
                setReadStatus(val);
                setPage(1);
              }}
              campaigns={campaigns}
              ads={ads}
              onClearFilters={handleClearFilters}
              hasActiveFilters={hasActiveFilters}
            />
          </div>

          <div className="flex-1 min-h-0">
            <AdsResponseList
              items={items}
              selectedId={selectedItem?._id || null}
              onSelect={handleSelectItem}
              isLoading={isLoadingResponses}
              pagination={pagination}
              onPageChange={(newPage) => setPage(newPage)}
            />
          </div>
        </div>

        {/* Center Panel: Interaction & Conversation Thread (5 cols) */}
        <div className="lg:col-span-5 h-full min-h-0">
          {selectedItem ? (
            <AdsInteractionPanel
              item={selectedItem}
              commentDetails={commentDetails}
              privateReplyEligibility={privateReplyEligibility}
              conversationMessages={conversationMessages}
              isLoadingConversation={isLoadingConversation}
              onSendPublicReply={handleSendPublicReply}
              onSendPrivateReply={handleSendPrivateReply}
              onSendDmReply={handleSendDmReply}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
                <Inbox className="w-7 h-7" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                No Ad Response Selected
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Select an ad interaction from the list on the left to preview customer comments, view conversation history, and dispatch replies.
              </p>
            </div>
          )}
        </div>

        {/* Right Panel: Customer Profile & Ad Attribution (3 cols) */}
        <div className="lg:col-span-3 h-full min-h-0">
          {selectedItem ? (
            <AdsDetailsPanel
              item={selectedItem}
              members={members}
              isLoadingMembers={isLoadingMembers}
              canAssign={isAdminOrOwner}
              onUpdateStatus={handleUpdateLeadStatus}
              onAssignMember={handleAssignMember}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-2">
                <Megaphone className="w-6 h-6" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Customer CRM profile and Meta Ad Campaign attribution details will appear here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default AdsResponsesPage;

