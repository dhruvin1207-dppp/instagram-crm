import mongoose from 'mongoose';
import axios from 'axios';
import { InstagramAccount } from '../../models/InstagramAccount.js';
import { InstagramAdMapping } from '../../models/InstagramAdMapping.js';
import { decrypt } from '../../utils/crypto.js';
import { logger } from '../../utils/logger.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

export interface SyncAdsResult {
  success: boolean;
  syncedAdsCount: number;
  adAccountsCount: number;
  campaignsCount: number;
  adSetsCount: number;
  lastSyncedAt: Date;
  permissionWarning?: string;
}

export class InstagramAdSyncService {
  /**
   * Synchronizes active Meta Ads, Campaigns, Ad Sets, and Creatives from Meta Marketing API
   */
  async syncAdsForWorkspace(
    workspaceId: string,
    instagramAccountId?: string
  ): Promise<SyncAdsResult> {
    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      connectionStatus: 'connected',
    };
    if (instagramAccountId && instagramAccountId !== 'all') {
      query._id = new mongoose.Types.ObjectId(instagramAccountId);
    }

    const accounts = await InstagramAccount.find(query);
    if (!accounts.length) {
      throw new NotFoundError(
        'No connected Instagram account found in this workspace to synchronize ads.'
      );
    }

    let totalSyncedAds = 0;
    const campaignsSet = new Set<string>();
    const adSetsSet = new Set<string>();
    const adAccountsSet = new Set<string>();
    let permissionWarning: string | undefined;

