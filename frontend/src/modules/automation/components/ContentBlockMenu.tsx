import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignLeft,
  Image as ImageIcon,
  FileText,
  Clock,
  FormInput,
  MoreHorizontal,
  Volume2,
  Video,
  CreditCard,
  Layers,
  CloudUpload,
  ChevronRight,
} from 'lucide-react';
import { ContentBlockType } from '../types';

export interface ContentBlockOption {
  type: ContentBlockType;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  isMore?: boolean;
  upgradeBadge?: boolean;
}

export const MAIN_BLOCK_OPTIONS: ContentBlockOption[] = [
  {
    type: 'text',
    title: 'Text',
    description: 'Add simple text and buttons',
    icon: AlignLeft,
  },
  {
    type: 'image',
    title: 'Image',
    description: 'Boost engagement with visuals',
    icon: ImageIcon,
  },
  {
    type: 'pdf',
    title: 'PDF',
    description: 'Add PDF files to your message',
    icon: FileText,
  },
  {
    type: 'delay',
    title: 'Delay',
    description: 'Wait a few seconds in between texts',
    icon: Clock,
  },
  {
    type: 'data_collection',
    title: 'Data Collection',
    description: 'Collect emails, phones and more',
    icon: FormInput,
  },
];

export const MORE_BLOCK_OPTIONS: ContentBlockOption[] = [
  {
    type: 'audio',
    title: 'Audio',
    description: 'Send voice snippets in chat',
    icon: Volume2,
  },
  {
    type: 'video',
    title: 'Video',
    description: 'Share video in chat',
    icon: Video,
  },
  {
    type: 'card',
    title: 'Card',
    description: 'Add images with buttons',
    icon: CreditCard,
  },
  {
    type: 'gallery',
    title: 'Gallery',
    description: 'Add up to 10 images with buttons',
    icon: Layers,
    upgradeBadge: true,
  },
  {
    type: 'dynamic',
    title: 'Dynamic',
    description: 'Request content from server',
    icon: CloudUpload,
  },
];

interface ContentBlockMenuProps {
  isOpen: boolean;
  onSelectBlock: (type: ContentBlockType) => void;
  onClose?: () => void;
  anchorPosition?: { top: number; left: number } | null;
  mode?: 'floating' | 'embedded';
}

