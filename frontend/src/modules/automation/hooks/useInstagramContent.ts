import { useQuery } from '@tanstack/react-query';
import { api } from '../../../lib/api';
import { InstagramMediaItem, InstagramStoryItem } from '../types';
import { SAMPLE_INSTAGRAM_POSTS_AND_REELS, SAMPLE_INSTAGRAM_STORIES } from '../data/instagramSampleMedia';

export function useInstagramMedia(accountId?: string) {
  return useQuery<InstagramMediaItem[]>({
    queryKey: ['instagram-media', accountId],
    queryFn: async () => {
      try {
        const res = await api.get('/instagram-accounts/media', {
          params: accountId && accountId !== 'all' ? { accountId } : {},
        });
        const items = res.data?.data || [];
        // If connected account has real media, return real items!
        if (Array.isArray(items) && items.length > 0) {
          return items;
        }
        return items;
      } catch (err) {
        console.warn('Failed to load real Instagram media from API:', err);
        return [];
      }
    },
    staleTime: 60 * 1000,
  });
}

export function useInstagramStories(accountId?: string) {
  return useQuery<InstagramStoryItem[]>({
    queryKey: ['instagram-stories', accountId],
    queryFn: async () => {
      try {
        const res = await api.get('/instagram-accounts/stories', {
          params: accountId && accountId !== 'all' ? { accountId } : {},
        });
        const items = res.data?.data || [];
        return items;
      } catch (err) {
        console.warn('Failed to load real Instagram stories from API:', err);
        return [];
      }
    },
    staleTime: 60 * 1000,
  });
}

