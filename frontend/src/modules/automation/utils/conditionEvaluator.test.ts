import { describe, it, expect } from 'vitest';
import {
  evaluateSingleCondition,
  evaluateUserSendsMessage,
  MessageCondition,
} from './conditionEvaluator';

describe('conditionEvaluator', () => {
  describe('MESSAGE_IS', () => {
    const cond: MessageCondition = { id: '1', operator: 'MESSAGE_IS', value: 'Hello' };
    it('matches exact string case-insensitively', () => {
      expect(evaluateSingleCondition('hello', cond)).toBe(true);
      expect(evaluateSingleCondition('HELLO', cond)).toBe(true);
      expect(evaluateSingleCondition(' hello ', cond)).toBe(true);
    });
    it('rejects non-exact string', () => {
      expect(evaluateSingleCondition('Hello world', cond)).toBe(false);
      expect(evaluateSingleCondition('Say Hello', cond)).toBe(false);
    });
  });

  describe('MESSAGE_CONTAINS', () => {
    const cond: MessageCondition = { id: '2', operator: 'MESSAGE_CONTAINS', value: 'Price' };
    it('matches substring case-insensitively', () => {
      expect(evaluateSingleCondition('What is the price?', cond)).toBe(true);
      expect(evaluateSingleCondition('PRICE details', cond)).toBe(true);
    });
    it('rejects text not containing substring', () => {
      expect(evaluateSingleCondition('Hello there', cond)).toBe(false);
    });
  });

  describe('MESSAGE_CONTAINS_WHOLE_WORD', () => {
    const cond: MessageCondition = { id: '3', operator: 'MESSAGE_CONTAINS_WHOLE_WORD', value: 'cat' };
    it('matches whole word with boundaries', () => {
      expect(evaluateSingleCondition('I have a cat.', cond)).toBe(true);
      expect(evaluateSingleCondition('CAT', cond)).toBe(true);
      expect(evaluateSingleCondition('nice cat!', cond)).toBe(true);
    });
    it('rejects word when part of larger word', () => {
      expect(evaluateSingleCondition('catalog item', cond)).toBe(false);
      expect(evaluateSingleCondition('scattered thoughts', cond)).toBe(false);
    });
  });

  describe('MESSAGE_BEGINS_WITH', () => {
    const cond: MessageCondition = { id: '4', operator: 'MESSAGE_BEGINS_WITH', value: 'Order' };
    it('matches string beginning with value', () => {
      expect(evaluateSingleCondition('Order #1234', cond)).toBe(true);
      expect(evaluateSingleCondition('order status', cond)).toBe(true);
    });
    it('rejects string not beginning with value', () => {
      expect(evaluateSingleCondition('My Order is late', cond)).toBe(false);
    });
  });

  describe('MESSAGE_DOES_NOT_CONTAIN', () => {
    const cond: MessageCondition = { id: '5', operator: 'MESSAGE_DOES_NOT_CONTAIN', value: 'Spam' };
    it('matches when text does not contain value', () => {
      expect(evaluateSingleCondition('Hello, I want to buy', cond)).toBe(true);
    });
    it('rejects when text contains value', () => {
      expect(evaluateSingleCondition('This is SPAM message', cond)).toBe(false);
    });
  });

  describe('evaluateUserSendsMessage (Multi-condition AND logic)', () => {
    it('evaluates keywords only', () => {
      expect(
        evaluateUserSendsMessage('I want the price please', {
          keywords: ['Price', 'Cost'],
        })
      ).toBe(true);
      expect(
        evaluateUserSendsMessage('Hello there', {
          keywords: ['Price', 'Cost'],
        })
      ).toBe(false);
    });

    it('evaluates multiple conditions with AND logic', () => {
      const conditions: MessageCondition[] = [
        { id: 'c1', operator: 'MESSAGE_CONTAINS', value: 'Price' },
        { id: 'c2', operator: 'MESSAGE_DOES_NOT_CONTAIN', value: 'Spam' },
      ];

      expect(
        evaluateUserSendsMessage('What is the Price?', { conditions })
      ).toBe(true);

      expect(
        evaluateUserSendsMessage('What is the Price? Spam!', { conditions })
      ).toBe(false);
    });

    it('evaluates both keywords and conditions together', () => {
      const conditions: MessageCondition[] = [
        { id: 'c1', operator: 'MESSAGE_DOES_NOT_CONTAIN', value: 'Fake' },
      ];
      expect(
        evaluateUserSendsMessage('Send details', {
          keywords: ['details', 'info'],
          conditions,
        })
      ).toBe(true);

      expect(
        evaluateUserSendsMessage('Send details, this is fake', {
          keywords: ['details', 'info'],
          conditions,
        })
      ).toBe(false);
    });
  });
});