export const ContentBlockMenu: React.FC<ContentBlockMenuProps> = ({
  isOpen,
  onSelectBlock,
  onClose,
  anchorPosition,
  mode = 'floating',
}) => {
  const [moreSubmenuOpen, setMoreSubmenuOpen] = useState(false);
  const [submenuPos, setSubmenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const menuRef = useRef<HTMLDivElement>(null);
  const moreItemRef = useRef<HTMLDivElement>(null);
  const submenuPortalRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close when clicking outside in floating mode
  useEffect(() => {
    if (mode !== 'floating' || !isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        submenuPortalRef.current &&
        !submenuPortalRef.current.contains(target)
      ) {
        if (onClose) onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [mode, isOpen, onClose]);

  // Close More submenu on outside click
  useEffect(() => {
    if (!moreSubmenuOpen) return;

    const handleOutsideSubmenu = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        moreItemRef.current &&
        !moreItemRef.current.contains(target) &&
        submenuPortalRef.current &&
        !submenuPortalRef.current.contains(target)
      ) {
        setMoreSubmenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideSubmenu);
    return () => document.removeEventListener('mousedown', handleOutsideSubmenu);
  }, [moreSubmenuOpen]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const updateSubmenuPosition = () => {
    if (moreItemRef.current) {
      const rect = moreItemRef.current.getBoundingClientRect();
      let left = rect.right + 8;
      let top = rect.top;

      // Prevent overflow on right screen edge
      if (left + 260 > window.innerWidth) {
        left = Math.max(16, rect.left - 268);
      }
      // Prevent overflow on bottom screen edge
      if (top + 300 > window.innerHeight) {
        top = Math.max(16, window.innerHeight - 310);
      }

      setSubmenuPos({ top, left });
    }
  };

  const handleMoreMouseEnter = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    updateSubmenuPosition();
    setMoreSubmenuOpen(true);
  };

  const handleMoreMouseLeave = () => {
    closeTimerRef.current = setTimeout(() => {
      setMoreSubmenuOpen(false);
    }, 280);
  };

  const handleSubmenuMouseEnter = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleSubmenuMouseLeave = () => {
    closeTimerRef.current = setTimeout(() => {
      setMoreSubmenuOpen(false);
    }, 280);
  };

  const handleMoreClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    updateSubmenuPosition();
    setMoreSubmenuOpen((prev) => !prev);
  };

  const handleSelect = (type: ContentBlockType) => {
    onSelectBlock(type);
    setMoreSubmenuOpen(false);
    if (onClose) onClose();
  };

  const renderCard = (opt: ContentBlockOption, onClick?: () => void) => {
    const IconComponent = opt.icon;
    return (
      <button
        key={opt.type}
        type="button"
        onClick={onClick || (() => handleSelect(opt.type))}
        className="w-full text-left p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-white dark:bg-slate-800 hover:bg-slate-50/90 dark:hover:bg-slate-750 transition-all cursor-pointer group flex items-start gap-2.5 shadow-2xs hover:shadow-xs active:scale-[0.99]"
      >
        <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 mt-0.5 transition-colors">
          <IconComponent className="w-3.5 h-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {opt.title}
            </h4>
            {opt.upgradeBadge && (
              <span className="bg-[#0084FF] text-white text-[9px] font-bold px-1.5 py-0.2 rounded uppercase tracking-wider shrink-0 shadow-2xs">
                UPGRADE
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            {opt.description}
          </p>
        </div>
      </button>
    );
  };

  return (
    <>
      <div
        ref={menuRef}
        className={`relative ${
          mode === 'floating'
            ? 'w-64 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150'
            : 'w-full space-y-2'
        }`}
        style={
          mode === 'floating' && anchorPosition
            ? {
                position: 'fixed',
                top: `${anchorPosition.top}px`,
                left: `${anchorPosition.left}px`,
              }
            : undefined
        }
      >
        <div className="space-y-1.5">
          {(mode === 'embedded'
            ? [
                ...MAIN_BLOCK_OPTIONS,
                {
                  type: 'audio' as ContentBlockType,
                  title: 'Audio',
                  description: 'Send voice snippets in chat',
                  icon: Volume2,
                },
                {
                  type: 'video' as ContentBlockType,
                  title: 'Video',
                  description: 'Share video in chat',
                  icon: Video,
                },
              ]
            : MAIN_BLOCK_OPTIONS
          ).map((opt) => renderCard(opt))}

          {/* More Option with Flyout Trigger */}
          <div
            ref={moreItemRef}
            className="relative"
            onMouseEnter={handleMoreMouseEnter}
            onMouseLeave={handleMoreMouseLeave}
          >
            <button
              type="button"
              onClick={handleMoreClick}
              className={`w-full text-left p-2.5 rounded-xl border border-dashed transition-all cursor-pointer group flex items-start gap-2.5 shadow-2xs hover:shadow-xs active:scale-[0.99] ${
                moreSubmenuOpen
                  ? 'border-blue-500 bg-blue-50/30 dark:bg-blue-950/30 ring-1 ring-blue-500/20'
                  : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-white dark:bg-slate-800 hover:bg-slate-50/80 dark:hover:bg-slate-750'
              }`}
            >
              <div
                className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                  moreSubmenuOpen
                    ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400'
                    : 'bg-slate-100 dark:bg-slate-700/60 text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                }`}
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4
                    className={`text-xs font-bold transition-colors ${
                      moreSubmenuOpen
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                    }`}
                  >
                    More
                  </h4>
                  <ChevronRight
                    className={`w-3.5 h-3.5 transition-transform ${
                      moreSubmenuOpen ? 'translate-x-0.5 text-blue-600' : 'text-slate-400 group-hover:text-blue-600'
                    }`}
                  />
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  View all available options
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Render More Options Secondary Submenu via Portal to document.body to prevent clipping by overflow-y-auto / overflow-hidden (Screenshot 3) */}
      {moreSubmenuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={submenuPortalRef}
            className="fixed w-64 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-[99999] animate-in fade-in slide-in-from-left-2 duration-150 space-y-1.5"
            style={{
              top: `${submenuPos.top}px`,
              left: `${submenuPos.left}px`,
            }}
            onMouseEnter={handleSubmenuMouseEnter}
            onMouseLeave={handleSubmenuMouseLeave}
            onClick={(e) => e.stopPropagation()}
          >
            {MORE_BLOCK_OPTIONS.map((opt) => renderCard(opt))}
          </div>,
          document.body
        )}
    </>
  );
};
