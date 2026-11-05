import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, UserPlus, Trash2, Shield, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { WorkspaceMember, WorkspaceRole } from '../../types';

export const TeamSettings: React.FC = () => {
  const queryClient = useQueryClient();
  const { currentWorkspace, user } = useAuthStore();

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('member');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const { data: membersData, isLoading } = useQuery({
    queryKey: ['workspace-members', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get(`/workspaces/${currentWorkspace?.id}/members`);
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const members: WorkspaceMember[] = membersData || [];

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail || isInviting) return;

    setIsInviting(true);
    setInviteError(null);

    try {
      await api.post(`/workspaces/${currentWorkspace?.id}/members`, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
      setInviteModalOpen(false);
      setInviteEmail('');
    } catch (err: any) {
      setInviteError(err.response?.data?.message || 'Failed to add member.');
    } finally {
      setIsInviting(false);
    }
  };

  const handleRemove = async (memberId: string, name: string) => {
    if (!window.confirm(`Remove ${name} from this workspace?`)) return;

    try {
      await api.delete(`/workspaces/${currentWorkspace?.id}/members/${memberId}`);
      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to remove member.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Team Members & Permissions</CardTitle>
            <CardDescription>
              Manage role-based access control (RBAC) and team collaboration
            </CardDescription>
          </div>
          <Button
            variant="brand"
            size="sm"
            onClick={() => setInviteModalOpen(true)}
            leftIcon={<UserPlus className="w-4 h-4" />}
          >
            Add Team Member
          </Button>
        </CardHeader>

        <div className="divide-y divide-charcoal-100 dark:divide-slate-800">
          {members.map((m) => {
            const isSelf = m.userId === user?.id;
            return (
              <div key={m.id} className="py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar src={m.avatarUrl} name={m.name} size="md" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-charcoal-900 dark:text-white">
                        {m.name}
                      </span>
                      {isSelf && (
                        <span className="text-[10px] bg-charcoal-100 dark:bg-slate-800 text-charcoal-500 px-1.5 py-0.2 rounded font-semibold">
                          You
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-charcoal-500 dark:text-slate-400">{m.email}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Badge
                    variant={m.role === 'owner' ? 'brand' : m.role === 'admin' ? 'info' : 'neutral'}
                    size="sm"
                  >
                    {m.role}
                  </Badge>

                  {m.role !== 'owner' && !isSelf && (
                    <button
                      onClick={() => handleRemove(m.id, m.name)}
                      className="p-1.5 text-charcoal-400 hover:text-rose-600 transition-colors"
                      title="Remove member"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Add Member Modal */}
      <Modal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Add Team Member"
        description="Grant access to this workspace and connected Instagram accounts."
      >
        <form onSubmit={handleInvite} className="space-y-4">
          {inviteError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {inviteError}
            </div>
          )}

          <Input
            label="Member Registered Email"
            type="email"
            required
            placeholder="colleague@brand.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
          />

          <Select
            label="Workspace Role"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
            options={[
              { value: 'admin', label: 'Admin (Full access to settings, accounts & team)' },
              { value: 'member', label: 'Member (Can chat with leads, view contacts & automations)' },
              { value: 'viewer', label: 'Viewer (Read-only access to conversations & metrics)' },
            ]}
          />

          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" size="sm" onClick={() => setInviteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" size="sm" isLoading={isInviting}>
              Add to Workspace
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

