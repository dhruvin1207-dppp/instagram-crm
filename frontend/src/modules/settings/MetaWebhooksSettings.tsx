import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Webhook,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  Clock,
  ExternalLink,
  RefreshCw,
  Zap,
  Send,
  Info,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/utils';

export const MetaWebhooksSettings: React.FC = () => {
  const queryClient = useQueryClient();
  const { currentWorkspace } = useAuthStore();
  const { fetchAccounts } = useAccountStore();
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationMsg, setSimulationMsg] = useState<{ success: boolean; text: string } | null>(null);

  const { data: health, isLoading, refetch } = useQuery({
    queryKey: ['webhook-health', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/webhooks/health');
      return res.data?.data;
    },
    enabled: Boolean(currentWorkspace?.id),
    refetchInterval: 15000,
  });

  const callbackUrl = health?.callbackUrl || `${window.location.origin}/api/webhooks/instagram`;
  const verifyToken = health?.verifyToken || 'intency@123';

  const copyUrlToClipboard = () => {
    navigator.clipboard.writeText(callbackUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const copyTokenToClipboard = () => {
    navigator.clipboard.writeText(verifyToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const handleSimulateWebhook = async () => {
    setIsSimulating(true);
    setSimulationMsg(null);
    try {
      await api.post('/webhooks/simulate-test');
      setSimulationMsg({
        success: true,
        text: '✅ Webhook event pipeline verified! Connected Instagram account is now marked as Webhook Verified.',
      });
      refetch();
      queryClient.invalidateQueries({ queryKey: ['instagram-accounts'] });
      fetchAccounts();
    } catch (err: any) {
      setSimulationMsg({
        success: false,
        text: `❌ Simulation error: ${err.response?.data?.message || err.message}`,
      });
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Meta Webhooks Configuration & Health</CardTitle>
            <CardDescription>
              Official Meta Graph API webhook subscription callback and event ingestion status
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh Diagnostics
          </Button>
        </CardHeader>

        {/* Callback URL & Verify Token Section */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Callback URL (Endpoint)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={callbackUrl}
                  className="flex-1 bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-xl px-3.5 py-2 font-mono text-xs text-charcoal-800 dark:text-slate-200 select-all"
                />
                <Button
                  variant="outline"
                  size="md"
                  onClick={copyUrlToClipboard}
                  leftIcon={copiedUrl ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                >
                  {copiedUrl ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <p className="text-[11px] text-charcoal-400 mt-1">
                Enter this URL into Meta Developers &rarr; Instagram &rarr; Webhooks Callback URL.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Webhook Verify Token
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={verifyToken}
                  className="flex-1 bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-xl px-3.5 py-2 font-mono text-xs text-charcoal-800 dark:text-slate-200 select-all"
                />
                <Button
                  variant="outline"
                  size="md"
                  onClick={copyTokenToClipboard}
                  leftIcon={copiedToken ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                >
                  {copiedToken ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <p className="text-[11px] text-charcoal-400 mt-1">
                Enter this exact token into Meta Developers &rarr; Verify Token.
              </p>
            </div>
          </div>

          {/* Test / Simulation Card */}
          <div className="p-4 rounded-xl bg-gradient-ig-subtle border border-pink-200/60 dark:border-pink-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-charcoal-900 dark:text-white">
                <Zap className="w-4 h-4 text-brand-pink" />
                <span>Verify & Test Webhook Ingestion</span>
              </div>
              <p className="text-charcoal-600 dark:text-slate-400 text-xs leading-relaxed max-w-xl">
                Send an immediate test event through the webhook pipeline to verify delivery and mark your connected Instagram account as Webhook Verified.
              </p>
            </div>

            <Button
              variant="brand"
              size="sm"
              onClick={handleSimulateWebhook}
              isLoading={isSimulating}
              leftIcon={<Send className="w-3.5 h-3.5" />}
              className="shrink-0"
            >
              Test Webhook Ping
            </Button>
          </div>

          {simulationMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-medium flex items-center justify-between ${
                simulationMsg.success
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              <span>{simulationMsg.text}</span>
              <button
                onClick={() => setSimulationMsg(null)}
                className="text-[10px] font-bold uppercase hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Local Development Notice */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/40 text-xs flex items-start gap-2.5">
            <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="text-charcoal-700 dark:text-slate-300 leading-relaxed text-[11px]">
              <strong>Local Development Tip:</strong> Meta's servers require a publicly accessible HTTPS URL. When developing on <code>localhost</code>, start an HTTPS tunnel (e.g. <code>ngrok http 5000</code>) and set <code>BACKEND_URL=https://your-tunnel.ngrok-free.app</code> in <code>backend/.env</code>, then paste the tunnel URL into Meta Developers.
            </div>
          </div>

          {/* Verification Status Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-charcoal-200/60 dark:border-slate-700 text-xs">
              <span className="text-charcoal-400 block text-[10px] uppercase font-bold">
                Handshake Verification
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <Badge
                  variant={health?.verifyTokenConfigured ? 'success' : 'warning'}
                  size="sm"
                  dot
                >
                  {health?.verifyTokenConfigured ? 'Token Configured' : 'Missing Token'}
                </Badge>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-charcoal-200/60 dark:border-slate-700 text-xs">
              <span className="text-charcoal-400 block text-[10px] uppercase font-bold">
                X-Hub-Signature-256
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <Badge
                  variant={health?.signatureVerificationActive ? 'success' : 'neutral'}
                  size="sm"
                  dot
                >
                  {health?.signatureVerificationActive ? 'HMAC Active' : 'Dev Bypass Mode'}
                </Badge>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-charcoal-200/60 dark:border-slate-700 text-xs">
              <span className="text-charcoal-400 block text-[10px] uppercase font-bold">
                Ingested Events
              </span>
              <span className="text-sm font-bold text-charcoal-900 dark:text-white block mt-1">
                {health?.totalEventsReceived || 0} received
              </span>
            </div>
          </div>

          {/* Diagnostics Log */}
          <div className="p-4 rounded-xl bg-gray-50 dark:bg-slate-800/40 border border-charcoal-200/60 dark:border-slate-700 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-charcoal-400">Last Received Event:</span>
              <span className="font-semibold text-charcoal-800 dark:text-slate-200">
                {health?.lastReceivedAt ? formatDateTime(health.lastReceivedAt) : 'None received yet'}
              </span>
            </div>
            {health?.lastReceivedEventType && (
              <div className="flex justify-between">
                <span className="text-charcoal-400">Last Event Object:</span>
                <span className="font-mono text-brand-pink font-semibold">
                  {health.lastReceivedEventType}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-charcoal-400">Verified Connected Accounts:</span>
              <span className="font-semibold text-charcoal-800 dark:text-slate-200">
                {health?.verifiedAccountsCount || 0} / {health?.totalAccountsCount || 0} verified
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Meta Webhooks Setup Guide */}
      <Card className="space-y-3">
        <h4 className="text-xs font-bold text-charcoal-800 dark:text-slate-200 uppercase tracking-wider">
          Step-by-Step Meta Developer App Configuration
        </h4>
        <ol className="list-decimal list-inside text-xs text-charcoal-600 dark:text-slate-300 space-y-2 leading-relaxed">
          <li>
            Go to <strong>developers.facebook.com</strong> &rarr; Select your Meta App &rarr; <strong>Instagram Graph API</strong>.
          </li>
          <li>
            Navigate to <strong>Webhooks</strong> &rarr; Click <strong>Edit Subscription</strong>.
          </li>
          <li>
            Paste the <strong>Public Callback URL</strong> shown above into the <strong>Callback URL</strong> input.
          </li>
          <li>
            Enter your configured <strong>WEBHOOK_VERIFY_TOKEN</strong> into the <strong>Verify Token</strong> input and click <strong>Verify and Save</strong>.
          </li>
          <li>
            Subscribe to the following fields: <code>messages</code>, <code>messaging_postbacks</code>, <code>comments</code>, <code>mentions</code>.
          </li>
        </ol>
      </Card>
    </div>
  );
};

