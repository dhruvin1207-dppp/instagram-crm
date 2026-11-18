import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Instagram, Lock, Mail, ArrowRight, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { getFirstPermittedPath } from '../../lib/permissions';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { api } from '../../lib/api';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await api.post('/auth/login', { email, password });
      const { user, workspaces, currentWorkspace, accessToken } = response.data.data;
      setAuth(user, accessToken, workspaces, currentWorkspace);
      const activeWs = currentWorkspace || workspaces[0];
      const destination = getFirstPermittedPath(activeWs);
      navigate(destination);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const fillDemoCredentials = () => {
    setEmail('demo@instaflow.io');
    setPassword('InstaFlow2026!');
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark flex items-center justify-center p-4 selection:bg-brand-pink/20">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-ig text-white shadow-elevated mb-4">
            <Instagram className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-charcoal-900 dark:text-white">
            Sign in to InstaFlow
          </h1>
          <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-1">
            Multi-Tenant Instagram CRM & Engagement Engine
          </p>
        </div>

        {/* Card */}
        <div className="bg-white dark:bg-slate-900 border border-charcoal-200/80 dark:border-slate-800 rounded-2xl shadow-subtle p-7">
          {error && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              required
              placeholder="you@company.com"
              leftIcon={<Mail className="w-4 h-4" />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-brand-pink hover:underline font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                type="password"
                required
                placeholder="••••••••"
                leftIcon={<Lock className="w-4 h-4" />}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              variant="brand"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign In
            </Button>
          </form>

          {/* Quick Demo Fill Button */}
          <div className="mt-5 pt-5 border-t border-charcoal-100 dark:border-slate-800">
            <button
              type="button"
              onClick={fillDemoCredentials}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-charcoal-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/80 hover:bg-gray-100 dark:hover:bg-slate-800 text-xs font-medium text-charcoal-700 dark:text-slate-300 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-pink" />
              <span>Fill Demo Credentials (demo@instaflow.io)</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-charcoal-500 dark:text-slate-400 mt-6">
          Don't have an account yet?{' '}
          <Link to="/register" className="text-brand-pink font-semibold hover:underline">
            Register here
          </Link>
        </p>
      </div>
    </div>
  );
};

