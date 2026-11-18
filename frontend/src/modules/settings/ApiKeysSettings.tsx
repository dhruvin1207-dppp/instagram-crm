import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Key,
  Copy,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  Trash2,
  Plus,
  ShieldCheck,
  Code2,
  Terminal,
  Play,
  AlertCircle,
  ExternalLink,
  Layers,
  MessageCircle,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/utils';

export interface ApiKeyItem {
  _id: string;
  name: string;
  key: string;
  keyPrefix: string;
  isActive: boolean;
  createdAt: string;
  lastUsedAt?: string;
}

export const ApiKeysSettings: React.FC = () => {
  const { currentWorkspace } = useAuthStore();
  const queryClient = useQueryClient();

  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [deleteConfirmKeyId, setDeleteConfirmKeyId] = useState<string | null>(null);

  // Live Test State
  const [testUserId, setTestUserId] = useState('ext_user_101');
  const [testUserName, setTestUserName] = useState('alex_customer');
  const [testPhone, setTestPhone] = useState('+14155552671');
  const [testResult, setTestResult] = useState<any>(null);
  const [isTesting, setIsTesting] = useState(false);

  // WhatsApp X-API-Key State
  const [whatsappApiKeyInput, setWhatsappApiKeyInput] = useState('');
  const [isWhatsappKeyVisible, setIsWhatsappKeyVisible] = useState(false);
  const [whatsappKeySavedMessage, setWhatsappKeySavedMessage] = useState<string | null>(null);
  const [isTestingWhatsapp, setIsTestingWhatsapp] = useState(false);
  const [whatsappTestResult, setWhatsappTestResult] = useState<any>(null);
  const [showAllWhatsappTemplates, setShowAllWhatsappTemplates] = useState(false);
  const [whatsappSearchQuery, setWhatsappSearchQuery] = useState('');

  const { data: whatsappConfigData, refetch: refetchWhatsappConfig } = useQuery({
    queryKey: ['settings-whatsapp-config', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/settings/whatsapp-config');
      return res.data?.data || { whatsappApiKey: '', isConfigured: false };
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  React.useEffect(() => {
    if (whatsappConfigData?.whatsappApiKey) {
      setWhatsappApiKeyInput(whatsappConfigData.whatsappApiKey);
    }
  }, [whatsappConfigData?.whatsappApiKey]);

  const saveWhatsappKeyMutation = useMutation({
    mutationFn: async (key: string) => {
      const res = await api.patch('/settings/whatsapp-config', { whatsappApiKey: key });
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings-whatsapp-config'] });
      queryClient.invalidateQueries({ queryKey: ['whatsapp-templates'] });
      setWhatsappKeySavedMessage('WhatsApp API Key saved successfully!');
      setTimeout(() => setWhatsappKeySavedMessage(null), 3000);
    },
  });

  const handleTestWhatsappTemplates = async () => {
    setIsTestingWhatsapp(true);
    setWhatsappTestResult(null);
    try {
      const res = await api.get('/automations/whatsapp/templates');
      setWhatsappTestResult({
        success: true,
        data: res.data?.data,
      });
    } catch (err: any) {
      setWhatsappTestResult({
        success: false,
        error: err.response?.data?.message || err.message,
      });
    } finally {
      setIsTestingWhatsapp(false);
    }
  };

  // Fetch API keys
  const { data: keysData, isLoading } = useQuery<ApiKeyItem[]>({
    queryKey: ['api-keys', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/settings/api-keys');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const apiKeys = keysData || [];
  const primaryKey = apiKeys.length > 0 ? apiKeys[0].key : 'YOUR_64_HEX_API_KEY';

  // Create API key mutation
  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await api.post('/settings/api-keys', { name });
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
      setIsCreateModalOpen(false);
      setNewKeyName('');
    },
  });

  // Delete API key mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/settings/api-keys/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
      setDeleteConfirmKeyId(null);
    },
  });

  // Regenerate API key mutation
  const regenerateMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post(`/settings/api-keys/${id}/regenerate`);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    },
  });

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const handleCopySnippet = (snippet: string, name: string) => {
    navigator.clipboard.writeText(snippet);
    setCopiedSnippet(name);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  const toggleVisibility = (id: string) => {
    setVisibleKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Run live test request
  const handleRunLiveTest = async (method: 'POST' | 'GET') => {
    if (!apiKeys[0]?.key) return;
    setIsTesting(true);
    setTestResult(null);

    try {
      if (method === 'POST') {
        const res = await api.post(
          '/external/customers',
          {
            userName: testUserName,
            userId: testUserId,
            phoneNumber: testPhone,
          },
          {
            headers: {
              'x-api-key': apiKeys[0].key,
            },
          }
        );
        setTestResult({ status: 200, data: res.data });
      } else {
        const res = await api.get(`/external/customers?userId=${encodeURIComponent(testUserId)}`, {
          headers: {
            'x-api-key': apiKeys[0].key,
          },
        });
        setTestResult({ status: 200, data: res.data });
      }
    } catch (err: any) {
      setTestResult({
        status: err.response?.status || 500,
        error: err.response?.data || err.message,
      });
    } finally {
      setIsTesting(false);
    }
  };

  const currentBackendUrl = (import.meta.env.VITE_API_URL as string)?.replace(/\/+$/, '') || 'http://localhost:5000';

  const postCurlExample = `curl -X POST "${currentBackendUrl}/api/external/customers" \\
  -H "x-api-key: ${primaryKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "userName": "johndoe",
    "userId": "usr_998811",
    "phoneNumber": "+14155552671"
  }'`;

  const getCurlExample = `curl -X GET "${currentBackendUrl}/api/external/customers?userId=usr_998811" \\
  -H "x-api-key: ${primaryKey}"`;

  const getListCurlExample = `curl -X GET "${currentBackendUrl}/api/external/customers?page=1&limit=20" \\
  -H "x-api-key: ${primaryKey}"`;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Overview Banner */}
      <Card className="bg-gradient-ig-subtle border-pink-200/60 dark:border-pink-900/40 p-5">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-brand-pink/10 text-brand-pink shrink-0">
            <Key className="w-5 h-5" />
          </div>
          <div className="text-xs space-y-1">
            <h4 className="font-bold text-charcoal-900 dark:text-white flex items-center gap-2">
              <span>Third-Party API & Webhook Access (64-Hex Security)</span>
              <Badge variant="success" size="sm">
                256-Bit Hex Auth Active
              </Badge>
            </h4>
            <p className="text-charcoal-600 dark:text-slate-300 leading-relaxed">
              Share customer details (Username, User ID, and Phone Number) with third-party webhooks, mobile apps, or external services. Every incoming and outgoing request is validated through your random 64-character hexadecimal key in the <code className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[11px] font-semibold">x-api-key</code> header.
            </p>
          </div>
        </div>
      </Card>

      {/* WhatsApp Template CRM Integration (X-API-Key) Card */}
      <Card className="border-emerald-200/80 dark:border-emerald-900/50">
        <CardHeader className="flex items-center justify-between">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>WhatsApp Template CRM Integration (X-API-Key)</CardTitle>
                {whatsappConfigData?.isConfigured ? (
                  <Badge variant="success" size="sm">
                    Active (ic_)
                  </Badge>
                ) : (
                  <Badge variant="warning" size="sm">
                    Key Required
                  </Badge>
                )}
              </div>
              <CardDescription>
                Configure the WhatsApp integration key (starting with <code className="font-mono font-bold">ic_</code>) to fetch templates from <span className="font-mono text-emerald-600 dark:text-emerald-400">/api/external/templates</span> and dispatch messages to <span className="font-mono text-emerald-600 dark:text-emerald-400">https://backend-crm.intency.in/api/external/send-template</span>.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <div className="p-5 space-y-4 text-xs">
          {/* Key Input Field */}
          <div className="space-y-1.5 max-w-2xl">
            <label className="font-semibold text-charcoal-800 dark:text-slate-200 block">
              WhatsApp Integration Key (<code className="font-mono">X-API-Key</code>):
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={isWhatsappKeyVisible ? 'text' : 'password'}
                  placeholder="ic_your_api_key_here"
                  value={whatsappApiKeyInput}
                  onChange={(e) => setWhatsappApiKeyInput(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-mono text-charcoal-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setIsWhatsappKeyVisible(!isWhatsappKeyVisible)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-400 hover:text-charcoal-600 dark:hover:text-slate-200"
                >
                  {isWhatsappKeyVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <Button
                variant="brand"
                size="sm"
                isLoading={saveWhatsappKeyMutation.isPending}
                onClick={() => saveWhatsappKeyMutation.mutate(whatsappApiKeyInput.trim())}
                disabled={!whatsappApiKeyInput.trim()}
                className="!bg-emerald-600 hover:!bg-emerald-700 !text-white shrink-0"
              >
                Save Key
              </Button>

              <Button
                variant="outline"
                size="sm"
                isLoading={isTestingWhatsapp}
                onClick={handleTestWhatsappTemplates}
                leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isTestingWhatsapp ? 'animate-spin' : ''}`} />}
                className="shrink-0"
              >
                Test & Fetch Templates
              </Button>
            </div>

            {/* Validation note */}
            {whatsappApiKeyInput.trim() && !whatsappApiKeyInput.trim().startsWith('ic_') && (
              <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Warning: WhatsApp API Key should start with prefix "ic_".
              </p>
            )}

            {whatsappKeySavedMessage && (
              <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                {whatsappKeySavedMessage}
              </p>
            )}
          </div>

          {/* Test & Fetch Result Box */}
          {whatsappTestResult && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-3 ${
                whatsappTestResult.success
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60'
                  : 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-semibold">
                <span
                  className={
                    whatsappTestResult.success
                      ? 'text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5'
                      : 'text-rose-800 dark:text-rose-300 flex items-center gap-1.5'
                  }
                >
                  {whatsappTestResult.success ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        Successfully connected to external WhatsApp platform! Fetched{' '}
                        <strong>{whatsappTestResult.data?.templates?.length || 0} template(s)</strong>
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                      <span>Connection Error: {whatsappTestResult.error}</span>
                    </>
                  )}
                </span>
                {whatsappTestResult.data?.configured === false && (
                  <Badge variant="warning" size="sm">
                    Unsaved / Fallback
                  </Badge>
                )}
              </div>

              {whatsappTestResult.data?.templates && whatsappTestResult.data.templates.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  {/* Search filter for templates */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Search templates by name, keyword, or ID..."
                      value={whatsappSearchQuery}
                      onChange={(e) => setWhatsappSearchQuery(e.target.value)}
                      className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAllWhatsappTemplates(!showAllWhatsappTemplates)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {showAllWhatsappTemplates ? 'Show Fewer' : `View All (${whatsappTestResult.data.templates.length})`}
                    </button>
                  </div>

                  {/* Template grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[360px] overflow-y-auto pr-1">
                    {whatsappTestResult.data.templates
                      .filter((t: any) => {
                        if (!whatsappSearchQuery.trim()) return true;
                        const q = whatsappSearchQuery.toLowerCase();
                        return (
                          (t.name || '').toLowerCase().includes(q) ||
                          (t.templateId || '').toLowerCase().includes(q) ||
                          (t.bodyText || '').toLowerCase().includes(q)
                        );
                      })
                      .slice(0, showAllWhatsappTemplates ? undefined : 6)
                      .map((t: any) => (
                        <div
                          key={t.templateId}
                          className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px] space-y-1.5 shadow-xs"
                        >
                          <div className="flex items-center justify-between font-bold gap-1">
                            <span className="truncate text-slate-900 dark:text-white">{t.name}</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-slate-600 dark:text-slate-300 shrink-0">
                              {t.category || 'UTILITY'}
                            </span>
                          </div>

                          {t.bodyText && (
                            <p className="text-[10px] text-slate-600 dark:text-slate-400 line-clamp-2 italic leading-relaxed">
                              "{t.bodyText}"
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[9px]">
                            {t.bodyParamsCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium">
                                {t.bodyParamsCount} param{t.bodyParamsCount > 1 ? 's' : ''}
                              </span>
                            )}
                            {t.headerType && t.headerType !== 'none' && (
                              <span className="px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-medium uppercase">
                                Header: {t.headerType}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* API Keys Table Card */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <div>
            <CardTitle>Active 64-Hex API Keys</CardTitle>
            <CardDescription>
              Cryptographically secure hexadecimal tokens authorizing external third-party access to this workspace.
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="brand"
            onClick={() => setIsCreateModalOpen(true)}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            Generate New API Key
          </Button>
        </CardHeader>

        <div className="divide-y divide-charcoal-100 dark:divide-slate-800">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-charcoal-400">Loading API keys...</div>
          ) : apiKeys.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <Key className="w-8 h-8 text-charcoal-300 mx-auto" />
              <p className="text-xs text-charcoal-500">No API keys found for this workspace.</p>
              <Button size="sm" variant="brand" onClick={() => createMutation.mutate('Default Third-Party Key')}>
                Generate Your First 64-Hex Key
              </Button>
            </div>
          ) : (
            apiKeys.map((item) => {
              const isVisible = visibleKeys[item._id] || false;
              const isCopied = copiedKeyId === item._id;

              return (
                <div key={item._id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-charcoal-900 dark:text-white">
                        {item.name}
                      </span>
                      <Badge variant={item.isActive ? 'success' : 'neutral'} size="sm">
                        {item.isActive ? 'Active (64-Hex)' : 'Revoked'}
                      </Badge>
                      <span className="text-[11px] text-charcoal-400">
                        Created {formatDateTime(item.createdAt)}
                      </span>
                    </div>

                    {/* Key Value Bar with 64-hex string */}
                    <div className="flex items-center gap-2 max-w-2xl bg-gray-50 dark:bg-slate-800/80 p-2 rounded-xl border border-charcoal-200 dark:border-slate-700">
                      <code className="flex-1 font-mono text-[11px] text-charcoal-800 dark:text-slate-200 truncate select-all">
                        {isVisible ? item.key : `${item.keyPrefix}${'•'.repeat(48)}${item.key.slice(-8)}`}
                      </code>

                      <button
                        type="button"
                        onClick={() => toggleVisibility(item._id)}
                        title={isVisible ? 'Hide Key' : 'Reveal Full 64-Hex Key'}
                        className="p-1 rounded-lg hover:bg-charcoal-200/50 dark:hover:bg-slate-700 text-charcoal-500 transition-colors cursor-pointer"
                      >
                        {isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(item.key, item._id)}
                        title="Copy 64-Hex API Key"
                        className="px-2 py-1 rounded-lg bg-white dark:bg-slate-700 hover:bg-gray-100 text-xs font-semibold text-charcoal-700 dark:text-slate-200 border border-charcoal-200/80 dark:border-slate-600 flex items-center gap-1 transition-all cursor-pointer shadow-xs"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" />
                            <span className="text-emerald-600 text-[10px]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-charcoal-500" />
                            <span className="text-[10px]">Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="text-[10.5px] text-charcoal-400 flex items-center gap-3">
                      <span>Key length: 64 hexadecimal characters (256-bit entropy)</span>
                      {item.lastUsedAt && (
                        <span>Last used: {formatDateTime(item.lastUsedAt)}</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      title="Roll key and generate a fresh 64-hex string"
                      isLoading={regenerateMutation.isPending}
                      onClick={() => regenerateMutation.mutate(item._id)}
                      leftIcon={<RefreshCw className="w-3 h-3" />}
                    >
                      Regenerate
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      onClick={() => setDeleteConfirmKeyId(item._id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* Interactive Testing & Simulator Card */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Play className="w-4 h-4 text-emerald-500" />
              <span>Live API Simulator & Verification</span>
            </CardTitle>
            <CardDescription>
              Test your 64-hex key directly against the live CRM endpoint to verify customer sharing and retrieval.
            </CardDescription>
          </div>
        </CardHeader>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-charcoal-600 dark:text-slate-300 mb-1">
                userName:
              </label>
              <input
                type="text"
                value={testUserName}
                onChange={(e) => setTestUserName(e.target.value)}
                className="w-full bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-charcoal-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-charcoal-600 dark:text-slate-300 mb-1">
                userId:
              </label>
              <input
                type="text"
                value={testUserId}
                onChange={(e) => setTestUserId(e.target.value)}
                className="w-full bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-charcoal-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-charcoal-600 dark:text-slate-300 mb-1">
                phoneNumber:
              </label>
              <input
                type="text"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                className="w-full bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-charcoal-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="brand"
              isLoading={isTesting}
              onClick={() => handleRunLiveTest('POST')}
            >
              Test POST (Share Customer)
            </Button>
            <Button
              size="sm"
              variant="outline"
              isLoading={isTesting}
              onClick={() => handleRunLiveTest('GET')}
            >
              Test GET (Fetch Details for userId)
            </Button>
          </div>

          {/* Response Inspector */}
          {testResult && (
            <div className="mt-3 p-3.5 rounded-xl bg-gray-900 text-slate-100 text-xs font-mono space-y-1.5 overflow-x-auto">
              <div className="flex items-center justify-between text-[11px] text-charcoal-400 pb-1 border-b border-gray-800">
                <span className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${testResult.status === 200 ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                  HTTP Response Status: {testResult.status}
                </span>
                <span>header: x-api-key verified</span>
              </div>
              <pre className="text-[11px] leading-relaxed">
                {JSON.stringify(testResult.data || testResult.error, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </Card>

      {/* Integration Code Examples Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-brand-pink" />
            <div>
              <CardTitle>API Documentation & Code Snippets</CardTitle>
              <CardDescription>
                Copy ready-to-use cURL requests with your 64-hex API key for POST and GET requests.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <div className="p-5 space-y-6 text-xs">
          {/* POST Method Documentation */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded font-bold text-[11px] bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  POST
                </span>
                <span className="font-semibold text-charcoal-800 dark:text-slate-200">
                  /api/external/customers
                </span>
                <span className="text-charcoal-400">(Share userName, userId, phoneNumber)</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopySnippet(postCurlExample, 'post')}
                className="text-[11px] text-brand-pink hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                {copiedSnippet === 'post' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedSnippet === 'post' ? 'Copied' : 'Copy cURL'}
              </button>
            </div>

            <div className="p-3 bg-gray-900 text-slate-100 rounded-xl font-mono text-[11px] overflow-x-auto">
              <pre>{postCurlExample}</pre>
            </div>
          </div>

          {/* GET Single Customer Method Documentation */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded font-bold text-[11px] bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
                  GET
                </span>
                <span className="font-semibold text-charcoal-800 dark:text-slate-200">
                  /api/external/customers?userId=usr_998811
                </span>
                <span className="text-charcoal-400">(Fetch customer details for specific userId)</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopySnippet(getCurlExample, 'get')}
                className="text-[11px] text-brand-pink hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                {copiedSnippet === 'get' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedSnippet === 'get' ? 'Copied' : 'Copy cURL'}
              </button>
            </div>

            <div className="p-3 bg-gray-900 text-slate-100 rounded-xl font-mono text-[11px] overflow-x-auto">
              <pre>{getCurlExample}</pre>
            </div>
          </div>

          {/* GET List Documentation (Optional userId) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded font-bold text-[11px] bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
                  GET
                </span>
                <span className="font-semibold text-charcoal-800 dark:text-slate-200">
                  /api/external/customers
                </span>
                <span className="text-charcoal-400">(Fetch all customers when userId is omitted)</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopySnippet(getListCurlExample, 'getList')}
                className="text-[11px] text-brand-pink hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                {copiedSnippet === 'getList' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedSnippet === 'getList' ? 'Copied' : 'Copy cURL'}
              </button>
            </div>

            <div className="p-3 bg-gray-900 text-slate-100 rounded-xl font-mono text-[11px] overflow-x-auto">
              <pre>{getListCurlExample}</pre>
            </div>
          </div>
        </div>
      </Card>

      {/* Modal: Create API Key */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Generate New 64-Hex API Key"
        description="Creates a 64-character hexadecimal API token for external webhook or web app integration."
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal-700 dark:text-slate-300 mb-1.5">
              Key Name / App Label:
            </label>
            <input
              type="text"
              placeholder="e.g. Shopify Webhook, Mobile App, Zapier"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              className="w-full bg-white dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-charcoal-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-pink"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="brand"
              size="sm"
              isLoading={createMutation.isPending}
              onClick={() => createMutation.mutate(newKeyName || 'Third-Party Integration Key')}
            >
              Generate Key
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Revoke API Key */}
      <Modal
        isOpen={Boolean(deleteConfirmKeyId)}
        onClose={() => setDeleteConfirmKeyId(null)}
        title="Revoke API Key"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-charcoal-600 dark:text-slate-300">
            Are you sure you want to revoke this API key? Any third-party app or webhook using this key will immediately receive HTTP 401 Unauthorized errors.
          </p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setDeleteConfirmKeyId(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={deleteMutation.isPending}
              onClick={() => deleteConfirmKeyId && deleteMutation.mutate(deleteConfirmKeyId)}
            >
              Revoke Key
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

