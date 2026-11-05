import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  X,
  FileSpreadsheet,
  Check,
  Copy,
  ExternalLink,
  ShieldCheck,
  Key,
  Lock,
  Loader2,
  AlertCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { api } from '../../../lib/api';

interface ConnectGoogleAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnected: () => void;
}

export const ConnectGoogleAccountModal: React.FC<ConnectGoogleAccountModalProps> = ({
  isOpen,
  onClose,
  onConnected,
}) => {
  const queryClient = useQueryClient();

  // OAuth credentials state
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isLaunchingOAuth, setIsLaunchingOAuth] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [copiedRedirect, setCopiedRedirect] = useState(false);

  // Fetch current OAuth config
  const { data: configData, refetch: refetchConfig } = useQuery({
    queryKey: ['google-sheets-config'],
    queryFn: async () => {
      const res = await api.get('/google-sheets/config');
      return res.data?.data || {};
    },
    enabled: isOpen,
  });

  // Query Google connection status with continuous 1.5s polling while modal is open
  const { data: connectionData, refetch: refetchConnection } = useQuery({
    queryKey: ['google-sheets-connection'],
    queryFn: async () => {
      const res = await api.get('/google-sheets/connection');
      return res.data?.data || { connected: false };
    },
    enabled: isOpen,
    refetchInterval: (query) => {
      return query.state.data?.connected ? false : 1500;
    },
  });

  // Track initial connection state to only trigger close upon new connection
  const initialConnectedRef = React.useRef<boolean>(false);
  useEffect(() => {
    if (isOpen) {
      initialConnectedRef.current = Boolean(connectionData?.connected);
    }
  }, [isOpen]);

  // When connection succeeds in backend, auto-close modal & load spreadsheets
  useEffect(() => {
    if (isOpen && connectionData?.connected && (!initialConnectedRef.current || isLaunchingOAuth)) {
      setIsLaunchingOAuth(false);
      queryClient.invalidateQueries({ queryKey: ['google-sheets-connection'] });
      queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
      onConnected();
      onClose();
    }
  }, [connectionData?.connected, isLaunchingOAuth, isOpen, onConnected, onClose, queryClient]);

  // Sync client ID with config data or reset to blank if disconnected
  useEffect(() => {
    if (configData?.clientId) {
      setClientId(configData.clientId);
    } else {
      setClientId('');
      setClientSecret('');
    }
  }, [configData]);

  useEffect(() => {
    if (isOpen) {
      setOauthError(null);
      if (configData?.clientId) {
        setClientId(configData.clientId);
      } else {
        setClientId('');
        setClientSecret('');
      }
    }
  }, [isOpen, configData]);

  const redirectUri =
    configData?.redirectUri || 'http://localhost:5000/api/google-sheets/oauth/callback';

  // Listen for OAuth message or broadcast from popup on port 5173
  useEffect(() => {
    const handleAuthMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === 'GOOGLE_AUTH_SUCCESS') {
        setIsLaunchingOAuth(false);
        queryClient.invalidateQueries({ queryKey: ['google-sheets-connection'] });
        queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
        onConnected();
        onClose();
      }
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === 'google_sheets_auth_success') {
        setIsLaunchingOAuth(false);
        queryClient.invalidateQueries({ queryKey: ['google-sheets-connection'] });
        queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
        onConnected();
        onClose();
      }
    };

    window.addEventListener('message', handleAuthMessage);
    window.addEventListener('storage', handleStorageEvent);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('google_sheets_auth');
      bc.onmessage = (e) => {
        if (e.data?.type === 'GOOGLE_AUTH_SUCCESS') {
          setIsLaunchingOAuth(false);
          queryClient.invalidateQueries({ queryKey: ['google-sheets-connection'] });
          queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
          onConnected();
          onClose();
        }
      };
    }

    return () => {
      window.removeEventListener('message', handleAuthMessage);
      window.removeEventListener('storage', handleStorageEvent);
      if (bc) bc.close();
    };
  }, [onConnected, onClose, queryClient]);

  if (!isOpen) return null;

  const handleCopyRedirect = () => {
    navigator.clipboard.writeText(redirectUri);
    setCopiedRedirect(true);
    setTimeout(() => setCopiedRedirect(false), 2000);
  };

  const handleSaveOAuthConfig = async () => {
    setOauthError(null);
    if (!clientId.trim()) {
      setOauthError('Please enter your Google Client ID');
      return;
    }

    setIsSavingConfig(true);
    try {
      await api.post('/google-sheets/config', {
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim(),
      });
      await refetchConfig();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setOauthError(err.response?.data?.message || err.message || 'Failed to save credentials');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleClearCredentials = async () => {
    setClientId('');
    setClientSecret('');
    setOauthError(null);
    try {
      await api.post('/google-sheets/config', {
        clientId: '',
        clientSecret: '',
      });
      queryClient.setQueryData(['google-sheets-config'], {
        clientId: '',
        hasClientSecret: false,
        isConfigured: false,
      });
      refetchConfig();
    } catch {
      // ignore
    }
  };

  const handleLaunchGoogleOAuth = async () => {
    setOauthError(null);

    // Save credentials first if entered
    if (clientId.trim()) {
      try {
        await api.post('/google-sheets/config', {
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim(),
        });
      } catch (e) {
        // ignore
      }
    }

    setIsLaunchingOAuth(true);
    try {
      const res = await api.get('/google-sheets/auth-url');
      const data = res.data?.data;

      if (!data?.isConfigured && !data?.authUrl) {
        setOauthError(
          'Please enter your Google Client ID & Client Secret first before signing in.'
        );
        setIsLaunchingOAuth(false);
        return;
      }

      const popup = window.open(data.authUrl, 'GoogleAuthPopup', 'width=540,height=650');
      if (!popup) {
        setOauthError('Popup blocked by browser. Please allow popups for this site.');
        setIsLaunchingOAuth(false);
      }
    } catch (err: any) {
      setOauthError(err.response?.data?.message || err.message || 'Failed to launch Google sign-in');
      setIsLaunchingOAuth(false);
    }
  };

  const handleManualCheckConnection = async () => {
    try {
      const res = await refetchConnection();
      if (res.data?.connected) {
        queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
        onConnected();
        onClose();
      } else {
        setOauthError('Account not connected yet. Please click "Sign in with Google" to authorize.');
      }
    } catch (err: any) {
      setOauthError(err.message || 'Failed to check connection');
    }
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Connect Google Account
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Link your Google account to sync Instagram leads with Google Sheets
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area - Direct Google Cloud App (OAuth) */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Setup Guide Box */}
          <div className="p-3.5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-800/40 text-xs text-blue-950 dark:text-blue-200 space-y-2">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>Google Cloud Console Setup (3 Steps):</span>
            </div>
            <ol className="list-decimal pl-4 space-y-1 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <li>
                Open{' '}
                <a
                  href="https://console.cloud.google.com/apis/credentials"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 dark:text-blue-400 font-bold underline inline-flex items-center gap-0.5"
                >
                  Google Cloud Credentials <ExternalLink className="w-2.5 h-2.5" />
                </a>{' '}
                and enable <strong>Google Sheets API</strong> & <strong>Google Drive API</strong>.
              </li>
              <li>
                Create an <strong>OAuth 2.0 Client ID</strong> (Application type: <em>Web application</em>).
              </li>
              <li>
                Add this exact <strong>Authorized Redirect URI</strong> to your Google Cloud client:
              </li>
            </ol>

            {/* Redirect URI Box with Copy Button */}
            <div className="flex items-center gap-2 p-2 bg-white dark:bg-slate-900 rounded-xl border border-blue-200 dark:border-blue-900 text-xs font-mono">
              <span className="truncate flex-1 text-[11px] text-slate-700 dark:text-slate-300 select-all">
                {redirectUri}
              </span>
              <button
                type="button"
                onClick={handleCopyRedirect}
                className="p-1 px-2 bg-blue-50 dark:bg-blue-950/80 hover:bg-blue-100 text-blue-600 dark:text-blue-400 font-sans font-bold text-[10px] rounded-lg flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
              >
                {copiedRedirect ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span className="text-emerald-600">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Client ID & Secret Inputs */}
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Google Client ID <span className="text-red-500">*</span>
                </label>
                {clientId && (
                  <button
                    type="button"
                    onClick={handleClearCredentials}
                    className="text-[10px] text-slate-400 hover:text-red-500 flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="e.g. 123456789-abcdef.apps.googleusercontent.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Google Client Secret <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder="e.g. GOCSPX-xxxxxxxxxxxxxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          {oauthError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{oauthError}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
            <button
              type="button"
              onClick={handleSaveOAuthConfig}
              disabled={isSavingConfig || !clientId}
              className="w-full sm:w-1/2 py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold text-xs border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isSavingConfig ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : saveSuccess ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>{saveSuccess ? 'Saved!' : 'Save Credentials'}</span>
            </button>

            <button
              type="button"
              onClick={handleLaunchGoogleOAuth}
              disabled={isLaunchingOAuth || !clientId}
              className="w-full sm:w-1/2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isLaunchingOAuth ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="currentColor"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
              )}
              <span>Sign in with Google</span>
            </button>
          </div>

          {/* Already Authorized / Check Status Helper */}
          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={handleManualCheckConnection}
              className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-semibold flex items-center justify-center gap-1 mx-auto cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Already authorized in popup? Click here to verify connection</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
