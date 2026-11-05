import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, Key, Lock, CheckCircle2, History } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/utils';

export const SecuritySettings: React.FC = () => {
  const { currentWorkspace } = useAuthStore();

  const { data: auditLogsData, isLoading } = useQuery({
    queryKey: ['audit-logs', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/settings/audit-logs');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const auditLogs = auditLogsData || [];

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Architecture Cards */}
      <Card className="bg-gradient-ig-subtle border-pink-200/60 dark:border-pink-900/40 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-brand-pink shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <h4 className="font-bold text-charcoal-900 dark:text-white">
              AES-256-GCM Multi-User Cryptographic Architecture
            </h4>
            <p className="text-charcoal-600 dark:text-slate-300 leading-relaxed">
              Every Instagram integration token is authenticated and encrypted using server-side keys before writing to MongoDB Atlas. Tokens are never exposed to browser localStorage, URLs, or client-side JavaScript.
            </p>
          </div>
        </div>
      </Card>

      {/* Audit History */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Workspace Audit History</CardTitle>
            <CardDescription>
              Chronological log of workspace security events, account connections, and permissions
            </CardDescription>
          </div>
          <Badge variant="neutral" size="sm">
            {auditLogs.length} events logged
          </Badge>
        </CardHeader>

        <div className="divide-y divide-charcoal-100 dark:divide-slate-800 text-xs">
          {auditLogs.length === 0 ? (
            <div className="py-8 text-center text-charcoal-400">
              No audit logs recorded for this workspace yet.
            </div>
          ) : (
            auditLogs.map((log: any) => (
              <div key={log._id} className="py-3 px-1 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-charcoal-900 dark:text-white font-mono">
                    {log.action}
                  </span>
                  <div className="text-[11px] text-charcoal-400 mt-0.5">
                    Target: {log.resourceType} • by {log.userId?.name || 'System'}
                  </div>
                </div>

                <span className="text-[11px] text-charcoal-400">
                  {formatDateTime(log.createdAt)}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
};

