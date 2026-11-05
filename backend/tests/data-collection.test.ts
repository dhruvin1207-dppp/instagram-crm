import { describe, it, expect } from 'vitest';
import parsePhoneNumberFromString from 'libphonenumber-js';
import {
  automationService,
  parseAndValidateDate,
  parseAndValidateDateTime,
  parseAndValidateUrl,
} from '../src/modules/automation/automation.service.js';

describe('Instagram Data Collection - Email, Phone, Multiple Choice & Number Logic', () => {
  describe('Variable System (replaceVariables)', () => {
    it('should replace {{email}}, {{phone}}, {{whatsapp_id}}, {{multiple_choice}}, {{number}}, and {{contact_name}}', () => {
      const template =
        'Hello {{contact_name}}, email: {{email}}, phone: {{phone}} (WA: {{whatsapp_id}}), choice: {{multiple_choice}}, qty: {{number}}!';
      const variables = {
        contact_name: 'Dhruvin',
        email: 'dhruvin@gmail.com',
        phone: '+15417543010',
        whatsapp_id: '+15417543010',
        multiple_choice: 'AI Automation',
        number: '5',
      };
      const result = automationService.replaceVariables(template, variables);
      expect(result).toBe(
        'Hello Dhruvin, email: dhruvin@gmail.com, phone: +15417543010 (WA: +15417543010), choice: AI Automation, qty: 5!'
      );
    });

    it('should replace variables case-insensitively', () => {
      const template = 'Email: {{Email}}, Phone: {{PHONE}}, Choice: {{Multiple_Choice}}, Num: {{NUMBER}}';
      const variables = {
        email: 'test@example.com',
        phone: '+919876543210',
        multiple_choice: 'WhatsApp CRM',
        number: '42',
      };
      const result = automationService.replaceVariables(template, variables);
      expect(result).toBe('Email: test@example.com, Phone: +919876543210, Choice: WhatsApp CRM, Num: 42');
    });

    it('should preserve unresolved variables cleanly', () => {
      const template = 'Email: {{email}}, City: {{city}}';
      const variables = { email: 'user@test.com' };
      const result = automationService.replaceVariables(template, variables);
      expect(result).toBe('Email: user@test.com, City: {{city}}');
    });
  });

  describe('Email Format Validation', () => {
    const emailRegex =
      /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

    it('should validate correct email addresses', () => {
      expect(emailRegex.test('dhruvin@gmail.com')).toBe(true);
      expect(emailRegex.test('user.name+tag@sub.domain.co')).toBe(true);
      expect(emailRegex.test('alex_smith@company.org')).toBe(true);
    });

    it('should reject malformed or incomplete email addresses', () => {
      expect(emailRegex.test('plainaddress')).toBe(false);
      expect(emailRegex.test('@missinglocal.com')).toBe(false);
      expect(emailRegex.test('missingat.com')).toBe(false);
      expect(emailRegex.test('missingdomain@.com')).toBe(false);
      expect(emailRegex.test('missingdot@domain')).toBe(false);
      expect(emailRegex.test('')).toBe(false);
    });
  });

  describe('Phone Format Validation & E.164 Normalization', () => {
    it('should parse and normalize valid international phone numbers to E.164', () => {
      // US number with +
      let parsed = parsePhoneNumberFromString('+15417543010');
      expect(parsed?.isValid()).toBe(true);
      expect(parsed?.number).toBe('+15417543010');

      // India number with +
      parsed = parsePhoneNumberFromString('+919876543210');
      expect(parsed?.isValid()).toBe(true);
      expect(parsed?.number).toBe('+919876543210');

      // Number without leading +, should parse with prepended +
      const rawInput = '15417543010';
      parsed = parsePhoneNumberFromString(rawInput);
      if (!parsed || !parsed.isValid()) {
        parsed = parsePhoneNumberFromString('+' + rawInput);
      }
      expect(parsed?.isValid()).toBe(true);
      expect(parsed?.number).toBe('+15417543010');
    });

    it('should reject invalid phone numbers', () => {
      const invalid = '12345';
      let parsed = parsePhoneNumberFromString(invalid);
      if (!parsed || !parsed.isValid()) {
        parsed = parsePhoneNumberFromString('+' + invalid);
      }
      expect(Boolean(parsed && parsed.isValid())).toBe(false);
    });
  });

  describe('Multiple Choice Validation Logic', () => {
    const configuredOptions = [
      { id: 'opt_1', label: 'Website Development' },
      { id: 'opt_2', label: 'AI Automation' },
      { id: 'opt_3', label: 'WhatsApp CRM' },
    ];

    const validateMultipleChoice = (
      input: string,
      payload: string | undefined,
      allowFreeText: boolean
    ) => {
      const trimmedText = (input || '').trim();
      const trimmedPayload = (payload || '').trim();

      const matchedOption = configuredOptions.find((opt) => {
        const optId = (opt.id || '').trim().toLowerCase();
        const optLabel = (opt.label || '').trim().toLowerCase();
        const matchText = trimmedText.toLowerCase();
        const matchPayload = trimmedPayload.toLowerCase();

        return (
          (matchPayload && (optId === matchPayload || optLabel === matchPayload)) ||
          (matchText && (optId === matchText || optLabel === matchText))
        );
      });

      if (matchedOption) {
        return { isValid: true, value: matchedOption.label };
      }
      if (allowFreeText && trimmedText.length > 0) {
        return { isValid: true, value: trimmedText };
      }
      return { isValid: false, value: '' };
    };

    it('should match options by exact label or case-insensitive label', () => {
      expect(validateMultipleChoice('Website Development', undefined, false)).toEqual({
        isValid: true,
        value: 'Website Development',
      });
      expect(validateMultipleChoice('ai automation', undefined, false)).toEqual({
        isValid: true,
        value: 'AI Automation',
      });
      expect(validateMultipleChoice('whatsapp crm', undefined, false)).toEqual({
        isValid: true,
        value: 'WhatsApp CRM',
      });
    });

    it('should match options by quick reply payload (opt.id)', () => {
      expect(validateMultipleChoice('', 'opt_2', false)).toEqual({
        isValid: true,
        value: 'AI Automation',
      });
    });

    it('should reject non-matching options when allowFreeText is false', () => {
      expect(validateMultipleChoice('Graphic Design', undefined, false).isValid).toBe(false);
      expect(validateMultipleChoice('something else', undefined, false).isValid).toBe(false);
    });

    it('should accept free text when allowFreeText is true', () => {
      expect(validateMultipleChoice('Custom request', undefined, true)).toEqual({
        isValid: true,
        value: 'Custom request',
      });
    });
  });

  describe('Number Validation Logic', () => {
    const numberRegex = /^-?\d+(\.\d+)?$/;

    const validateNumber = (text: string) => {
      const trimmed = text.trim();
      if (trimmed.length > 0 && numberRegex.test(trimmed)) {
        return { isValid: true, value: trimmed };
      }
      return { isValid: false, value: '' };
    };

    it('should accept valid integers, negative numbers, decimals, and 0', () => {
      expect(validateNumber('0')).toEqual({ isValid: true, value: '0' });
      expect(validateNumber('42')).toEqual({ isValid: true, value: '42' });
      expect(validateNumber('-10')).toEqual({ isValid: true, value: '-10' });
      expect(validateNumber('3.14')).toEqual({ isValid: true, value: '3.14' });
      expect(validateNumber('-0.5')).toEqual({ isValid: true, value: '-0.5' });
      expect(validateNumber('100000')).toEqual({ isValid: true, value: '100000' });
    });

    it('should reject letters, mixed alphanumeric, and symbols', () => {
      expect(validateNumber('abc').isValid).toBe(false);
      expect(validateNumber('12abc').isValid).toBe(false);
      expect(validateNumber('abc12').isValid).toBe(false);
      expect(validateNumber('$100').isValid).toBe(false);
      expect(validateNumber('#5').isValid).toBe(false);
      expect(validateNumber('').isValid).toBe(false);
      expect(validateNumber('   ').isValid).toBe(false);
    });
  });

  describe('Skip Logic & output_skip', () => {
    it('should match configured skip keyword case-insensitively or __skip__ payload', () => {
      const skipKeyword = 'Skip';
      const userReply1 = 'skip';
      const userReply2 = 'SKIP';
      const userReply3 = '  Skip  ';
      const payload = '__skip__';

      const isSkip = (text: string, p?: string) =>
        p === '__skip__' ||
        (skipKeyword && (text.trim().toLowerCase() === skipKeyword.toLowerCase() || p?.toLowerCase() === skipKeyword.toLowerCase()));

      expect(isSkip(userReply1)).toBe(true);
      expect(isSkip(userReply2)).toBe(true);
      expect(isSkip(userReply3)).toBe(true);
      expect(isSkip('', payload)).toBe(true);
      expect(isSkip('hello')).toBe(false);
    });
  });

  describe('First Name Validation Logic', () => {
    const validateFirstName = (text: string) => {
      const trimmed = text.trim().replace(/\s+/g, ' ');
      const firstNameRegex = /^[\p{L}\p{M}][\p{L}\p{M}\s'-]*$/u;
      if (trimmed.length > 0 && trimmed.length <= 100 && firstNameRegex.test(trimmed)) {
        return { isValid: true, value: trimmed };
      }
      return { isValid: false, value: '' };
    };

    it('should accept valid first names with international accents, hyphens, and apostrophes', () => {
      expect(validateFirstName('Jean-Luc')).toEqual({ isValid: true, value: 'Jean-Luc' });
      expect(validateFirstName("D'Angelo")).toEqual({ isValid: true, value: "D'Angelo" });
      expect(validateFirstName('Renée')).toEqual({ isValid: true, value: 'Renée' });
      expect(validateFirstName('José')).toEqual({ isValid: true, value: 'José' });
      expect(validateFirstName('  Aakash  ')).toEqual({ isValid: true, value: 'Aakash' });
    });

    it('should reject numbers, empty strings, and special characters', () => {
      expect(validateFirstName('').isValid).toBe(false);
      expect(validateFirstName('   ').isValid).toBe(false);
      expect(validateFirstName('John123').isValid).toBe(false);
      expect(validateFirstName('!@#$%').isValid).toBe(false);
    });
  });

  describe('Last Name Validation Logic', () => {
    const validateLastName = (text: string) => {
      const trimmed = text.trim().replace(/\s+/g, ' ');
      const lastNameRegex = /^[\p{L}\p{M}][\p{L}\p{M}\s'.\-]*$/u;
      if (trimmed.length > 0 && trimmed.length <= 100 && lastNameRegex.test(trimmed)) {
        return { isValid: true, value: trimmed };
      }
      return { isValid: false, value: '' };
    };

    it('should accept valid last names with prefixes, hyphens, and spaces', () => {
      expect(validateLastName('Van Gogh')).toEqual({ isValid: true, value: 'Van Gogh' });
      expect(validateLastName('St. Pierre')).toEqual({ isValid: true, value: 'St. Pierre' });
      expect(validateLastName("O'Connor")).toEqual({ isValid: true, value: "O'Connor" });
      expect(validateLastName('García')).toEqual({ isValid: true, value: 'García' });
    });

    it('should reject numbers and invalid symbols', () => {
      expect(validateLastName('').isValid).toBe(false);
      expect(validateLastName('Smith123').isValid).toBe(false);
      expect(validateLastName('***').isValid).toBe(false);
    });
  });

  describe('URL Parsing & Normalization Logic', () => {
    it('should validate and normalize domains without scheme to https://', () => {
      const res = parseAndValidateUrl('manychat.com');
      expect(res.isValid).toBe(true);
      expect(res.normalizedUrl).toBe('https://manychat.com/');
    });

    it('should accept existing http and https URLs with paths and query parameters', () => {
      const res = parseAndValidateUrl('https://example.com/checkout?ref=ig');
      expect(res.isValid).toBe(true);
      expect(res.normalizedUrl).toBe('https://example.com/checkout?ref=ig');
    });

    it('should reject unsafe schemes like javascript: and data:', () => {
      expect(parseAndValidateUrl('javascript:alert(1)').isValid).toBe(false);
      expect(parseAndValidateUrl('data:text/html,<script>alert(1)</script>').isValid).toBe(false);
      expect(parseAndValidateUrl('vbscript:msgbox').isValid).toBe(false);
    });

    it('should reject plain random words without dots', () => {
      expect(parseAndValidateUrl('not-a-url').isValid).toBe(false);
      expect(parseAndValidateUrl('random text with spaces').isValid).toBe(false);
      expect(parseAndValidateUrl('').isValid).toBe(false);
    });
  });

  describe('Date Parsing, Calendar & Leap Year Validation Logic', () => {
    it('should parse and normalize DD/MM/YYYY, DD-MM-YYYY, and YYYY-MM-DD to YYYY-MM-DD', () => {
      expect(parseAndValidateDate('15/11/2026')).toEqual({
        isValid: true,
        normalizedDate: '2026-11-15',
      });
      expect(parseAndValidateDate('15-11-2026')).toEqual({
        isValid: true,
        normalizedDate: '2026-11-15',
      });
      expect(parseAndValidateDate('2026-11-15')).toEqual({
        isValid: true,
        normalizedDate: '2026-11-15',
      });
    });

    it('should validate leap years accurately for February', () => {
      // 2024 is a leap year -> Feb 29 is valid
      expect(parseAndValidateDate('29/02/2024')).toEqual({
        isValid: true,
        normalizedDate: '2024-02-29',
      });
      // 2025 is not a leap year -> Feb 29 is invalid
      expect(parseAndValidateDate('29/02/2025').isValid).toBe(false);
      // Feb 31 is never valid
      expect(parseAndValidateDate('31/02/2026').isValid).toBe(false);
    });

    it('should reject invalid calendar dates like April 31 or month 13', () => {
      expect(parseAndValidateDate('31/04/2026').isValid).toBe(false); // April has 30 days
      expect(parseAndValidateDate('15/13/2026').isValid).toBe(false); // Month 13
      expect(parseAndValidateDate('00/05/2026').isValid).toBe(false); // Day 0
      expect(parseAndValidateDate('not a date').isValid).toBe(false);
    });
  });

  describe('Date & Time Parsing and Normalization Logic', () => {
    it('should parse and normalize 12-hour format with AM/PM to ISO 8601 string', () => {
      expect(parseAndValidateDateTime('15/11/2026 10:30 AM')).toEqual({
        isValid: true,
        normalizedDateTime: '2026-11-15T10:30:00',
      });
      expect(parseAndValidateDateTime('15/11/2026 10:30 PM')).toEqual({
        isValid: true,
        normalizedDateTime: '2026-11-15T22:30:00',
      });
      expect(parseAndValidateDateTime('15/11/2026 12:00 AM')).toEqual({
        isValid: true,
        normalizedDateTime: '2026-11-15T00:00:00',
      });
      expect(parseAndValidateDateTime('15/11/2026 12:00 PM')).toEqual({
        isValid: true,
        normalizedDateTime: '2026-11-15T12:00:00',
      });
    });

    it('should parse and normalize 24-hour format', () => {
      expect(parseAndValidateDateTime('15-11-2026 14:30')).toEqual({
        isValid: true,
        normalizedDateTime: '2026-11-15T14:30:00',
      });
      expect(parseAndValidateDateTime('2026-11-15T14:30:00')).toEqual({
        isValid: true,
        normalizedDateTime: '2026-11-15T14:30:00',
      });
    });

    it('should reject invalid time values or invalid dates', () => {
      expect(parseAndValidateDateTime('15/11/2026 25:00').isValid).toBe(false); // Hour 25
      expect(parseAndValidateDateTime('15/11/2026 10:65 AM').isValid).toBe(false); // Minute 65
      expect(parseAndValidateDateTime('31/02/2026 10:30 AM').isValid).toBe(false); // Invalid Feb date
    });
  });

  describe('Extended Variables System', () => {
    it('should replace all 6 remaining Reply Type variables: {{first_name}}, {{last_name}}, {{url}}, {{image}}, {{date}}, {{date_time}}', () => {
      const template =
        'Hi {{first_name}} {{last_name}}! Your appointment is on {{date}} at {{date_time}}. View details: {{url}}. Your photo: {{image}}';
      const variables = {
        first_name: 'Jean-Luc',
        last_name: 'Picard',
        date: '2026-11-15',
        date_time: '2026-11-15T10:30:00',
        url: 'https://manychat.com',
        image: 'https://example.com/avatar.jpg',
      };
      const result = automationService.replaceVariables(template, variables);
      expect(result).toBe(
        'Hi Jean-Luc Picard! Your appointment is on 2026-11-15 at 2026-11-15T10:30:00. View details: https://manychat.com. Your photo: https://example.com/avatar.jpg'
      );
    });
  });
});

