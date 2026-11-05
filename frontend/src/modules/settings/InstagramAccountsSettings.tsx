import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Instagram,
  Plus,
  RefreshCw,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  ExternalLink,
  Webhook,
  ArrowRight,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { AddAccountModal } from './AddAccountModal';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { api } from '../../lib/api';
import { formatTimeAgo, formatNumber } from '../../lib/utils';
import { InstagramAccount } from '../../types';

export const InstagramAccountsSettings: React.FC = () => {
  const queryClient = useQueryClient();
  const [, setSearchParams] = useSearchParams();
  const { currentWorkspace } = useAuthStore();
  const { fetchAccounts } = useAccountStore();

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    id: string;
    type: 'success' | 'warning' | 'error';
    msg: string;
  } | null>(null);

  const { data: accountsData, isLoading } = useQuery({
    queryKey: ['instagram-accounts', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/instagram-accounts');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const accounts: InstagramAccount[] = accountsData || [];

  const handleTestConnection = async (accountId: string) => {
    setTestingId(accountId);
    setTestResult(null);

    try {
      const res = await api.post(`/instagram-accounts/${accountId}/test`);
      const status = res.data?.data?.status;

      if (status === 'connected') {
        setTestResult({
          id: accountId,
          type: 'success',
          msg: 'Full connection active: Meta Graph API token and Meta Webhook are verified and healthy.',
        });
      } else if (status === 'webhook_not_verified') {
        setTestResult({
          id: accountId,
          type: 'warning',
          msg: 'Meta Graph API token is valid! However, Meta Webhook is not yet verified for this account. Real-time messages require Webhook setup.',
        });
      } else {
        setTestResult({
          id: accountId,
          type: 'error',
          msg: `Connection test result: ${status}`,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['instagram-accounts'] });
      fetchAccounts();
    } catch (err: any) {
      setTestResult({
        id: accountId,
        type: 'error',
        msg: err.response?.data?.message || 'Connection test failed.',
      });
    } finally {
      setTestingId(null);
    }
  };

  const handleDisconnect = async (accountId: string, username: string) => {
    if (!window.confirm(`Are you sure you want to disconnect @${username}?`)) return;

    try {
      await api.delete(`/instagram-accounts/${accountId}`);
      queryClient.invalidateQueries({ queryKey: ['instagram-accounts'] });
      fetchAccounts();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to disconnect account.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Connected Instagram Professional Accounts</CardTitle>
            <CardDescription>
              Each account has independent encrypted credentials stored securely in MongoDB Atlas.
            </CardDescription>
          </div>
          <Button
            variant="brand"
            size="sm"
            onClick={() => setAddModalOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Connect Account
          </Button>
        </CardHeader>

        {testResult && (
          <div
            className={`p-3.5 rounded-xl mb-4 text-xs font-medium flex items-center justify-between ${
              testResult.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : testResult.type === 'warning'
                ? 'bg-amber-50 text-amber-800 border border-amber-300'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {testResult.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
              {testResult.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />}
              {testResult.type === 'error' && <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />}
              <span>{testResult.msg}</span>
            </div>
            <button
              onClick={() => setTestResult(null)}
              className="text-[10px] uppercase font-bold hover:underline ml-3"
            >
              Dismiss
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : accounts.length === 0 ? (
          <EmptyState
            icon={<Instagram className="w-8 h-8 text-brand-pink" />}
            title="No Instagram accounts connected"
            description="Add your first Instagram Business or Creator account to start receiving messages, comments, and webhooks."
            actionLabel="Connect Instagram Account"
            onAction={() => setAddModalOpen(true)}
          />
        ) : (
          <div className="divide-y divide-charcoal-100 dark:divide-slate-800">
            {accounts.map((acc) => (
              <div key={acc.id} className="py-4 space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <Avatar
                      src={acc.profilePictureUrl}
                      name={acc.username}
                      size="lg"
                      withGradientRing
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-charcoal-900 dark:text-white">
                          @{acc.username}
                        </h4>
                        <Badge
                          variant={
                            acc.connectionStatus === 'connected'
                              ? 'connected'
                              : acc.connectionStatus === 'webhook_not_verified'
                              ? 'webhook_not_verified'
                              : acc.connectionStatus === 'token_expired'
                              ? 'expired'
                              : acc.connectionStatus === 'connecting'
                              ? 'connecting'
                              : 'error'
                          }
                          size="sm"
                          dot
                        >
                          {acc.connectionStatus === 'webhook_not_verified'
                            ? 'Webhook Not Verified'
                            : acc.connectionStatus}
                        </Badge>
                        {acc.isDefault && (
                          <span className="text-[10px] font-semibold text-charcoal-500 bg-gray-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                            Default
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-charcoal-500 dark:text-slate-400 mt-1">
                        <span>{acc.accountName}</span>
                        <span>•</span>
                        <span>{formatNumber(acc.followersCount)} followers</span>
                        <span>•</span>
                        <span className="font-mono text-[11px] text-charcoal-600 dark:text-slate-300 flex items-center gap-1">
                          <KeyRound className="w-3 h-3" />
                          {acc.maskedToken}
                        </span>
                      </div>

                      {acc.lastError && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          Last error: {acc.lastError.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      isLoading={testingId === acc.id}
                      onClick={() => handleTestConnection(acc.id)}
                      leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                    >
                      Test Connection
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-rose-600 hover:bg-rose-50"
                      onClick={() => handleDisconnect(acc.id, acc.username)}
                    >
                      Disconnect
                    </Button>
                  </div>
                </div>

                {/* Webhook Pending Notice & Direct Action */}
                {acc.connectionStatus === 'webhook_not_verified' && (
                  <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">Meta Webhook Not Verified</span>
                        <span className="text-amber-700 dark:text-amber-300 text-[11px] leading-relaxed">
                          Meta Graph API token is valid, but Meta Webhooks are not yet connected for @{acc.username}. Real-time incoming messages, mentions, and comments will not appear until Webhook verification succeeds.
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs bg-white dark:bg-slate-900 border-amber-300 text-amber-900 dark:text-amber-200 hover:bg-amber-100 shrink-0"
                      onClick={() => setSearchParams({ tab: 'webhooks' })}
                      rightIcon={<ArrowRight className="w-3 h-3" />}
                    >
                      Configure Webhook
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Security Details Card */}
      <Card className="bg-gradient-ig-subtle border-pink-200/60 dark:border-pink-900/40 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-brand-pink shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <h4 className="font-bold text-charcoal-900 dark:text-white">
              SaaS Multi-User Security Guarantee
            </h4>
            <p className="text-charcoal-600 dark:text-slate-300 leading-relaxed">
              Every Instagram account connected in this workspace is strictly isolated. Other workspaces cannot access these credentials or conversations. Tokens are encrypted at rest with AES-256-GCM using server-side keys.
            </p>
          </div>
        </div>
      </Card>

      <AddAccountModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAccountAdded={() => {
          queryClient.invalidateQueries({ queryKey: ['instagram-accounts'] });
          fetchAccounts();
        }}
      />
    </div>
  );
};

