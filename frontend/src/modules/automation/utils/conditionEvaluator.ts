import { MessageCondition, MessageOperator } from '../types';

export const OPERATOR_LABELS: Record<MessageOperator, string> = {
  MESSAGE_IS: 'Message is',
  MESSAGE_CONTAINS: 'Message contains',
  MESSAGE_CONTAINS_WHOLE_WORD: 'Message contains whole word',
  MESSAGE_BEGINS_WITH: 'Message begins with',
  MESSAGE_DOES_NOT_CONTAIN: "Message doesn't contain",
};

export const OPERATOR_OPTIONS: { id: MessageOperator; label: string }[] = [
  { id: 'MESSAGE_IS', label: 'Message is' },
  { id: 'MESSAGE_CONTAINS', label: 'Message contains' },
  { id: 'MESSAGE_CONTAINS_WHOLE_WORD', label: 'Message contains whole word' },
  { id: 'MESSAGE_BEGINS_WITH', label: 'Message begins with' },
  { id: 'MESSAGE_DOES_NOT_CONTAIN', label: "Message doesn't contain" },
];

/**
 * Evaluates a single message condition against incoming text
 * All string comparisons are case-insensitive.
 */
export function evaluateSingleCondition(
  incomingText: string,
  condition: MessageCondition
): boolean {
  if (!condition.value || condition.value.trim() === '') {
    return false;
  }

  const normalizedInput = (incomingText || '').trim().toLowerCase();
  const normalizedTarget = condition.value.trim().toLowerCase();

  switch (condition.operator) {
    case 'MESSAGE_IS':
      return normalizedInput === normalizedTarget;

    case 'MESSAGE_CONTAINS':
      return normalizedInput.includes(normalizedTarget);

    case 'MESSAGE_CONTAINS_WHOLE_WORD': {
      // Escape special characters in the search term
      const escaped = normalizedTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      // Match word boundaries: (^|\W)word($|\W)
      const regex = new RegExp(`(^|[^a-zA-Z0-9_])${escaped}($|[^a-zA-Z0-9_])`, 'i');
      return regex.test(normalizedInput);
    }

    case 'MESSAGE_BEGINS_WITH':
      return normalizedInput.startsWith(normalizedTarget);

    case 'MESSAGE_DOES_NOT_CONTAIN':
      return !normalizedInput.includes(normalizedTarget);

    default:
      return false;
  }
}

/**
 * Reusable condition evaluator for "User sends a message"
 * Supports:
 * - Keywords only (at least one keyword matches)
 * - Message conditions only (ALL conditions must match using AND logic)
 * - Keywords and message conditions together (both must match using AND logic)
 * Incomplete/empty conditions are rejected.
 */
export function evaluateUserSendsMessage(
  incomingText: string,
  config: {
    keywords?: string[];
    conditions?: MessageCondition[];
    condition_logic?: 'AND';
  }
): boolean {
  const normalizedInput = (incomingText || '').trim().toLowerCase();
  const validKeywords = (config.keywords || [])
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  const validConditions = (config.conditions || []).filter(
    (c) => c && c.value && c.value.trim() !== ''
  );

  // If no criteria provided, return false
  if (validKeywords.length === 0 && validConditions.length === 0) {
    return false;
  }

  // Evaluate keywords (ANY keyword match)
  let keywordsMatch = true;
  if (validKeywords.length > 0) {
    keywordsMatch = validKeywords.some((kw) => normalizedInput.includes(kw));
  }

  // Evaluate conditions (ALL conditions match under AND logic)
  let conditionsMatch = true;
  if (validConditions.length > 0) {
    conditionsMatch = validConditions.every((cond) =>
      evaluateSingleCondition(normalizedInput, cond)
    );
  }

  // Combine results
  if (validKeywords.length > 0 && validConditions.length > 0) {
    return keywordsMatch && conditionsMatch;
  }
  if (validKeywords.length > 0) {
    return keywordsMatch;
  }
  return conditionsMatch;
}

