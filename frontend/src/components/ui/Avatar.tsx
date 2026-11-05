import React, { useState, useEffect, useMemo } from 'react';
import { cn } from '../../lib/utils';

export interface AvatarProps {
  src?: string;
  name?: string;
  username?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  withGradientRing?: boolean;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name = 'User',
  username,
  size = 'md',
  withGradientRing = false,
  className,
}) => {
  // Extract potential clean Instagram username from props or name (e.g. '@dhruvin_1207' or 'dhruvin_1207')
  const cleanUsername = useMemo(() => {
    const raw = username || (name && !name.includes(' ') ? name : '');
    const clean = raw.replace(/^@+/, '').trim();
    if (
      !clean ||
      clean.toLowerCase() === 'user' ||
      clean.toLowerCase() === 'unknown' ||
      clean.startsWith('user_')
    ) {
      return '';
    }
    return clean;
  }, [username, name]);

  // Construct direct Instagram avatar URL candidate
  const directIgUrl = cleanUsername ? `https://unavatar.io/instagram/${cleanUsername}` : undefined;

  // Track active image candidate URL and failure state
  const initialUrl = src || directIgUrl;
  const [activeUrl, setActiveUrl] = useState<string | undefined>(initialUrl);
  const [hasFailedAll, setHasFailedAll] = useState(false);

  useEffect(() => {
    const nextUrl = src || directIgUrl;
    setActiveUrl(nextUrl);
    setHasFailedAll(!nextUrl);
  }, [src, directIgUrl]);

  const handleImageError = () => {
    // If original src failed and we have directIgUrl that is different, try directIgUrl
    if (activeUrl === src && directIgUrl && src !== directIgUrl) {
      setActiveUrl(directIgUrl);
    } else {
      // Both src and direct fallback failed, show styled initials
      setHasFailedAll(true);
    }
  };

  const sizes = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm font-semibold',
    lg: 'w-12 h-12 text-base font-semibold',
    xl: 'w-16 h-16 text-lg font-bold',
    '2xl': 'w-20 h-20 text-xl font-bold',
  };

  const getInitials = (n: string) => {
    const clean = n.replace(/^@+/, '').trim();
    return clean
      .split(/[\s_]+/)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const avatarContent = (
    <div
      className={cn(
        'relative rounded-full aspect-square flex items-center justify-center shrink-0 overflow-hidden bg-charcoal-100 dark:bg-slate-800 text-charcoal-700 dark:text-slate-200 select-none border border-charcoal-200/60 dark:border-slate-700',
        sizes[size],
        !withGradientRing && className
      )}
    >
      {activeUrl && !hasFailedAll ? (
        <img
          src={activeUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={handleImageError}
          className="w-full h-full object-cover rounded-full"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );

  if (withGradientRing) {
    return (
      <div
        className={cn(
          'p-[2.5px] rounded-full aspect-square bg-gradient-ig shrink-0 inline-flex items-center justify-center shadow-sm',
          className
        )}
      >
        <div className="p-[2px] rounded-full aspect-square bg-white dark:bg-slate-900 flex items-center justify-center shrink-0">
          {avatarContent}
        </div>
      </div>
    );
  }

  return avatarContent;
};

