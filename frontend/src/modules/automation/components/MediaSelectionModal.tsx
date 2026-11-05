import React, { useState } from 'react';
import { X, Video, Layers, Check, Search, Instagram, Info, Loader2 } from 'lucide-react';
import { InstagramMediaItem } from '../types';
import { useInstagramMedia } from '../hooks/useInstagramContent';
import { SAMPLE_INSTAGRAM_POSTS_AND_REELS } from '../data/instagramSampleMedia';

interface MediaSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMedia: (media: InstagramMediaItem) => void;
  selectedMediaId?: string | null;
  connectedAccountUsername?: string | null;
}

export const MediaSelectionModal: React.FC<MediaSelectionModalProps> = ({
  isOpen,
  onClose,
  onSelectMedia,
  selectedMediaId,
  connectedAccountUsername,
}) => {
  const [filterType, setFilterType] = useState<'ALL' | 'REEL' | 'POST'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: realMedia, isLoading } = useInstagramMedia();

  if (!isOpen) return null;

  // Use real connected Instagram media if available, or fall back to demo only when no account connected
  const mediaSource: InstagramMediaItem[] =
    realMedia && realMedia.length > 0
      ? realMedia
      : connectedAccountUsername
      ? realMedia || []
      : SAMPLE_INSTAGRAM_POSTS_AND_REELS;

  const isUsingRealData = Boolean(realMedia && realMedia.length > 0);

  const mediaList = mediaSource.filter((item) => {
    if (filterType === 'REEL' && item.media_type !== 'REEL') return false;
    if (filterType === 'POST' && item.media_type !== 'POST' && item.media_type !== 'CAROUSEL')
      return false;
    if (searchQuery.trim()) {
      return item.caption.toLowerCase().includes(searchQuery.toLowerCase().trim());
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden max-h-[85vh] h-[640px] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="h-16 px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Pick any post or reel to automate
            </h3>
            {connectedAccountUsername ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                <Instagram className="w-3.5 h-3.5 text-rose-500" />
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Posts from @{connectedAccountUsername}
                </span>
                {isUsingRealData && (
                  <span className="text-[10px] bg-emerald-50 text-emerald-600 border border-emerald-200 px-1.5 py-0.2 rounded font-medium">
                    Live Meta API
                  </span>
                )}
              </p>
            ) : (
              <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-0.5">
                <Info className="w-3 h-3" />
                <span>Demo Mode (Showing sample posts & reels)</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterType('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                filterType === 'ALL'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200 dark:border-slate-700'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilterType('REEL')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                filterType === 'REEL'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200 dark:border-slate-700'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Reels
            </button>
            <button
              type="button"
              onClick={() => setFilterType('POST')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                filterType === 'POST'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200 dark:border-slate-700'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Posts
            </button>
          </div>

          <div className="relative w-48">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search caption..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>

        {/* Media Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-500 mb-2" />
              <p className="text-xs font-medium">Fetching real Instagram posts from Meta...</p>
            </div>
          ) : mediaList.length === 0 ? (
            <div className="text-center py-16 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <Instagram className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                No posts or reels found
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {connectedAccountUsername
                  ? `No published media found on @${connectedAccountUsername}. Publish a post on Instagram first.`
                  : 'Connect an Instagram account in Settings to view your live posts.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {mediaList.map((media) => {
                const isSelected = selectedMediaId === media.media_id;

                return (
                  <div
                    key={media.media_id}
                    onClick={() => {
                      onSelectMedia(media);
                      onClose();
                    }}
                    className={`group relative rounded-xl border overflow-hidden cursor-pointer bg-white dark:bg-slate-800 transition-all duration-150 flex flex-col ${
                      isSelected
                        ? 'border-emerald-500 ring-2 ring-emerald-500/30 shadow-md'
                        : 'border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:shadow-md'
                    }`}
                  >
                    {/* Thumbnail container */}
                    <div className="relative aspect-[4/5] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                      <img
                        src={media.thumbnail_url}
                        alt={media.caption}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                        onError={(e) => {
                          // Fallback to placeholder if cdn token expired
                          (e.target as HTMLImageElement).src =
                            'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&auto=format&fit=crop&q=80';
                        }}
                      />

                      {/* Media Type Badge in Top-Right */}
                      <div className="absolute top-2 right-2">
                        {media.media_type === 'REEL' ? (
                          <div className="w-6 h-6 rounded-md bg-black/60 backdrop-blur-xs flex items-center justify-center text-white shadow-xs">
                            <Video className="w-3.5 h-3.5" />
                          </div>
                        ) : media.media_type === 'CAROUSEL' ? (
                          <div className="w-6 h-6 rounded-md bg-black/60 backdrop-blur-xs flex items-center justify-center text-white shadow-xs">
                            <Layers className="w-3.5 h-3.5" />
                          </div>
                        ) : null}
                      </div>

                      {/* Selected checkmark overlay */}
                      {isSelected && (
                        <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}
                    </div>

                    {/* Caption & Timestamp */}
                    <div className="p-3 flex-1 flex flex-col justify-between">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">
                        {media.caption || 'No caption'}
                      </p>
                      <span className="text-[11px] text-slate-400 mt-2 block">
                        {media.timestamp || 'Recent'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