    for (const account of accounts) {
      try {
        let plainToken = '';
        try {
          plainToken = decrypt(account.encryptedAccessToken);
        } catch {
          logger.warn(`Could not decrypt token for account @${account.username}`);
          continue;
        }

        // Mock test environment support
        if (plainToken.startsWith('mock_')) {
          // In test/mock mode, seed realistic ad mapping fixtures
          const mockAdMappings = [
            {
              workspaceId: account.workspaceId,
              instagramAccountId: account._id,
              adAccountId: 'act_1020304050',
              campaignId: 'camp_autumn_sale_2026',
              campaignName: 'Autumn Sale 2026 Promo',
              adSetId: 'adset_retargeting_us',
              adSetName: 'IG Story & Reels Retargeting',
              adId: 'ad_987654321',
              adName: 'Autumn Promo 50% Off Reel',
              creativeId: 'creative_reel_101',
              effectiveInstagramMediaId: '17937099999999999',
              effectiveObjectStoryId: '17841437974108087_17937099999999999',
              thumbnailUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=300',
              adStatus: 'ACTIVE',
              lastSyncedAt: new Date(),
            },
            {
              workspaceId: account.workspaceId,
              instagramAccountId: account._id,
              adAccountId: 'act_1020304050',
              campaignId: 'camp_product_launch',
              campaignName: 'Brand Product Launch',
              adSetId: 'adset_lookalike_1pct',
              adSetName: 'Lookalike 1% Engaged Users',
              adId: 'ad_123456789',
              adName: 'Brand Story Ad Carousel',
              creativeId: 'creative_story_202',
              effectiveInstagramMediaId: '17937088888888888',
              effectiveObjectStoryId: '17841437974108087_17937088888888888',
              thumbnailUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=300',
              adStatus: 'ACTIVE',
              lastSyncedAt: new Date(),
            },
          ];

          for (const m of mockAdMappings) {
            await InstagramAdMapping.findOneAndUpdate(
              {
                workspaceId: m.workspaceId,
                adId: m.adId,
              },
              m,
              { upsert: true, new: true }
            );
            totalSyncedAds++;
            campaignsSet.add(m.campaignId);
            adSetsSet.add(m.adSetId);
            adAccountsSet.add(m.adAccountId);
          }
          continue;
        }

        // Real Meta Marketing API query
        const apiVersion = process.env.META_GRAPH_API_VERSION || 'v21.0';
        const client = axios.create({
          baseURL: `https://graph.facebook.com/${apiVersion}`,
          timeout: 15000,
          headers: {
            Authorization: `Bearer ${plainToken}`,
            'Content-Type': 'application/json',
          },
        });

        // 1. Fetch accessible Ad Accounts
        let adAccounts: any[] = [];
        try {
          const adAccountsRes = await client.get('/me/adaccounts', {
            params: {
              fields: 'id,name,account_id,account_status',
              limit: 50,
            },
          });
          adAccounts = adAccountsRes.data?.data || [];
        } catch (adAccErr: any) {
          const msg = adAccErr.response?.data?.error?.message || adAccErr.message;
          logger.warn(`Could not fetch /me/adaccounts for account @${account.username}: ${msg}`);
          permissionWarning =
            'Meta user token does not have ads_read or access to ad accounts. Please ensure the connected Facebook/Instagram user has Advertiser or Admin access in Meta Business Manager.';
          continue;
        }

        for (const adAcc of adAccounts) {
          const adAccountId = adAcc.id; // e.g. "act_12345678"
          adAccountsSet.add(adAccountId);

          // 2. Fetch Ads with Campaign, AdSet and Creative fields
          try {
            const adsRes = await client.get(`/${adAccountId}/ads`, {
              params: {
                fields:
                  'id,name,effective_status,campaign{id,name},adset{id,name},creative{id,name}',
                limit: 100,
              },
            });

            const ads = adsRes.data?.data || [];

            for (const ad of ads) {
              const creativeId = ad.creative?.id;
              let effectiveInstagramMediaId: string | undefined;
              let effectiveObjectStoryId: string | undefined;
              let thumbnailUrl: string | undefined;

              // 3. Fetch Creative mapping details if available
              if (creativeId) {
                try {
                  const creativeRes = await client.get(`/${creativeId}`, {
                    params: {
                      fields:
                        'id,name,effective_instagram_media_id,effective_object_story_id,object_story_id,instagram_actor_id,thumbnail_url,image_url',
                    },
                  });
                  const cData = creativeRes.data || {};
                  effectiveInstagramMediaId = cData.effective_instagram_media_id;
                  effectiveObjectStoryId =
                    cData.effective_object_story_id || cData.object_story_id;
                  thumbnailUrl = cData.thumbnail_url || cData.image_url;
                } catch (cErr: any) {
                  logger.debug(`Could not fetch creative details for ${creativeId}: ${cErr.message}`);
                }
              }

              const mappingData = {
                workspaceId: account.workspaceId,
                instagramAccountId: account._id,
                adAccountId,
                campaignId: ad.campaign?.id || 'unknown_campaign',
                campaignName: ad.campaign?.name || 'Unnamed Campaign',
                adSetId: ad.adset?.id || 'unknown_adset',
                adSetName: ad.adset?.name || 'Unnamed Ad Set',
                adId: ad.id,
                adName: ad.name || `Ad #${ad.id}`,
                creativeId,
                creativeName: ad.creative?.name,
                effectiveInstagramMediaId,
                effectiveObjectStoryId,
                thumbnailUrl,
                adStatus: ad.effective_status || 'ACTIVE',
                lastSyncedAt: new Date(),
              };

              await InstagramAdMapping.findOneAndUpdate(
                {
                  workspaceId: account.workspaceId,
                  adId: ad.id,
                },
                mappingData,
                { upsert: true, new: true }
              );

              totalSyncedAds++;
              if (ad.campaign?.id) campaignsSet.add(ad.campaign.id);
              if (ad.adset?.id) adSetsSet.add(ad.adset.id);
            }
          } catch (adsErr: any) {
            logger.warn(
              `Error querying ads for ${adAccountId} on @${account.username}: ${adsErr.message}`
            );
          }
        }
      } catch (accErr: any) {
        logger.error(`Failed to sync ads for account ${account._id}: ${accErr.message}`);
      }
    }

    return {
      success: true,
      syncedAdsCount: totalSyncedAds,
      adAccountsCount: adAccountsSet.size,
      campaignsCount: campaignsSet.size,
      adSetsCount: adSetsSet.size,
      lastSyncedAt: new Date(),
      permissionWarning,
    };
  }

  /**
   * Retrieves unique campaigns and ads for filter dropdowns
   */
  async getCampaignsAndAds(workspaceId: string) {
    const mappings = await InstagramAdMapping.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    }).sort({ campaignName: 1 });

    const campaignsMap = new Map<string, string>();
    const adSetsMap = new Map<string, string>();
    const adsList: Array<{ id: string; name: string; campaignId: string; adSetId: string }> = [];

    for (const m of mappings) {
      if (m.campaignId && m.campaignName) {
        campaignsMap.set(m.campaignId, m.campaignName);
      }
      if (m.adSetId && m.adSetName) {
        adSetsMap.set(m.adSetId, m.adSetName);
      }
      adsList.push({
        id: m.adId,
        name: m.adName,
        campaignId: m.campaignId,
        adSetId: m.adSetId,
      });
    }

    return {
      campaigns: Array.from(campaignsMap.entries()).map(([id, name]) => ({ id, name })),
      adSets: Array.from(adSetsMap.entries()).map(([id, name]) => ({ id, name })),
      ads: adsList,
    };
  }
}

export const instagramAdSyncService = new InstagramAdSyncService();

