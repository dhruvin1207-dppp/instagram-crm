import { describe, it, expect, vi, afterEach } from 'vitest';
import mongoose from 'mongoose';
import { InstagramAdMapping } from '../src/models/InstagramAdMapping.js';
import { InstagramAdResponse } from '../src/models/InstagramAdResponse.js';
import { instagramAdAttributionService } from '../src/modules/instagram-ads/instagram-ad-attribution.service.js';
import { instagramAdsReplyService } from '../src/modules/instagram-ads/instagram-ads-reply.service.js';
import { adsResponseService } from '../src/modules/instagram-ads/ads-response.service.js';

describe('Meta Ads Responses Management System', () => {
  const workspaceIdA = new mongoose.Types.ObjectId().toString();
  const workspaceIdB = new mongoose.Types.ObjectId().toString();
  const accountIdA = new mongoose.Types.ObjectId().toString();

  const mockAdMapping = {
    workspaceId: new mongoose.Types.ObjectId(workspaceIdA),
    instagramAccountId: new mongoose.Types.ObjectId(accountIdA),
    adAccountId: 'act_102030',
    campaignId: 'camp_black_friday_2026',
    campaignName: 'Black Friday 2026 Campaign',
    adSetId: 'adset_ig_reels',
    adSetName: 'Instagram Reels Retargeting',
    adId: 'ad_555444333',
    adName: 'Special 50% Off Reel Video',
    creativeId: 'creative_reel_555',
    effectiveInstagramMediaId: 'media_reel_99999',
    effectiveObjectStoryId: '17841437974108087_media_reel_99999',
    thumbnailUrl: 'https://images.example.com/ad_reel_thumb.jpg',
    adStatus: 'ACTIVE',
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Ad DM Detection & Referral Attribution', () => {
    it('should classify incoming DM with Meta ADS referral as verified_direct_referral', async () => {
      vi.spyOn(InstagramAdMapping, 'findOne').mockResolvedValue(mockAdMapping as any);

      const referral = {
        source: 'ADS',
        type: 'OPEN_THREAD',
        ad_id: 'ad_555444333',
        ads_context_data: {
          ad_title: 'Special 50% Off Reel Video',
          photo_url: 'https://images.example.com/thumb.jpg',
        },
      };

      const result = await instagramAdAttributionService.resolveDMAttribution(
        workspaceIdA,
        accountIdA,
        referral
      );

      expect(result.source).toBe('paid_ad');
      expect(result.attributionStatus).toBe('verified_direct_referral');
      expect(result.adId).toBe('ad_555444333');
      expect(result.campaignName).toBe('Black Friday 2026 Campaign');
      expect(result.adSetName).toBe('Instagram Reels Retargeting');
    });

    it('should NOT classify organic DM without referral as paid ad', async () => {
      const result = await instagramAdAttributionService.resolveDMAttribution(
        workspaceIdA,
        accountIdA,
        null
      );

      expect(result.source).toBe('organic');
      expect(result.attributionStatus).toBe('unknown');
      expect(result.adId).toBeUndefined();
    });

    it('should handle direct referral even when mapping is not yet cached', async () => {
      vi.spyOn(InstagramAdMapping, 'findOne').mockResolvedValue(null);

      const referral = {
        source: 'ADS',
        ad_id: 'ad_uncached_999',
        ad_title: 'Uncached Fall Campaign',
      };

      const result = await instagramAdAttributionService.resolveDMAttribution(
        workspaceIdA,
        accountIdA,
        referral
      );

      expect(result.source).toBe('paid_ad');
      expect(result.attributionStatus).toBe('verified_direct_referral');
      expect(result.adId).toBe('ad_uncached_999');
      expect(result.adName).toBe('Uncached Fall Campaign');
    });
  });

  describe('2. Ad Comment Detection & Media Attribution', () => {
    it('should verify ad comment when mediaId uniquely matches cached ad mapping', async () => {
      vi.spyOn(InstagramAdMapping, 'find').mockResolvedValue([mockAdMapping] as any);

      const result = await instagramAdAttributionService.resolveCommentAttribution(
        workspaceIdA,
        accountIdA,
        'media_reel_99999'
      );

      expect(result.source).toBe('paid_ad');
      expect(result.attributionStatus).toBe('verified_media_mapping');
      expect(result.adId).toBe('ad_555444333');
      expect(result.campaignName).toBe('Black Friday 2026 Campaign');
    });

    it('should classify comment on unknown media as organic / unknown source', async () => {
      vi.spyOn(InstagramAdMapping, 'find').mockResolvedValue([]);

      const result = await instagramAdAttributionService.resolveCommentAttribution(
        workspaceIdA,
        accountIdA,
        'organic_random_post_12345'
      );

      expect(result.source).toBe('organic');
      expect(result.attributionStatus).toBe('unknown');
    });

    it('should mark attribution as ambiguous when multiple ads map to the same mediaId', async () => {
      const secondAd = {
        ...mockAdMapping,
        adId: 'ad_777888999',
        adName: 'Second Variant Reel Ad',
      };

      vi.spyOn(InstagramAdMapping, 'find').mockResolvedValue([mockAdMapping, secondAd] as any);

      const result = await instagramAdAttributionService.resolveCommentAttribution(
        workspaceIdA,
        accountIdA,
        'media_reel_99999'
      );

      expect(result.source).toBe('paid_ad');
      expect(result.attributionStatus).toBe('ambiguous');
      expect(result.adName).toContain('+1 other ads');
    });
  });

  describe('3. Story Interaction Attribution', () => {
    it('should attribute story interaction with ad referral correctly', async () => {
      vi.spyOn(InstagramAdMapping, 'findOne').mockResolvedValue(mockAdMapping as any);

      const result = await instagramAdAttributionService.resolveStoryAttribution(
        workspaceIdA,
        accountIdA,
        {
          storyId: 'story_reel_999',
          referral: { source: 'ADS', ad_id: 'ad_555444333' },
        }
      );

      expect(result.source).toBe('paid_ad');
      expect(result.attributionStatus).toBe('verified_direct_referral');
    });

    it('should attribute organic story mention as organic without false ad attribution', async () => {
      vi.spyOn(InstagramAdMapping, 'findOne').mockResolvedValue(null);

      const result = await instagramAdAttributionService.resolveStoryAttribution(
        workspaceIdA,
        accountIdA,
        { storyId: 'organic_user_story_123' }
      );

      expect(result.source).toBe('organic');
      expect(result.attributionStatus).toBe('unknown');
    });
  });

  describe('4. Private Reply Eligibility Validation', () => {
    it('should allow private reply for fresh comment within 7 days', () => {
      const mockComment = {
        postedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
        privateReplyStatus: 'none',
      } as any;

      const eligibility = instagramAdsReplyService.checkPrivateReplyEligibility(mockComment);
      expect(eligibility.eligible).toBe(true);
      expect(eligibility.alreadyReplied).toBe(false);
      expect(eligibility.withinWindow).toBe(true);
    });

    it('should REJECT private reply if comment is older than 7 days', () => {
      const mockComment = {
        postedAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000), // 8 days ago
        privateReplyStatus: 'none',
      } as any;

      const eligibility = instagramAdsReplyService.checkPrivateReplyEligibility(mockComment);
      expect(eligibility.eligible).toBe(false);
      expect(eligibility.withinWindow).toBe(false);
      expect(eligibility.reason).toContain('7-day Meta eligibility window');
    });

    it('should REJECT private reply if already replied previously', () => {
      const mockComment = {
        postedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
        privateReplyStatus: 'sent',
        privateReplySentAt: new Date(),
      } as any;

      const eligibility = instagramAdsReplyService.checkPrivateReplyEligibility(mockComment);
      expect(eligibility.eligible).toBe(false);
      expect(eligibility.alreadyReplied).toBe(true);
      expect(eligibility.reason).toContain('already been sent');
    });
  });

  describe('5. Lead Status Updates & Multi-Tenant Security', () => {
    it('should validate allowed lead statuses and reject invalid values', async () => {
      await expect(
        adsResponseService.updateLeadStatus(workspaceIdA, 'some_id', 'invalid_status' as any)
      ).rejects.toThrow(/Invalid lead status/);
    });

    it('should throw NotFoundError if response does not exist in the requested workspace', async () => {
      const mockQuery: any = {};
      mockQuery.populate = vi.fn().mockReturnValue(mockQuery);
      mockQuery.then = (resolve: any) => resolve(null);
      vi.spyOn(InstagramAdResponse, 'findOne').mockReturnValue(mockQuery as any);

      await expect(
        adsResponseService.getResponseById(workspaceIdB, new mongoose.Types.ObjectId().toString())
      ).rejects.toThrow(/not found/);
    });
  });
});
