import React from 'react';
import { cn } from '../../lib/utils';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center p-8 sm:p-12 border border-dashed border-charcoal-200 dark:border-slate-800 rounded-2xl bg-gray-50/50 dark:bg-slate-900/30',
        className
      )}
    >
      {icon && (
        <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-charcoal-200/80 dark:border-slate-700 flex items-center justify-center text-charcoal-400 mb-4 shadow-subtle">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-charcoal-900 dark:text-white mb-1">{title}</h3>
      <p className="text-xs text-charcoal-500 dark:text-slate-400 max-w-sm mb-5 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};

