import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  UserPlus,
  Trash2,
  Shield,
  Key,
  Copy,
  Check,
  Eye,
  EyeOff,
  CheckCircle2,
  Lock,
  Layers,
  Sparkles,
  LayoutDashboard,
  MessageSquare,
  HeartHandshake,
  Workflow,
  Megaphone,
  BarChart3,
  Settings as SettingsIcon,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { WorkspaceMember, WorkspaceRole, ALL_MODULE_PERMISSIONS } from '../../types';
import { getDefaultPermissionsForRole } from '../../lib/permissions';

const PERMISSION_ICONS: Record<string, React.ElementType> = {
  overview: LayoutDashboard,
  inbox: MessageSquare,
  contacts: Users,
  engagement: HeartHandshake,
  automation: Workflow,
  ads_responses: Megaphone,
  analytics: BarChart3,
  settings: SettingsIcon,
};

export const TeamSettings: React.FC = () => {
  const queryClient = useQueryClient();
  const { currentWorkspace, user } = useAuthStore();

  // Add Member Modal State
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberRole, setMemberRole] = useState<WorkspaceRole>('member');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(
    getDefaultPermissionsForRole('member')
  );
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Success Created Modal
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    email: string;
    password?: string;
    permissions: string[];
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Edit Permissions Modal
  const [editMember, setEditMember] = useState<WorkspaceMember | null>(null);
  const [editRole, setEditRole] = useState<WorkspaceRole>('member');
  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Reset Password Modal
  const [resetMember, setResetMember] = useState<WorkspaceMember | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);

  const { data: membersData, isLoading } = useQuery({
    queryKey: ['workspace-members', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get(`/workspaces/${currentWorkspace?.id}/members`);
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const members: WorkspaceMember[] = membersData || [];

  const handleRoleChange = (newRole: WorkspaceRole) => {
    setMemberRole(newRole);
    setSelectedPermissions(getDefaultPermissionsForRole(newRole));
  };

  const handleEditRoleChange = (newRole: WorkspaceRole) => {
    setEditRole(newRole);
    setEditPermissions(getDefaultPermissionsForRole(newRole));
  };

  const togglePermission = (permId: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(permId) ? prev.filter((p) => p !== permId) : [...prev, permId]
    );
  };

  const toggleEditPermission = (permId: string) => {
    setEditPermissions((prev) =>
      prev.includes(permId) ? prev.filter((p) => p !== permId) : [...prev, permId]
    );
  };

  const selectAllPermissions = () => {
    setSelectedPermissions(ALL_MODULE_PERMISSIONS.map((p) => p.id));
  };

  const clearAllPermissions = () => {
    setSelectedPermissions([]);
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
    let res = '';
    for (let i = 0; i < 10; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setMemberPassword(res);
    setShowPassword(true);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberEmail.trim() || isSubmitting) return;

    if (!memberPassword || memberPassword.trim().length < 6) {
      setSubmitError('Password must be at least 6 characters long.');
      return;
    }

    if (selectedPermissions.length === 0) {
      setSubmitError('Please assign at least one permission module for this member.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await api.post(`/workspaces/${currentWorkspace?.id}/members`, {
        name: memberName.trim() || memberEmail.trim().split('@')[0],
        email: memberEmail.trim(),
        password: memberPassword.trim(),
        role: memberRole,
        permissions: selectedPermissions,
      });

      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });

      // Save credentials for the confirmation popup
      setCreatedCredentials({
        name: memberName.trim() || memberEmail.trim().split('@')[0],
        email: memberEmail.trim(),
        password: memberPassword.trim(),
        permissions: selectedPermissions,
      });

      setAddModalOpen(false);
      setMemberName('');
      setMemberEmail('');
      setMemberPassword('');
      setMemberRole('member');
      setSelectedPermissions(getDefaultPermissionsForRole('member'));
    } catch (err: any) {
      setSubmitError(err.response?.data?.message || 'Failed to add team member.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditPermissionsModal = (m: WorkspaceMember) => {
    setEditMember(m);
    setEditRole(m.role);
    setEditPermissions(
      m.permissions && m.permissions.length > 0
        ? m.permissions
        : getDefaultPermissionsForRole(m.role)
    );
    setEditError(null);
  };

  const handleSaveEditPermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMember || isSavingEdit) return;

    if (editPermissions.length === 0) {
      setEditError('Please select at least one permission module.');
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);

    try {
      await api.patch(`/workspaces/${currentWorkspace?.id}/members/${editMember.id}`, {
        role: editRole,
        permissions: editPermissions,
      });

      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
      setEditMember(null);
    } catch (err: any) {
      setEditError(err.response?.data?.message || 'Failed to update member permissions.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const openResetPasswordModal = (m: WorkspaceMember) => {
    setResetMember(m);
    setNewPassword('');
    setResetError(null);
    setResetSuccessMessage(null);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetMember || isResetting) return;

    if (!newPassword || newPassword.trim().length < 6) {
      setResetError('New password must be at least 6 characters long.');
      return;
    }

    setIsResetting(true);
    setResetError(null);
    setResetSuccessMessage(null);

    try {
      await api.patch(`/workspaces/${currentWorkspace?.id}/members/${resetMember.id}`, {
        password: newPassword.trim(),
      });

      setResetSuccessMessage(`Password updated successfully! Share the new password with ${resetMember.name}.`);
    } catch (err: any) {
      setResetError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleRemove = async (memberId: string, name: string) => {
    if (!window.confirm(`Remove ${name} from this workspace? They will no longer be able to log into this workspace.`)) return;

    try {
      await api.delete(`/workspaces/${currentWorkspace?.id}/members/${memberId}`);
      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to remove member.');
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Team Members & Granular Access Control</CardTitle>
            <CardDescription>
              Add team members directly with custom ID/Password and assign exact module permissions.
            </CardDescription>
          </div>
          <Button
            variant="brand"
            size="sm"
            onClick={() => setAddModalOpen(true)}
            leftIcon={<UserPlus className="w-4 h-4" />}
          >
            Add Team Member
          </Button>
        </CardHeader>

        <div className="divide-y divide-charcoal-100 dark:divide-slate-800">
          {members.map((m) => {
            const isSelf = m.userId === user?.id;
            const isOwner = m.role === 'owner';
            const perms = m.permissions || getDefaultPermissionsForRole(m.role);
            const isFullAccess = isOwner || m.role === 'admin' || perms.length === ALL_MODULE_PERMISSIONS.length;

            return (
              <div key={m.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <Avatar src={m.avatarUrl} name={m.name} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-charcoal-900 dark:text-white truncate">
                        {m.name}
                      </span>
                      {isSelf && (
                        <span className="text-[10px] bg-charcoal-100 dark:bg-slate-800 text-charcoal-600 dark:text-slate-300 px-1.5 py-0.5 rounded font-semibold">
                          You
                        </span>
                      )}
                      <Badge
                        variant={m.role === 'owner' ? 'brand' : m.role === 'admin' ? 'info' : 'neutral'}
                        size="sm"
                      >
                        {m.role}
                      </Badge>
                    </div>
                    <span className="text-xs text-charcoal-500 dark:text-slate-400 block truncate mt-0.5">
                      {m.email}
                    </span>

                    {/* Permissions Badges */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {isFullAccess ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 px-2 py-0.5 rounded-md">
                          <CheckCircle2 className="w-3 h-3" /> Full Access (All 8 Modules)
                        </span>
                      ) : (
                        perms.map((pId) => {
                          const Icon = PERMISSION_ICONS[pId] || Layers;
                          const meta = ALL_MODULE_PERMISSIONS.find((x) => x.id === pId);
                          return (
                            <span
                              key={pId}
                              className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded"
                              title={meta?.description}
                            >
                              <Icon className="w-2.5 h-2.5 text-brand-pink" />
                              {meta?.label || pId}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                {!isOwner && (
                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditPermissionsModal(m)}
                      leftIcon={<Shield className="w-3.5 h-3.5" />}
                    >
                      Permissions
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openResetPasswordModal(m)}
                      leftIcon={<Key className="w-3.5 h-3.5" />}
                    >
                      Set Password
                    </Button>
                    {!isSelf && (
                      <button
                        onClick={() => handleRemove(m.id, m.name)}
                        className="p-2 text-charcoal-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                        title="Remove member"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* 1. Add Member Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Team Member"
        description="Set up login credentials and select exactly which modules this member can access."
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          {submitError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Full Name"
              type="text"
              required
              placeholder="e.g. Sarah Agent"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
            />
            <Input
              label="Login ID / Email"
              type="email"
              required
              placeholder="sarah@company.com"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider">
                Password
              </label>
              <button
                type="button"
                onClick={generateRandomPassword}
                className="text-xs text-brand-pink hover:underline font-medium flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> Generate Password
              </button>
            </div>
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Minimum 6 characters"
                value={memberPassword}
                onChange={(e) => setMemberPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-400 hover:text-charcoal-700"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-charcoal-400 dark:text-slate-500 mt-1">
              The team member can immediately log in with this ID & Password (no registration email required).
            </p>
          </div>

          <Select
            label="Workspace Role"
            value={memberRole}
            onChange={(e) => handleRoleChange(e.target.value as WorkspaceRole)}
            options={[
              { value: 'member', label: 'Member (Operational team member with custom permissions)' },
              { value: 'viewer', label: 'Viewer (Read-only access with custom permissions)' },
              { value: 'admin', label: 'Admin (Full access to settings, accounts & team)' },
            ]}
          />

          {/* Module Permissions Checkbox Grid */}
          <div className="pt-2 border-t border-charcoal-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="text-xs font-bold text-charcoal-900 dark:text-white uppercase tracking-wider">
                  Permitted Modules ({selectedPermissions.length}/{ALL_MODULE_PERMISSIONS.length})
                </span>
                <p className="text-[11px] text-charcoal-500 dark:text-slate-400">
                  When this user logs in, their sidebar will ONLY display the modules checked below.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllPermissions}
                  className="text-xs text-brand-pink hover:underline font-semibold"
                >
                  Select All
                </button>
                <span className="text-charcoal-300">|</span>
                <button
                  type="button"
                  onClick={clearAllPermissions}
                  className="text-xs text-charcoal-400 hover:text-charcoal-700 hover:underline font-medium"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1">
              {ALL_MODULE_PERMISSIONS.map((perm) => {
                const Icon = PERMISSION_ICONS[perm.id] || Layers;
                const isChecked = selectedPermissions.includes(perm.id);

                return (
                  <label
                    key={perm.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer ${
                      isChecked
                        ? 'border-brand-pink/50 bg-brand-50/40 dark:bg-pink-950/20'
                        : 'border-charcoal-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => togglePermission(perm.id)}
                      className="mt-0.5 rounded text-brand-pink focus:ring-brand-pink"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-bold text-xs text-charcoal-900 dark:text-white">
                        <Icon className="w-3.5 h-3.5 text-brand-pink shrink-0" />
                        <span>{perm.label}</span>
                      </div>
                      <p className="text-[10px] text-charcoal-500 dark:text-slate-400 leading-snug mt-0.5">
                        {perm.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-charcoal-100 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" size="sm" isLoading={isSubmitting}>
              Create & Add Member
            </Button>
          </div>
        </form>
      </Modal>

      {/* 2. Success Credentials Modal */}
      {createdCredentials && (
        <Modal
          isOpen={Boolean(createdCredentials)}
          onClose={() => setCreatedCredentials(null)}
          title="Team Member Created Successfully! 🎉"
          description="Copy these login credentials and send them to your team member."
        >
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 uppercase">
                    Login ID / Email
                  </span>
                  <p className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                    {createdCredentials.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(createdCredentials.email, 'email')}
                  className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors"
                  title="Copy Email"
                >
                  {copiedKey === 'email' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-emerald-200/60 dark:border-emerald-900/40">
                <div>
                  <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 uppercase">
                    Password
                  </span>
                  <p className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                    {createdCredentials.password}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(createdCredentials.password || '', 'password')}
                  className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors"
                  title="Copy Password"
                >
                  {copiedKey === 'password' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <span className="text-xs font-bold text-charcoal-800 dark:text-slate-200 block mb-1">
                Assigned Modules:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {createdCredentials.permissions.map((pId) => {
                  const meta = ALL_MODULE_PERMISSIONS.find((x) => x.id === pId);
                  return (
                    <span
                      key={pId}
                      className="text-[11px] font-medium bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-charcoal-700 dark:text-slate-300"
                    >
                      ✓ {meta?.label || pId}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="brand"
                size="sm"
                onClick={() => {
                  const credsText = `InstaFlow CRM Login Credentials:\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.password}\nLogin URL: ${window.location.origin}/login`;
                  copyToClipboard(credsText, 'all');
                }}
                leftIcon={copiedKey === 'all' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              >
                {copiedKey === 'all' ? 'Copied Both!' : 'Copy All Credentials'}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setCreatedCredentials(null)}>
                Done
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 3. Edit Permissions Modal */}
      {editMember && (
        <Modal
          isOpen={Boolean(editMember)}
          onClose={() => setEditMember(null)}
          title={`Edit Permissions: ${editMember.name}`}
          description="Adjust role and fine-tune module access."
        >
          <form onSubmit={handleSaveEditPermissions} className="space-y-4">
            {editError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {editError}
              </div>
            )}

            <Select
              label="Workspace Role"
              value={editRole}
              onChange={(e) => handleEditRoleChange(e.target.value as WorkspaceRole)}
              options={[
                { value: 'member', label: 'Member (Custom module access)' },
                { value: 'viewer', label: 'Viewer (Read-only access)' },
                { value: 'admin', label: 'Admin (Full access to all modules & team)' },
              ]}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-charcoal-900 dark:text-white uppercase tracking-wider">
                  Permitted Modules ({editPermissions.length}/{ALL_MODULE_PERMISSIONS.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditPermissions(ALL_MODULE_PERMISSIONS.map((p) => p.id))}
                    className="text-xs text-brand-pink hover:underline font-semibold"
                  >
                    Select All
                  </button>
                  <span className="text-charcoal-300">|</span>
                  <button
                    type="button"
                    onClick={() => setEditPermissions([])}
                    className="text-xs text-charcoal-400 hover:text-charcoal-700 hover:underline font-medium"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-1">
                {ALL_MODULE_PERMISSIONS.map((perm) => {
                  const Icon = PERMISSION_ICONS[perm.id] || Layers;
                  const isChecked = editPermissions.includes(perm.id);

                  return (
                    <label
                      key={perm.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer ${
                        isChecked
                          ? 'border-brand-pink/50 bg-brand-50/40 dark:bg-pink-950/20'
                          : 'border-charcoal-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleEditPermission(perm.id)}
                        className="mt-0.5 rounded text-brand-pink focus:ring-brand-pink"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-bold text-xs text-charcoal-900 dark:text-white">
                          <Icon className="w-3.5 h-3.5 text-brand-pink shrink-0" />
                          <span>{perm.label}</span>
                        </div>
                        <p className="text-[10px] text-charcoal-500 dark:text-slate-400 leading-snug mt-0.5">
                          {perm.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-charcoal-100 dark:border-slate-800">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditMember(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="brand" size="sm" isLoading={isSavingEdit}>
                Save Permissions
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 4. Reset Password Modal */}
      {resetMember && (
        <Modal
          isOpen={Boolean(resetMember)}
          onClose={() => setResetMember(null)}
          title={`Set Password: ${resetMember.name}`}
          description={`Directly change the login password for ${resetMember.email}.`}
        >
          <form onSubmit={handleResetPassword} className="space-y-4">
            {resetError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {resetError}
              </div>
            )}
            {resetSuccessMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
                ✓ {resetSuccessMessage}
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider block mb-1">
                New Password
              </label>
              <div className="relative">
                <Input
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter new password (min 6 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword(!showResetPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-400 hover:text-charcoal-700"
                >
                  {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-charcoal-100 dark:border-slate-800">
              <Button type="button" variant="outline" size="sm" onClick={() => setResetMember(null)}>
                Close
              </Button>
              <Button type="submit" variant="brand" size="sm" isLoading={isResetting}>
                Update Password
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
