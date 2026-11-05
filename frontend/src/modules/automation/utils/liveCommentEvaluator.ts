import { LiveCommentsMatchType } from '../types';

export interface LiveCommentsMatchOption {
  type: LiveCommentsMatchType;
  label: string;
  buttonPrefix: string;
}

export const LIVE_COMMENTS_OPTIONS: LiveCommentsMatchOption[] = [
  {
    type: 'ANY_MESSAGE_OR_REACTION',
    label: 'any message or reaction',
    buttonPrefix: 'If any message or reaction',
  },
  {
    type: 'MESSAGE_IS',
    label: 'message is',
    buttonPrefix: 'If message is',
  },
  {
    type: 'MESSAGE_CONTAINS',
    label: 'message contains',
    buttonPrefix: 'If message contains',
  },
  {
    type: 'MESSAGE_CONTAINS_WHOLE_WORD',
    label: 'message contains whole word',
    buttonPrefix: 'If message contains whole word',
  },
  {
    type: 'MESSAGE_BEGINS_WITH',
    label: 'message begins with',
    buttonPrefix: 'If message begins with',
  },
];

export function getLiveCommentsOptionLabel(type: LiveCommentsMatchType): string {
  const match = LIVE_COMMENTS_OPTIONS.find((opt) => opt.type === type);
  return match ? match.buttonPrefix : 'If message is';
}

export function evaluateLiveComment(
  commentText: string,
  matchType: LiveCommentsMatchType,
  keywords: string[]
): boolean {
  if (matchType === 'ANY_MESSAGE_OR_REACTION') {
    return true;
  }

  const cleanComment = (commentText || '').trim();
  if (!cleanComment) {
    return false;
  }

  const lowerComment = cleanComment.toLowerCase();

  return keywords.some((kw) => {
    const trimmedKw = kw.trim();
    if (!trimmedKw) return false;
    const lowerKw = trimmedKw.toLowerCase();

    switch (matchType) {
      case 'MESSAGE_IS':
        return lowerComment === lowerKw;

      case 'MESSAGE_CONTAINS':
        return lowerComment.includes(lowerKw);

      case 'MESSAGE_CONTAINS_WHOLE_WORD': {
        const escaped = lowerKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(^|[^a-z0-9_])${escaped}([^a-z0-9_]|$)`, 'i');
        return regex.test(lowerComment);
      }

      case 'MESSAGE_BEGINS_WITH':
        return lowerComment.startsWith(lowerKw);

      default:
        return false;
    }
  });
}

