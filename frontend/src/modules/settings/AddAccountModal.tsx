import React, { useState } from 'react';
import { Instagram, ShieldCheck, Key, HelpCircle, AlertCircle, Sparkles } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { api } from '../../lib/api';

export interface AddAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccountAdded: () => void;
}

export const AddAccountModal: React.FC<AddAccountModalProps> = ({
  isOpen,
  onClose,
  onAccountAdded,
}) => {
  const [accountName, setAccountName] = useState('');
  const [username, setUsername] = useState('');
  const [instagramAccountId, setInstagramAccountId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [facebookPageId, setFacebookPageId] = useState('');
  const [authenticationMethod, setAuthenticationMethod] = useState('manual_token');
  const [webhookVerifyToken, setWebhookVerifyToken] = useState('');
  const [isCustomerApp, setIsCustomerApp] = useState(false);
  const [metaAppId, setMetaAppId] = useState('');
  const [metaAppSecret, setMetaAppSecret] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountName || !username || !instagramAccountId || !accessToken) return;

    setIsLoading(true);
    setError(null);

    try {
      await api.post('/instagram-accounts', {
        accountName: accountName.trim(),
        username: username.trim().replace('@', ''),
        instagramAccountId: instagramAccountId.trim(),
        accessToken: accessToken.trim(),
        facebookPageId: facebookPageId.trim() || undefined,
        authenticationMethod,
        webhookVerifyToken: webhookVerifyToken.trim() || undefined,
        metaAppId: isCustomerApp ? metaAppId.trim() || undefined : undefined,
        metaAppSecret: isCustomerApp ? metaAppSecret.trim() || undefined : undefined,
      });

      onAccountAdded();
      onClose();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          'Connection failed. Please ensure the Instagram Business Account ID and Meta Access Token are valid.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const fillMockTestCredentials = () => {
    setAccountName('Studio Creator Pro');
    setUsername('studio_creator_pro');
    setInstagramAccountId('17841409988221001');
    setAccessToken('mock_access_token_demo_valid_60days');
    setFacebookPageId('109849201991');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Connect Instagram Professional Account"
      description="Connect your Instagram Business or Creator account to start receiving messages and comments."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Security Alert */}
        <div className="p-3 bg-gradient-ig-subtle rounded-xl border border-pink-200/60 dark:border-pink-900/40 text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-charcoal-800 dark:text-slate-200">
            <ShieldCheck className="w-4 h-4 text-brand-pink shrink-0" />
            <span>Zero Plaintext Storage Guarantee</span>
          </div>
          <p className="text-charcoal-500 dark:text-slate-400 text-[11px] leading-relaxed">
            Your Instagram access token will be encrypted using <strong>AES-256-GCM</strong> and stored in your MongoDB Atlas workspace collection. Plaintext tokens are never written to disk or sent to the browser.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Account Display Name"
            type="text"
            required
            placeholder="e.g. My Brand Official"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
          />

          <Input
            label="Instagram Username"
            type="text"
            required
            placeholder="e.g. mybrand"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Instagram Business Account ID"
            type="text"
            required
            placeholder="17841400000000000"
            value={instagramAccountId}
            onChange={(e) => setInstagramAccountId(e.target.value)}
            helperText="From Meta App Dashboard -> Instagram Graph API"
          />

          <Input
            label="Facebook Page ID (Optional)"
            type="text"
            placeholder="1092837465"
            value={facebookPageId}
            onChange={(e) => setFacebookPageId(e.target.value)}
            helperText="Linked Facebook Page ID if applicable"
          />
        </div>

        <Input
          label="Meta User / Page Access Token"
          type="password"
          required
          placeholder="EAAB..."
          value={accessToken}
          onChange={(e) => setAccessToken(e.target.value)}
          helperText="Requires permissions: instagram_basic, instagram_manage_messages, pages_messaging"
        />

        <div className="pt-2 border-t border-charcoal-100 dark:border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={fillMockTestCredentials}
            className="text-xs text-brand-pink font-semibold hover:underline flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Fill Mock Test Credentials</span>
          </button>

          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" size="sm" isLoading={isLoading}>
              Validate & Connect Account
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

