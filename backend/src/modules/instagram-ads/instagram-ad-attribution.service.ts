import mongoose from 'mongoose';
import { InstagramAdMapping } from '../../models/InstagramAdMapping.js';
import { AdAttributionStatus, AdSourceType } from '../../models/InstagramAdResponse.js';
import { logger } from '../../utils/logger.js';

export interface AdAttributionResult {
  source: AdSourceType;
  attributionStatus: AdAttributionStatus;
  adId?: string;
  adName?: string;
  campaignId?: string;
  campaignName?: string;
  adSetId?: string;
  adSetName?: string;
  creativeId?: string;
  creativeThumbnailUrl?: string;
  adDestination?: string;
}

export class InstagramAdAttributionService {
  /**
   * Resolves attribution for an incoming DM messaging event by checking the Meta referral object
   */
  async resolveDMAttribution(
    workspaceId: string,
    instagramAccountId: string,
    referral: any
  ): Promise<AdAttributionResult> {
    if (!referral) {
      return {
        source: 'organic',
        attributionStatus: 'unknown',
      };
    }

    const isAdReferral =
      referral.source === 'ADS' ||
      referral.type === 'ADS' ||
      Boolean(referral.ad_id) ||
      Boolean(referral.ads_context_data);

    if (!isAdReferral) {
      // It's a non-ad referral (e.g. IG.ME referral link, story mention, or profile share)
      return {
        source: 'organic',
        attributionStatus: 'unknown',
      };
    }

    const adId = referral.ad_id ? String(referral.ad_id) : undefined;
    const contextData = referral.ads_context_data || {};
    const adTitle = contextData.ad_title || referral.ad_title || undefined;
    const thumbnailUrl = contextData.photo_url || contextData.video_url || undefined;

    // Check if we have cached Meta Marketing API mapping for this specific ad
    if (adId) {
      const mapping = await InstagramAdMapping.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        adId,
      });

      if (mapping) {
        return {
          source: 'paid_ad',
          attributionStatus: 'verified_direct_referral',
          adId: mapping.adId,
          adName: mapping.adName,
          campaignId: mapping.campaignId,
          campaignName: mapping.campaignName,
          adSetId: mapping.adSetId,
          adSetName: mapping.adSetName,
          creativeId: mapping.creativeId,
          creativeThumbnailUrl: mapping.thumbnailUrl || thumbnailUrl,
          adDestination: 'Direct Message',
        };
      }
    }

    // Direct referral from Meta webhook without prior cached mapping
    return {
      source: 'paid_ad',
      attributionStatus: 'verified_direct_referral',
      adId: adId || 'ad_referral_direct',
      adName: adTitle || (adId ? `Ad #${adId}` : 'Instagram Sponsored Ad'),
      creativeThumbnailUrl: thumbnailUrl,
      adDestination: 'Direct Message',
    };
  }

  /**
   * Resolves attribution for an Instagram comment by mapping the mediaId to synced ad creatives
   */
  async resolveCommentAttribution(
    workspaceId: string,
    instagramAccountId: string,
    mediaId: string
  ): Promise<AdAttributionResult> {
    if (!mediaId || mediaId === 'unknown') {
      return {
        source: 'unknown',
        attributionStatus: 'unknown',
      };
    }

    // Search cached ad mappings for matching effectiveInstagramMediaId or effectiveObjectStoryId
    const mappings = await InstagramAdMapping.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      $or: [
        { effectiveInstagramMediaId: mediaId },
        { effectiveObjectStoryId: mediaId },
        { effectiveObjectStoryId: { $regex: mediaId, $options: 'i' } },
      ],
    });

    if (mappings.length === 1) {
      const match = mappings[0];
      return {
        source: 'paid_ad',
        attributionStatus: 'verified_media_mapping',
        adId: match.adId,
        adName: match.adName,
        campaignId: match.campaignId,
        campaignName: match.campaignName,
        adSetId: match.adSetId,
        adSetName: match.adSetName,
        creativeId: match.creativeId,
        creativeThumbnailUrl: match.thumbnailUrl,
        adDestination: 'Instagram Post / Reel',
      };
    }

    if (mappings.length > 1) {
      const first = mappings[0];
      logger.info(
        `[AdAttribution] Media ${mediaId} mapped to ${mappings.length} ads: marked as ambiguous attribution`
      );
      return {
        source: 'paid_ad',
        attributionStatus: 'ambiguous',
        adId: first.adId,
        adName: `${first.adName} (+${mappings.length - 1} other ads)`,
        campaignId: first.campaignId,
        campaignName: first.campaignName,
        adSetId: first.adSetId,
        adSetName: first.adSetName,
        creativeId: first.creativeId,
        creativeThumbnailUrl: first.thumbnailUrl,
        adDestination: 'Instagram Post / Reel',
      };
    }

    // No ad mapping found -> classified as organic comment with unknown ad relationship
    return {
      source: 'organic',
      attributionStatus: 'unknown',
    };
  }

  /**
   * Resolves attribution for story interactions (mentions, replies, story shares)
   */
  async resolveStoryAttribution(
    workspaceId: string,
    instagramAccountId: string,
    storyMetadata: { storyId?: string; referral?: any }
  ): Promise<AdAttributionResult> {
    if (storyMetadata.referral) {
      const dmAttribution = await this.resolveDMAttribution(
        workspaceId,
        instagramAccountId,
        storyMetadata.referral
      );
      if (dmAttribution.source === 'paid_ad') {
        return dmAttribution;
      }
    }

    if (storyMetadata.storyId) {
      const mapping = await InstagramAdMapping.findOne({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        $or: [
          { effectiveInstagramMediaId: storyMetadata.storyId },
          { effectiveObjectStoryId: storyMetadata.storyId },
        ],
      });

      if (mapping) {
        return {
          source: 'paid_ad',
          attributionStatus: 'verified_media_mapping',
          adId: mapping.adId,
          adName: mapping.adName,
          campaignId: mapping.campaignId,
          campaignName: mapping.campaignName,
          adSetId: mapping.adSetId,
          adSetName: mapping.adSetName,
          creativeId: mapping.creativeId,
          creativeThumbnailUrl: mapping.thumbnailUrl,
          adDestination: 'Instagram Story Ad',
        };
      }
    }

    // Default: Organic story interaction
    return {
      source: 'organic',
      attributionStatus: 'unknown',
    };
  }
}

export const instagramAdAttributionService = new InstagramAdAttributionService();

