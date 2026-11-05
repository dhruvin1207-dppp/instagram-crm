import React, { useState, useRef, useEffect } from 'react';
import {
  Building2,
  Instagram,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  LogOut,
  User as UserIcon,
  Check,
  Plus,
  HelpCircle,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { useUiStore } from '../../stores/uiStore';
import { Avatar } from '../ui/Avatar';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const { user, workspaces, currentWorkspace, switchWorkspace, logout } = useAuthStore();
  const { accounts, selectedAccountId, selectAccount, fetchAccounts } = useAccountStore();
  const { theme, toggleTheme } = useUiStore();

  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const wsRef = useRef<HTMLDivElement>(null);
  const accRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchAccounts();
  }, [currentWorkspace?.id]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wsRef.current && !wsRef.current.contains(e.target as Node)) setWorkspaceOpen(false);
      if (accRef.current && !accRef.current.contains(e.target as Node)) setAccountOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserMenuOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotificationsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data: notificationsData } = useQuery({
    queryKey: ['notifications', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/settings/notifications');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
    refetchInterval: 20000,
  });

  const unreadNotifs = (notificationsData || []).filter((n: any) => !n.isRead);

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-charcoal-200/80 dark:border-slate-800 flex items-center justify-between px-6 z-20 select-none shrink-0">
      {/* Left Selectors */}
      <div className="flex items-center gap-3">
        {/* Workspace Selector */}
        <div className="relative" ref={wsRef}>
          <button
            onClick={() => setWorkspaceOpen(!workspaceOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-charcoal-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/80 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-xs font-semibold text-charcoal-800 dark:text-slate-200"
          >
            <Building2 className="w-3.5 h-3.5 text-charcoal-500" />
            <span className="max-w-[130px] truncate">{currentWorkspace?.name || 'Workspace'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-charcoal-400" />
          </button>

          {workspaceOpen && (
            <div className="absolute left-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-800 rounded-xl shadow-elevated p-1.5 z-50">
              <div className="px-2.5 py-1.5 text-[10px] font-bold text-charcoal-400 dark:text-slate-500 uppercase tracking-wider">
                Workspaces
              </div>
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  onClick={() => {
                    switchWorkspace(ws);
                    setWorkspaceOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-charcoal-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="truncate">{ws.name}</span>
                  {ws.id === currentWorkspace?.id && (
                    <Check className="w-3.5 h-3.5 text-brand-pink shrink-0" />
                  )}
                </button>
              ))}
              <div className="border-t border-charcoal-100 dark:border-slate-800 my-1" />
              <button
                onClick={() => {
                  setWorkspaceOpen(false);
                  navigate('/settings?tab=workspace');
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-brand-pink hover:bg-pink-50 dark:hover:bg-pink-950/30 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Manage Workspaces</span>
              </button>
            </div>
          )}
        </div>

        {/* Connected Instagram Account Selector */}
        <div className="relative" ref={accRef}>
          <button
            onClick={() => setAccountOpen(!accountOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-charcoal-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/80 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-xs font-semibold text-charcoal-800 dark:text-slate-200"
          >
            <div className="w-3.5 h-3.5 rounded-full bg-gradient-ig flex items-center justify-center text-white">
              <Instagram className="w-2.5 h-2.5" />
            </div>
            <span className="max-w-[140px] truncate">
              {selectedAccountId === 'all'
                ? 'All Accounts'
                : `@${selectedAccount?.username || 'account'}`}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-charcoal-400" />
          </button>

          {accountOpen && (
            <div className="absolute left-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-800 rounded-xl shadow-elevated p-1.5 z-50">
              <div className="px-2.5 py-1.5 text-[10px] font-bold text-charcoal-400 dark:text-slate-500 uppercase tracking-wider">
                Filter by Account
              </div>
              <button
                onClick={() => {
                  selectAccount('all');
                  setAccountOpen(false);
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-charcoal-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span>All Connected Accounts</span>
                {selectedAccountId === 'all' && (
                  <Check className="w-3.5 h-3.5 text-brand-pink shrink-0" />
                )}
              </button>
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  onClick={() => {
                    selectAccount(acc.id);
                    setAccountOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-charcoal-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        acc.connectionStatus === 'connected'
                          ? 'bg-emerald-500'
                          : acc.connectionStatus === 'webhook_not_verified'
                          ? 'bg-amber-500'
                          : acc.connectionStatus === 'connecting'
                          ? 'bg-blue-500 animate-pulse'
                          : 'bg-rose-500'
                      }`}
                    />
                    <span className="truncate">@{acc.username}</span>
                  </div>
                  {acc.id === selectedAccountId && (
                    <Check className="w-3.5 h-3.5 text-brand-pink shrink-0" />
                  )}
                </button>
              ))}
              <div className="border-t border-charcoal-100 dark:border-slate-800 my-1" />
              <button
                onClick={() => {
                  setAccountOpen(false);
                  navigate('/settings?tab=accounts');
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-brand-pink hover:bg-pink-50 dark:hover:bg-pink-950/30 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Connect Instagram Account</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Center Search Bar */}
      <div className="hidden md:flex items-center relative max-w-sm w-full mx-6">
        <Search className="w-4 h-4 text-charcoal-400 absolute left-3.5 pointer-events-none" />
        <input
          type="text"
          placeholder="Search conversations, contacts, messages..."
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const val = (e.target as HTMLInputElement).value;
              if (val) navigate(`/inbox?search=${encodeURIComponent(val)}`);
            }
          }}
          className="w-full bg-gray-50 dark:bg-slate-800/80 border border-charcoal-200 dark:border-slate-700 text-charcoal-800 dark:text-white rounded-xl pl-9 pr-4 py-1.5 text-xs placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink transition-all"
        />
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2">
        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="p-2 rounded-xl text-charcoal-500 hover:text-charcoal-800 hover:bg-gray-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            aria-label="Notifications"
            className="relative p-2 rounded-xl text-charcoal-500 hover:text-charcoal-800 hover:bg-gray-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifs.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-pink animate-pulse" />
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-800 rounded-xl shadow-elevated p-3 z-50">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-charcoal-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-charcoal-900 dark:text-white">
                  Notifications
                </span>
                <span className="text-[10px] text-brand-pink font-bold">
                  {unreadNotifs.length} new
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {(notificationsData || []).length === 0 ? (
                  <p className="text-xs text-charcoal-400 dark:text-slate-500 py-4 text-center">
                    No notifications yet
                  </p>
                ) : (
                  (notificationsData || []).slice(0, 5).map((notif: any) => (
                    <div
                      key={notif._id}
                      className="p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-xs border border-charcoal-100 dark:border-slate-800 hover:border-charcoal-200 transition-all cursor-pointer"
                      onClick={() => {
                        if (notif.link) navigate(notif.link);
                        setNotificationsOpen(false);
                      }}
                    >
                      <p className="font-semibold text-charcoal-900 dark:text-white">{notif.title}</p>
                      <p className="text-charcoal-500 dark:text-slate-400 text-[11px] mt-0.5">
                        {notif.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative ml-1" ref={userRef}>
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2 p-1 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Avatar name={user?.name} src={user?.avatarUrl} size="sm" />
            <ChevronDown className="w-3.5 h-3.5 text-charcoal-400 hidden sm:block" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-800 rounded-xl shadow-elevated p-1.5 z-50">
              <div className="px-3 py-2 border-b border-charcoal-100 dark:border-slate-800 mb-1">
                <p className="text-xs font-semibold text-charcoal-900 dark:text-white truncate">
                  {user?.name}
                </p>
                <p className="text-[11px] text-charcoal-400 dark:text-slate-400 truncate">
                  {user?.email}
                </p>
              </div>

              <button
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/settings?tab=profile');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-charcoal-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>Profile Settings</span>
              </button>

              <button
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate('/settings?tab=webhooks');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-charcoal-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Meta Webhook Health</span>
              </button>

              <div className="border-t border-charcoal-100 dark:border-slate-800 my-1" />

              <button
                onClick={async () => {
                  setUserMenuOpen(false);
                  await logout();
                  navigate('/login');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

