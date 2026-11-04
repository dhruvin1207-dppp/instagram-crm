import { describe, it, expect, vi } from 'vitest';
import axios from 'axios';
import { MetaApiService } from '../src/services/meta-api.service.js';

vi.mock('axios');

describe('Meta Graph API Service & Resilience', () => {
  it('should fetch Instagram profile with appropriate fields', async () => {
    const mockProfile = {
      id: '17841405309211999',
      username: 'sample_brand',
      name: 'Sample Brand Co',
      followers_count: 15200,
    };

    const mockGet = vi.fn().mockResolvedValue({ data: mockProfile });
    const mockPost = vi.fn();
    (axios.create as any).mockReturnValue({
      get: mockGet,
      post: mockPost,
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    });

    const metaService = new MetaApiService('EAAB_mock_token');
    const profile = await metaService.getInstagramProfile('17841405309211999');

    expect(profile.username).toBe('sample_brand');
    expect(profile.followers_count).toBe(15200);
  });

  it('should send direct message reply payload to Instagram user', async () => {
    const mockSendResult = {
      recipient_id: 'ig_user_101',
      message_id: 'm_mid_test_123',
    };

    const mockPost = vi.fn().mockResolvedValue({ data: mockSendResult });
    (axios.create as any).mockReturnValue({
      get: vi.fn(),
      post: mockPost,
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    });

    const metaService = new MetaApiService('EAAB_mock_token');
    const result = await metaService.sendDirectMessage('17841405309211999', 'ig_user_101', 'Hello there!');

    expect(result.message_id).toBe('m_mid_test_123');
    expect(mockPost).toHaveBeenCalledWith(
      '/17841405309211999/messages',
      expect.objectContaining({
        recipient: { id: 'ig_user_101' },
        message: { text: 'Hello there!' },
      })
    );
  });
});

