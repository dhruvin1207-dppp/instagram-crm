import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  MessageSquare,
  Instagram,
  HeartHandshake,
  Workflow,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAccountStore } from '../../stores/accountStore';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { formatTimeAgo } from '../../lib/utils';
import { DashboardSummary } from '../../types';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuthStore();
  const { selectedAccountId } = useAccountStore();

  const { data: summary, isLoading: isSummaryLoading } = useQuery<DashboardSummary>({
    queryKey: ['dashboard-summary', currentWorkspace?.id, selectedAccountId],
    queryFn: async () => {
      const params = selectedAccountId !== 'all' ? { instagramAccountId: selectedAccountId } : {};
      const res = await api.get('/dashboard/summary', { params });
      return res.data?.data;
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const { data: activity, isLoading: isActivityLoading } = useQuery({
    queryKey: ['dashboard-activity', currentWorkspace?.id, selectedAccountId],
    queryFn: async () => {
      const params = selectedAccountId !== 'all' ? { instagramAccountId: selectedAccountId } : {};
      const res = await api.get('/dashboard/activity', { params });
      return res.data?.data;
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const statCards = [
    {
      title: 'Connected Accounts',
      value: summary?.connectedAccounts || 0,
      subValue: `${summary?.healthyAccounts || 0} active`,
      icon: Instagram,
      color: 'from-amber-500 to-rose-500',
      action: () => navigate('/settings?tab=accounts'),
    },
    {
      title: 'Total Contacts',
      value: summary?.totalContacts || 0,
      subValue: 'Instagram leads',
      icon: Users,
      color: 'from-blue-500 to-indigo-600',
      action: () => navigate('/contacts'),
    },
    {
      title: 'Open Conversations',
      value: summary?.openConversations || 0,
      subValue: `${summary?.unreadConversations || 0} unread`,
      icon: MessageSquare,
      color: 'from-pink-500 to-purple-600',
      action: () => navigate('/inbox'),
    },
    {
      title: 'Comments Received',
      value: summary?.commentsReceived || 0,
      subValue: 'On posts & reels',
      icon: HeartHandshake,
      color: 'from-rose-500 to-pink-600',
      action: () => navigate('/engagement'),
    },
    {
      title: 'Active Automations',
      value: summary?.activeAutomations || 0,
      subValue: 'Running triggers',
      icon: Workflow,
      color: 'from-purple-500 to-indigo-600',
      action: () => navigate('/automation'),
    },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Banner / Welcome */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-charcoal-200/60 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-charcoal-900 dark:text-white tracking-tight flex items-center gap-2">
            Overview Dashboard
          </h1>
          <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-0.5">
            Monitor real-time Instagram interactions, verified connections, and CRM performance.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/settings?tab=webhooks')}
            leftIcon={<ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />}
          >
            Webhook Health
          </Button>
          <Button
            variant="brand"
            size="sm"
            onClick={() => navigate('/inbox')}
            rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
          >
            Open Unified Inbox
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <Card
              key={i}
              hoverEffect
              onClick={card.action}
              className="cursor-pointer group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-charcoal-500 dark:text-slate-400">
                  {card.title}
                </span>
                <div
                  className={`w-7 h-7 rounded-lg bg-gradient-to-tr ${card.color} text-white flex items-center justify-center shadow-xs transition-transform group-hover:scale-110`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>

              <div>
                {isSummaryLoading ? (
                  <Skeleton className="h-8 w-16 mb-1" />
                ) : (
                  <div className="text-2xl font-bold tracking-tight text-charcoal-900 dark:text-white">
                    {card.value}
                  </div>
                )}
                <div className="text-[11px] font-medium text-charcoal-400 dark:text-slate-500 mt-0.5">
                  {card.subValue}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Account Connection Status Bar */}
      {summary?.accountsHealth && summary.accountsHealth.length > 0 && (
        <Card className="bg-gradient-to-r from-gray-50/80 to-white dark:from-slate-900 dark:to-slate-900/60 p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Instagram className="w-4 h-4 text-brand-pink" />
              <span className="text-xs font-semibold text-charcoal-800 dark:text-slate-200">
                Connected Instagram Accounts Health:
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {summary.accountsHealth.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 text-xs shadow-xs"
                >
                  <span className="font-semibold text-charcoal-900 dark:text-white">
                    @{acc.username}
                  </span>
                  <Badge
                    variant={
                      acc.status === 'connected'
                        ? 'connected'
                        : acc.status === 'webhook_not_verified'
                        ? 'webhook_not_verified'
                        : acc.status === 'token_expired'
                        ? 'expired'
                        : 'error'
                    }
                    size="sm"
                    dot
                  >
                    {acc.status === 'webhook_not_verified' ? 'Webhook Not Verified' : acc.status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Main Grid: Recent Conversations & Activity Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Recent Conversations */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="mb-0">
              <div>
                <CardTitle>Recent Instagram Inquiries</CardTitle>
                <CardDescription>Latest customer direct messages awaiting review</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/inbox')}
                className="text-xs"
              >
                View Inbox →
              </Button>
            </CardHeader>

            <div className="divide-y divide-charcoal-100 dark:divide-slate-800">
              {isActivityLoading ? (
                <div className="py-6 space-y-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : !activity?.recentConversations?.length ? (
                <EmptyState
                  icon={<MessageSquare className="w-6 h-6" />}
                  title="No conversations yet"
                  description="Incoming direct messages from your connected Instagram accounts will appear here in real time."
                  actionLabel="Go to Inbox"
                  onAction={() => navigate('/inbox')}
                />
              ) : (
                activity.recentConversations.map((conv: any) => (
                  <div
                    key={conv._id}
                    onClick={() => navigate(`/inbox?conversationId=${conv._id}`)}
                    className="flex items-center justify-between py-3.5 px-1 hover:bg-gray-50/80 dark:hover:bg-slate-800/40 rounded-xl transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        src={conv.contactId?.profilePictureUrl}
                        name={conv.contactId?.username || 'User'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-charcoal-900 dark:text-white truncate">
                            @{conv.contactId?.username || 'instagram_user'}
                          </span>
                          <span className="text-[10px] text-charcoal-400">
                            via @{conv.instagramAccountId?.username}
                          </span>
                        </div>
                        <p className="text-xs text-charcoal-500 dark:text-slate-400 truncate max-w-md mt-0.5">
                          {conv.lastMessagePreview || 'New message'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-charcoal-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTimeAgo(conv.lastMessageAt)}
                      </span>
                      {conv.unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-brand-pink text-white text-[10px] font-bold">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Recent Automation Executions */}
          <Card>
            <CardHeader className="mb-0">
              <div>
                <CardTitle>Recent Automation Executions</CardTitle>
                <CardDescription>
                  Trigger evaluation history and action dispatch status
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/automation')}
                className="text-xs"
              >
                Manage Automations →
              </Button>
            </CardHeader>

            <div className="divide-y divide-charcoal-100 dark:divide-slate-800">
              {isActivityLoading ? (
                <div className="py-4 space-y-2">
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : !activity?.recentExecutions?.length ? (
                <div className="py-8 text-center text-xs text-charcoal-400 dark:text-slate-500">
                  No automated triggers executed yet. Automations will execute as messages and comments arrive.
                </div>
              ) : (
                activity.recentExecutions.map((exec: any) => (
                  <div
                    key={exec._id}
                    className="flex items-center justify-between py-3 px-1 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      <span className="font-semibold text-charcoal-900 dark:text-white truncate">
                        {exec.automationId?.name || 'Workflow'}
                      </span>
                      <span className="text-charcoal-400 truncate max-w-xs hidden sm:inline">
                        {exec.triggerEventSummary}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <Badge
                        variant={exec.executionStatus === 'completed' ? 'success' : 'danger'}
                        size="sm"
                      >
                        {exec.executionStatus}
                      </Badge>
                      <span className="text-[11px] text-charcoal-400">
                        {formatTimeAgo(exec.startedAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Right Col: Latest Comments & Feed */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="mb-0">
              <div>
                <CardTitle>Latest Comments</CardTitle>
                <CardDescription>Reel & post comments from Instagram</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/engagement')}
                className="text-xs"
              >
                All →
              </Button>
            </CardHeader>

            <div className="divide-y divide-charcoal-100 dark:divide-slate-800">
              {isActivityLoading ? (
                <div className="py-4 space-y-2">
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : !activity?.latestComments?.length ? (
                <div className="py-8 text-center text-xs text-charcoal-400 dark:text-slate-500">
                  No comments logged yet.
                </div>
              ) : (
                activity.latestComments.map((comment: any) => (
                  <div key={comment._id} className="py-3 px-1 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-charcoal-900 dark:text-white">
                        @{comment.from?.username}
                      </span>
                      <span className="text-[10px] text-charcoal-400">
                        {formatTimeAgo(comment.postedAt)}
                      </span>
                    </div>
                    <p className="text-charcoal-600 dark:text-slate-300 text-xs line-clamp-2">
                      "{comment.text}"
                    </p>
                    <div className="pt-1 flex items-center justify-between">
                      <Badge
                        variant={comment.replyStatus === 'replied' ? 'success' : 'warning'}
                        size="sm"
                      >
                        {comment.replyStatus}
                      </Badge>
                      <button
                        onClick={() => navigate('/engagement')}
                        className="text-[11px] font-semibold text-brand-pink hover:underline"
                      >
                        Reply →
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Quick Setup Card */}
          <Card className="bg-gradient-ig-subtle border-pink-200/60 dark:border-pink-900/40">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-brand-pink" />
              <h4 className="text-xs font-bold text-charcoal-900 dark:text-white uppercase tracking-wider">
                SaaS Integration Guide
              </h4>
            </div>
            <p className="text-xs text-charcoal-600 dark:text-slate-300 leading-relaxed mb-4">
              Connect multiple Instagram professional accounts per workspace.
              {/*  All sensitive Meta tokens are protected with AES-256-GCM encryption at rest in MongoDB Atlas. */}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="w-full bg-white dark:bg-slate-900 text-xs"
              onClick={() => navigate('/settings?tab=accounts')}
            >
              Configure Accounts & Webhooks
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
};

