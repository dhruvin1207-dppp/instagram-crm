import { describe, it, expect } from 'vitest';
import { evaluateLiveComment } from './liveCommentEvaluator';

describe('evaluateLiveComment', () => {
  describe('Option 1: ANY_MESSAGE_OR_REACTION', () => {
    it('should return true for any comment text or emoji', () => {
      expect(evaluateLiveComment('Hello world', 'ANY_MESSAGE_OR_REACTION', [])).toBe(true);
      expect(evaluateLiveComment('🔥', 'ANY_MESSAGE_OR_REACTION', [])).toBe(true);
      expect(evaluateLiveComment('', 'ANY_MESSAGE_OR_REACTION', [])).toBe(true);
    });
  });

  describe('Option 2: MESSAGE_IS', () => {
    it('should match exact string case-insensitively', () => {
      expect(evaluateLiveComment('Price', 'MESSAGE_IS', ['price'])).toBe(true);
      expect(evaluateLiveComment('PRICE', 'MESSAGE_IS', ['price', 'details'])).toBe(true);
      expect(evaluateLiveComment('details', 'MESSAGE_IS', ['price', 'DETAILS'])).toBe(true);
    });

    it('should fail if extra words are present', () => {
      expect(evaluateLiveComment('What is the price?', 'MESSAGE_IS', ['price'])).toBe(false);
      expect(evaluateLiveComment('price please', 'MESSAGE_IS', ['price'])).toBe(false);
    });
  });

  describe('Option 3: MESSAGE_CONTAINS', () => {
    it('should match if comment contains any configured keyword', () => {
      expect(evaluateLiveComment('Can I get the price?', 'MESSAGE_CONTAINS', ['price'])).toBe(true);
      expect(evaluateLiveComment('Send details please', 'MESSAGE_CONTAINS', ['price', 'details'])).toBe(true);
      expect(evaluateLiveComment('I am interested in this', 'MESSAGE_CONTAINS', ['interested'])).toBe(true);
    });

    it('should fail if comment does not contain any keyword', () => {
      expect(evaluateLiveComment('Hello there', 'MESSAGE_CONTAINS', ['price', 'details'])).toBe(false);
    });
  });

  describe('Option 4: MESSAGE_CONTAINS_WHOLE_WORD', () => {
    it('should match keyword as a complete word', () => {
      expect(evaluateLiveComment('I want to buy this', 'MESSAGE_CONTAINS_WHOLE_WORD', ['buy'])).toBe(true);
      expect(evaluateLiveComment('buy!', 'MESSAGE_CONTAINS_WHOLE_WORD', ['buy'])).toBe(true);
      expect(evaluateLiveComment('Can I buy?', 'MESSAGE_CONTAINS_WHOLE_WORD', ['buy'])).toBe(true);
      expect(evaluateLiveComment('Interested, please DM', 'MESSAGE_CONTAINS_WHOLE_WORD', ['interested'])).toBe(true);
    });

    it('should not match partial words', () => {
      expect(evaluateLiveComment('He is a homebuyer in Texas', 'MESSAGE_CONTAINS_WHOLE_WORD', ['buy'])).toBe(false);
      expect(evaluateLiveComment('Pricing information', 'MESSAGE_CONTAINS_WHOLE_WORD', ['price'])).toBe(false);
    });
  });

  describe('Option 5: MESSAGE_BEGINS_WITH', () => {
    it('should match if comment starts with a keyword', () => {
      expect(evaluateLiveComment('Price of this product?', 'MESSAGE_BEGINS_WITH', ['price'])).toBe(true);
      expect(evaluateLiveComment('info please', 'MESSAGE_BEGINS_WITH', ['info', 'details'])).toBe(true);
      expect(evaluateLiveComment('Hello team', 'MESSAGE_BEGINS_WITH', ['hello'])).toBe(true);
    });

    it('should fail if keyword appears later in the comment', () => {
      expect(evaluateLiveComment('What is the price?', 'MESSAGE_BEGINS_WITH', ['price'])).toBe(false);
      expect(evaluateLiveComment('Say hello', 'MESSAGE_BEGINS_WITH', ['hello'])).toBe(false);
    });
  });
});

