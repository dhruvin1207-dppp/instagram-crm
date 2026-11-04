import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Mail, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { api } from '../../lib/api';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await api.post('/auth/forgot-password', { email });
      setSubmitted(true);
      if (res.data?.data?.devResetToken) {
        setResetToken(res.data.data.devResetToken);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Request failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-ig text-white shadow-elevated mb-4">
            <Instagram className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-charcoal-900 dark:text-white">
            Reset Password
          </h1>
          <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-1">
            Enter your email and we'll send you recovery instructions
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-charcoal-200/80 dark:border-slate-800 rounded-2xl shadow-subtle p-7">
          {submitted ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm text-charcoal-700 dark:text-slate-300">
                If an account exists with <strong>{email}</strong>, recovery instructions have been sent.
              </p>
              {resetToken && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 rounded-xl text-left">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Development Reset Token:
                  </p>
                  <code className="text-[11px] block break-all text-amber-700 mt-1 select-all">
                    {resetToken}
                  </code>
                  <Link
                    to={`/reset-password?token=${resetToken}`}
                    className="inline-block mt-2 text-xs font-bold text-brand-pink underline"
                  >
                    Click to proceed to password reset →
                  </Link>
                </div>
              )}
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-xs text-brand-pink font-semibold hover:underline mt-4"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {error}
                </div>
              )}
              <Input
                label="Registered Email"
                type="email"
                required
                placeholder="you@company.com"
                leftIcon={<Mail className="w-4 h-4" />}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button
                type="submit"
                variant="brand"
                className="w-full"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Send Reset Link
              </Button>
              <div className="text-center pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-charcoal-500 hover:text-charcoal-800 dark:text-slate-400 dark:hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

