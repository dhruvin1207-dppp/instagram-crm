import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  User,
  Instagram,
  Webhook,
  Building2,
  Users,
  Shield,
  Layers,
  Key,
} from 'lucide-react';
import { Tabs } from '../../components/ui/Tabs';
import { ProfileSettings } from './ProfileSettings';
import { InstagramAccountsSettings } from './InstagramAccountsSettings';
import { MetaWebhooksSettings } from './MetaWebhooksSettings';
import { WorkspaceSettings } from './WorkspaceSettings';
import { TeamSettings } from './TeamSettings';
import { SecuritySettings } from './SecuritySettings';
import { ApiKeysSettings } from './ApiKeysSettings';

export const SettingsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'accounts';
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const tabFromUrl = searchParams.get('tab');
    if (tabFromUrl && tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
  }, [searchParams]);

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const tabs = [
    { id: 'accounts', label: 'Instagram Accounts', icon: <Instagram className="w-3.5 h-3.5" /> },
    { id: 'webhooks', label: 'Meta Webhooks', icon: <Webhook className="w-3.5 h-3.5" /> },
    { id: 'api-keys', label: 'API Keys & Webhooks', icon: <Key className="w-3.5 h-3.5" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'workspace', label: 'Workspace', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'team', label: 'Team Members', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'security', label: 'Security & Audit', icon: <Shield className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-charcoal-200/60 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-charcoal-900 dark:text-white tracking-tight">
            Settings & Configurations
          </h1>
          <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-0.5">
            Configure Instagram connections, Meta Webhook tokens, team access, and tenant preferences.
          </p>
        </div>

        <Tabs tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />
      </div>

      {/* Active Tab Content */}
      <div className="pt-2">
        {activeTab === 'accounts' && <InstagramAccountsSettings />}
        {activeTab === 'webhooks' && <MetaWebhooksSettings />}
        {activeTab === 'api-keys' && <ApiKeysSettings />}
        {activeTab === 'profile' && <ProfileSettings />}
        {activeTab === 'workspace' && <WorkspaceSettings />}
        {activeTab === 'team' && <TeamSettings />}
        {activeTab === 'security' && <SecuritySettings />}
      </div>
    </div>
  );
};

