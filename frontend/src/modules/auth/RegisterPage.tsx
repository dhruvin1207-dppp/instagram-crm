import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Instagram, Lock, Mail, User, Building2, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { api } from '../../lib/api';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await api.post('/auth/register', {
        name,
        email,
        password,
        workspaceName: workspaceName || undefined,
      });

      const { user, workspace, accessToken } = response.data.data;
      setAuth(user, accessToken, [workspace], workspace);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed. Please check inputs.');
    } finally {
      setIsLoading(false);
    }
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
            Create your Workspace
          </h1>
          <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-1">
            Connect Instagram accounts, automate replies, and close deals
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
              label="Full Name"
              type="text"
              required
              placeholder="Alex Rivera"
              leftIcon={<User className="w-4 h-4" />}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <Input
              label="Email Address"
              type="email"
              required
              placeholder="alex@brand.com"
              leftIcon={<Mail className="w-4 h-4" />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Input
              label="Workspace / Agency Name"
              type="text"
              placeholder="e.g. Creator Growth Agency"
              leftIcon={<Building2 className="w-4 h-4" />}
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              helperText="You can connect your Instagram accounts inside this workspace."
            />

            <Input
              label="Password (min 8 characters)"
              type="password"
              required
              placeholder="••••••••"
              leftIcon={<Lock className="w-4 h-4" />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <Button
              type="submit"
              variant="brand"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Get Started Free
            </Button>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-charcoal-500 dark:text-slate-400 mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-brand-pink font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

