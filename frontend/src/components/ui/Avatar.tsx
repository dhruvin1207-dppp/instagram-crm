import React from 'react';
import { cn } from '../../lib/utils';

export interface AvatarProps {
  src?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  withGradientRing?: boolean;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name = 'User',
  size = 'md',
  withGradientRing = false,
  className,
}) => {
  const [hasError, setHasError] = React.useState(false);

  const sizes = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm font-semibold',
    lg: 'w-12 h-12 text-base font-semibold',
    xl: 'w-16 h-16 text-lg font-bold',
  };

  const getInitials = (n: string) => {
    return n
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const avatarContent = (
    <div
      className={cn(
        'relative rounded-full flex items-center justify-center shrink-0 overflow-hidden bg-charcoal-100 dark:bg-slate-800 text-charcoal-700 dark:text-slate-200 select-none border border-charcoal-200/60 dark:border-slate-700',
        sizes[size],
        className
      )}
    >
      {src && !hasError ? (
        <img
          src={src}
          alt={name}
          onError={() => setHasError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );

  if (withGradientRing) {
    return (
      <div className="p-[2px] rounded-full bg-gradient-ig shrink-0 inline-flex items-center justify-center shadow-sm">
        <div className="p-[1.5px] rounded-full bg-white dark:bg-slate-900">
          {avatarContent}
        </div>
      </div>
    );
  }

  return avatarContent;
};

