import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Avatar } from '../../components/ui/Avatar';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { User, Lock, CheckCircle2 } from 'lucide-react';

export const ProfileSettings: React.FC = () => {
  const { user, setAuth, accessToken, workspaces, currentWorkspace } = useAuthStore();

  const [name, setName] = useState(user?.name || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const payload: any = { name, avatarUrl };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await api.patch('/settings/profile', payload);
      const updatedUser = res.data?.data;

      if (accessToken && currentWorkspace) {
        setAuth(updatedUser, accessToken, workspaces, currentWorkspace);
      }

      setSuccessMsg('Profile updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <div>
          <CardTitle>Profile Settings</CardTitle>
          <CardDescription>Manage your personal account credentials and display details</CardDescription>
        </div>
      </CardHeader>

      <form onSubmit={handleUpdate} className="space-y-4">
        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center gap-4 py-2">
          <Avatar src={avatarUrl} name={name} size="lg" withGradientRing />
          <div className="flex-1">
            <Input
              label="Avatar Image URL"
              type="url"
              placeholder="https://..."
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
            />
          </div>
        </div>

        <Input
          label="Full Name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          leftIcon={<User className="w-4 h-4" />}
        />

        <Input
          label="Email Address"
          type="email"
          disabled
          value={user?.email || ''}
          helperText="Email is managed at the account registration level."
        />

        <div className="pt-4 border-t border-charcoal-100 dark:border-slate-800 space-y-4">
          <h4 className="text-xs font-bold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" /> Change Password
          </h4>

          <Input
            label="Current Password"
            type="password"
            placeholder="••••••••"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />

          <Input
            label="New Password"
            type="password"
            placeholder="••••••••"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            helperText="Leave empty if you don't wish to change your password."
          />
        </div>

        <div className="flex justify-end pt-3">
          <Button type="submit" variant="primary" size="sm" isLoading={isUpdating}>
            Save Changes
          </Button>
        </div>
      </form>
    </Card>
  );
};

