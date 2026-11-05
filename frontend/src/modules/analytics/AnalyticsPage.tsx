import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Calendar,
  Download,
  TrendingUp,
  MessageSquare,
  ArrowDownLeft,
  ArrowUpRight,
  HeartHandshake,
  Workflow,
  Users,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { api } from '../../lib/api';

export const AnalyticsPage: React.FC = () => {
  const { currentWorkspace } = useAuthStore();
  const { selectedAccountId } = useAccountStore();
  const [days, setDays] = useState(7);

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['analytics-overview', currentWorkspace?.id, selectedAccountId, days],
    queryFn: async () => {
      const params: any = { days };
      if (selectedAccountId !== 'all') params.instagramAccountId = selectedAccountId;
      const res = await api.get('/analytics/overview', { params });
      return res.data?.data;
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const metrics = analytics?.metrics || {
    totalNewConversations: 0,
    incomingMessages: 0,
    outgoingMessages: 0,
    totalMessages: 0,
    newContacts: 0,
    responseRatePercent: 100,
  };

  const conversationTrends: { date: string; count: number }[] =
    analytics?.conversationTrends || [];
  const maxTrendCount = Math.max(...conversationTrends.map((d) => d.count), 1);

  const handleExportData = () => {
    const jsonStr = JSON.stringify(analytics, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `instaflow-analytics-${days}d-${Date.now()}.json`;
    link.click();
    link.remove();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-charcoal-200/60 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-charcoal-900 dark:text-white tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-brand-pink" />
            Instagram Performance Analytics
          </h1>
          <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-0.5">
            Real metrics computed from verified database records and Meta Graph API events.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Days filter */}
          <div className="flex items-center p-1 bg-charcoal-100 dark:bg-slate-800 rounded-xl">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  days === d
                    ? 'bg-white dark:bg-slate-900 text-charcoal-900 dark:text-white shadow-xs'
                    : 'text-charcoal-500 hover:text-charcoal-800'
                }`}
              >
                Last {d}d
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportData}
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            Export
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card hoverEffect>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-charcoal-500">Conversations</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal-900 dark:text-white">
            {metrics.totalNewConversations}
          </div>
          <div className="text-[11px] text-charcoal-400 mt-0.5">Initiated during period</div>
        </Card>

        <Card hoverEffect>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-charcoal-500">Incoming DMs</span>
            <div className="w-7 h-7 rounded-lg bg-pink-50 text-brand-pink flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal-900 dark:text-white">
            {metrics.incomingMessages}
          </div>
          <div className="text-[11px] text-charcoal-400 mt-0.5">Customer outreach</div>
        </Card>

        <Card hoverEffect>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-charcoal-500">Outgoing Replies</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal-900 dark:text-white">
            {metrics.outgoingMessages}
          </div>
          <div className="text-[11px] text-charcoal-400 mt-0.5">Agent & bot replies</div>
        </Card>

        <Card hoverEffect>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-charcoal-500">Response Rate</span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-charcoal-900 dark:text-white">
            {metrics.responseRatePercent}%
          </div>
          <div className="text-[11px] text-charcoal-400 mt-0.5">Message reply coverage</div>
        </Card>
      </div>

      {/* Visual Chart: Daily Volume Trends */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Conversation Inflow Over Time</CardTitle>
            <CardDescription>Daily volume breakdown across the selected window</CardDescription>
          </div>
          <Badge variant="neutral" size="sm">
            {days} Day Window
          </Badge>
        </CardHeader>

        {conversationTrends.length === 0 ? (
          <div className="py-16 text-center text-xs text-charcoal-400">
            No activity recorded in this date range yet.
          </div>
        ) : (
          <div className="pt-4">
            <div className="flex items-end gap-3 h-48 px-2">
              {conversationTrends.map((point, idx) => {
                const heightPercent = Math.max(15, Math.round((point.count / maxTrendCount) * 100));
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                    <span className="text-[10px] font-bold text-charcoal-700 opacity-0 group-hover:opacity-100 transition-opacity">
                      {point.count}
                    </span>
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className="w-full max-w-[42px] bg-gradient-brand rounded-t-lg transition-all group-hover:brightness-110 shadow-xs"
                    />
                    <span className="text-[10px] text-charcoal-400 truncate w-full text-center">
                      {point.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

