import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Switch } from '../../components/ui/Switch';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { CheckCircle2 } from 'lucide-react';

export const WorkspaceSettings: React.FC = () => {
  const { currentWorkspace, switchWorkspace } = useAuthStore();

  const [name, setName] = useState(currentWorkspace?.name || '');
  const [timezone, setTimezone] = useState(currentWorkspace?.timezone || 'UTC');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    currentWorkspace?.settings?.notificationsEnabled ?? true
  );
  const [autoAssign, setAutoAssign] = useState(
    currentWorkspace?.settings?.autoAssignConversations ?? false
  );
  const [isUpdating, setIsUpdating] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace) return;
    setIsUpdating(true);
    setSuccess(false);

    try {
      const res = await api.patch(`/workspaces/${currentWorkspace.id}`, {
        name,
        timezone,
        settings: {
          notificationsEnabled,
          autoAssignConversations: autoAssign,
        },
      });

      switchWorkspace(res.data?.data);
      setSuccess(true);
    } catch (err) {
      console.error('Failed to update workspace:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <div>
          <CardTitle>Workspace Preferences</CardTitle>
          <CardDescription>Configure workspace details, timezone, and operational rules</CardDescription>
        </div>
      </CardHeader>

      <form onSubmit={handleSave} className="space-y-4">
        {success && (
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Workspace updated successfully!</span>
          </div>
        )}

        <Input
          label="Workspace Name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <Input
          label="Workspace Slug / Identifier"
          type="text"
          disabled
          value={currentWorkspace?.slug || ''}
          helperText="Unique tenant identifier for data isolation."
        />

        <Select
          label="Workspace Timezone"
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          options={[
            { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
            { value: 'America/New_York', label: 'Eastern Time (US & Canada)' },
            { value: 'America/Los_Angeles', label: 'Pacific Time (US & Canada)' },
            { value: 'Europe/London', label: 'London / GMT' },
            { value: 'Asia/Kolkata', label: 'India Standard Time (IST)' },
          ]}
        />

        <div className="pt-3 border-t border-charcoal-100 dark:border-slate-800 space-y-3">
          <Switch
            label="In-App Notifications"
            description="Receive immediate alerts on new Instagram messages and comments"
            checked={notificationsEnabled}
            onChange={setNotificationsEnabled}
          />

          <Switch
            label="Auto-Assign New Conversations"
            description="Automatically assign incoming leads to available team members"
            checked={autoAssign}
            onChange={setAutoAssign}
          />
        </div>

        <div className="flex justify-end pt-3">
          <Button type="submit" variant="primary" size="sm" isLoading={isUpdating}>
            Save Preferences
          </Button>
        </div>
      </form>
    </Card>
  );
};

