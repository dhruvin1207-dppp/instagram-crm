import React from 'react';
import { cn } from '../../lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'brand'
    | 'success'
    | 'warning'
    | 'danger'
    | 'neutral'
    | 'info'
    | 'connected'
    | 'connecting'
    | 'expired'
    | 'error'
    | 'webhook_not_verified';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'default',
  size = 'md',
  dot = false,
  ...props
}) => {
  const variants = {
    default: 'bg-charcoal-100 text-charcoal-700 dark:bg-slate-800 dark:text-slate-300',
    brand: 'bg-brand-50 text-brand-700 border border-brand-100 dark:bg-pink-950/40 dark:text-pink-300',
    success: 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300',
    connected: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300',
    warning: 'bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/40 dark:text-amber-300',
    connecting: 'bg-blue-50 text-blue-700 border border-blue-100 dark:bg-blue-950/40 dark:text-blue-300 animate-pulse',
    danger: 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/40 dark:text-rose-300',
    error: 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300',
    expired: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300',
    webhook_not_verified: 'bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/40 dark:text-amber-300',
    neutral: 'bg-gray-100 text-gray-700 border border-gray-200 dark:bg-slate-800 dark:text-slate-300',
    info: 'bg-sky-50 text-sky-700 border border-sky-100 dark:bg-sky-950/40 dark:text-sky-300',
  };

  const sizes = {
    sm: 'text-[11px] px-2 py-0.5 rounded-md gap-1 font-medium',
    md: 'text-xs px-2.5 py-1 rounded-lg gap-1.5 font-medium',
  };

  const dotColors = {
    default: 'bg-charcoal-400',
    brand: 'bg-brand-pink',
    success: 'bg-emerald-500',
    connected: 'bg-emerald-500',
    warning: 'bg-amber-500',
    connecting: 'bg-blue-500',
    danger: 'bg-rose-500',
    error: 'bg-rose-500',
    expired: 'bg-amber-500',
    webhook_not_verified: 'bg-amber-500',
    neutral: 'bg-gray-400',
    info: 'bg-sky-500',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center tracking-tight leading-none',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotColors[variant])} />}
      {children}
    </span>
  );
};

