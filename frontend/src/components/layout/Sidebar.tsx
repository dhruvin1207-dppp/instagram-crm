import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  HeartHandshake,
  Workflow,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Instagram,
  Sparkles,
  Megaphone,
} from 'lucide-react';
import { useUiStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { cn } from '../../lib/utils';
import { hasPermission } from '../../lib/permissions';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const Sidebar: React.FC = () => {
  const { sidebarCollapsed, toggleSidebar } = useUiStore();
  const { currentWorkspace } = useAuthStore();

  // Fetch summary for unread indicator
  const { data: summaryData } = useQuery({
    queryKey: ['dashboard-summary', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/dashboard/summary');
      return res.data?.data;
    },
    enabled: Boolean(currentWorkspace?.id),
    refetchInterval: 15000,
  });

  const unreadMessagesCount = summaryData?.unreadConversations || 0;

  // Fetch Ads Responses pending count
  const { data: adsStatsData } = useQuery({
    queryKey: ['ads-responses-stats', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/instagram/ads-responses/stats');
      return res.data?.data;
    },
    enabled: Boolean(currentWorkspace?.id),
    refetchInterval: 20000,
  });

  const pendingAdsCount = adsStatsData?.pendingReplies || 0;

  const navItems = [
    { id: 'overview', label: 'Overview', to: '/', icon: LayoutDashboard },
    { id: 'inbox', label: 'Inbox', to: '/inbox', icon: MessageSquare, badge: unreadMessagesCount },
    { id: 'contacts', label: 'Contacts', to: '/contacts', icon: Users },
    { id: 'engagement', label: 'Engagement', to: '/engagement', icon: HeartHandshake },
    { id: 'automation', label: 'Automation', to: '/automation', icon: Workflow },
    { id: 'ads_responses', label: 'Ads Responses', to: '/ads-responses', icon: Megaphone, badge: pendingAdsCount },
    { id: 'analytics', label: 'Analytics', to: '/analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', to: '/settings', icon: Settings },
  ];

  const visibleNavItems = navItems.filter((item) => hasPermission(currentWorkspace, item.id));

  return (
    <aside
      className={cn(
        'relative flex flex-col bg-white dark:bg-slate-900 border-r border-charcoal-200/80 dark:border-slate-800 transition-all duration-300 z-30 select-none shrink-0',
        sidebarCollapsed ? 'w-20' : 'w-64'
      )}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-charcoal-100 dark:border-slate-800">
        <NavLink to="/" className="flex items-center gap-3 overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-gradient-ig flex items-center justify-center text-white shrink-0 shadow-sm">
            <Instagram className="w-5 h-5" />
          </div>
          {!sidebarCollapsed && (
            <div className="flex flex-col truncate">
              <span className="font-bold text-charcoal-900 dark:text-white tracking-tight leading-none text-base flex items-center gap-1.5">
                InstaFlow
                <span className="text-[10px] uppercase font-bold tracking-widest text-brand-pink bg-brand-50 dark:bg-pink-950/40 px-1.5 py-0.5 rounded">
                  CRM
                </span>
              </span>
              <span className="text-[11px] text-charcoal-400 dark:text-slate-500 font-medium truncate mt-0.5">
                Multi-User SaaS
              </span>
            </div>
          )}
        </NavLink>

        {/* Collapse Button */}
        <button
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-1.5 rounded-lg text-charcoal-400 hover:text-charcoal-700 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
        >
          {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group relative',
                  isActive
                    ? 'bg-charcoal-900 text-white shadow-sm dark:bg-white dark:text-charcoal-900'
                    : 'text-charcoal-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800/60 hover:text-charcoal-900 dark:hover:text-white'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'w-5 h-5 shrink-0 transition-transform group-hover:scale-105',
                      isActive
                        ? 'text-white dark:text-charcoal-900'
                        : 'text-charcoal-400 group-hover:text-charcoal-700 dark:text-slate-400 dark:group-hover:text-white'
                    )}
                  />

                  {!sidebarCollapsed && (
                    <span className="flex-1 truncate tracking-tight">{item.label}</span>
                  )}

                  {/* Badge */}
                  {Boolean(item.badge && item.badge > 0) && (
                    <span
                      className={cn(
                        'px-2 py-0.5 text-xs font-bold rounded-full',
                        isActive
                          ? 'bg-brand-pink text-white'
                          : 'bg-brand-pink/10 text-brand-pink dark:bg-brand-pink/20',
                        sidebarCollapsed && 'absolute right-2 top-2 w-2 h-2 p-0 text-[0px]'
                      )}
                    >
                      {!sidebarCollapsed ? item.badge : ''}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Meta API Status Badge */}
      {!sidebarCollapsed && (
        <div className="p-3 mx-3 mb-4 rounded-xl bg-gradient-ig-subtle border border-pink-200/50 dark:border-pink-900/40">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-3.5 h-3.5 text-brand-pink shrink-0" />
            <span className="text-[11px] font-bold text-charcoal-800 dark:text-slate-200 uppercase tracking-wider">
              Meta Graph v26.0
            </span>
          </div>
          <p className="text-[11px] text-charcoal-500 dark:text-slate-400 leading-snug">
            {/* Multi-Tenant AES-256 encrypted credential architecture. */}
          </p>
        </div>
      )}
    </aside>
  );
};

