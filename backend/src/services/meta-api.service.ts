import axios, { AxiosInstance } from 'axios';
import { env } from '../config/env.js';
import { MetaApiError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export interface MetaProfileResponse {
  id: string;
  username: string;
  name?: string;
  profile_picture_url?: string;
  followers_count?: number;
  media_count?: number;
}

export interface MetaSendMessageResponse {
  recipient_id: string;
  message_id: string;
}

export interface MetaCommentReplyResponse {
  id: string;
}

export class MetaApiService {
  private client: AxiosInstance;
  private accessToken: string;
  private apiVersion: string;

  constructor(accessToken: string) {
    this.accessToken = accessToken;
    this.apiVersion = env.META_GRAPH_API_VERSION || 'v21.0';

    this.client = axios.create({
      baseURL: `https://graph.facebook.com/${this.apiVersion}`,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor to attach bearer token
    this.client.interceptors.request.use((config) => {
      config.headers['Authorization'] = `Bearer ${this.accessToken}`;
      return config;
    });

    // Response interceptor for error normalization
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        const metaError = error.response?.data?.error;
        if (metaError) {
          logger.error('Meta Graph API returned an error:', {
            code: metaError.code,
            subcode: metaError.error_subcode,
            type: metaError.type,
            message: metaError.message,
          });
          throw new MetaApiError(
            metaError.message || 'Meta API request failed',
            error.response?.status || 400,
            metaError
          );
        }
        throw new MetaApiError(error.message || 'Meta API network error', 500);
      }
    );
  }

  /**
   * Validates access token and fetches Instagram business profile
   */
  async getInstagramProfile(instagramAccountId: string): Promise<MetaProfileResponse> {
    const response = await this.client.get(`/${instagramAccountId}`, {
      params: {
        fields: 'id,username,name,profile_picture_url,followers_count,media_count',
      },
    });
    return response.data;
  }

  /**
   * Fetches the user or debug token information
   */
  async debugToken(appId?: string, appSecret?: string) {
    const metaAppId = appId || env.META_APP_ID;
    const metaAppSecret = appSecret || env.META_APP_SECRET;

    if (!metaAppId || !metaAppSecret) {
      // Fallback: Test with /me
      const meResponse = await this.client.get('/me', {
        params: { fields: 'id,name' },
      });
      return { isValid: true, data: meResponse.data };
    }

    const appToken = `${metaAppId}|${metaAppSecret}`;
    const response = await this.client.get('/debug_token', {
      params: {
        input_token: this.accessToken,
        access_token: appToken,
      },
    });
    return response.data;
  }

  /**
   * Sends an official Instagram direct message reply (recipient must be an IGSID)
   */
  async sendDirectMessage(
    instagramAccountId: string,
    recipientIgsid: string,
    text: string,
    quickReplies?: Array<{ title: string; payload: string }>,
    tag?: string
  ): Promise<MetaSendMessageResponse> {
    const messageObj: any = {
      text: text,
    };

    if (quickReplies && quickReplies.length > 0) {
      messageObj.quick_replies = quickReplies.map((qr) => ({
        content_type: 'text',
        title: (qr.title || '').substring(0, 20),
        payload: qr.payload || qr.title,
      }));
    }

    const payload: any = {
      recipient: {
        id: recipientIgsid,
      },
      message: messageObj,
    };

    if (tag) {
      payload.messaging_type = 'MESSAGE_TAG';
      payload.tag = tag;
    }

    try {
      const response = await this.client.post(`/${instagramAccountId}/messages`, payload);
      return response.data;
    } catch (err: any) {
      // If outside standard window and no tag was set, try with HUMAN_AGENT tag (extends window to 7 days)
      if (!tag && (err.message?.includes('24') || err.message?.includes('window') || err.message?.includes('outside'))) {
        try {
          payload.messaging_type = 'MESSAGE_TAG';
          payload.tag = 'HUMAN_AGENT';
          const retryRes = await this.client.post(`/${instagramAccountId}/messages`, payload);
          return retryRes.data;
        } catch {
          // If retry fails, throw original error
        }
      }
      throw err;
    }
  }

  /**
   * Sends an official Instagram image direct message attachment (recipient must be an IGSID)
   */
  async sendImageMessage(
    instagramAccountId: string,
    recipientIgsid: string,
    imageUrl: string
  ): Promise<MetaSendMessageResponse> {
    const payload = {
      recipient: {
        id: recipientIgsid,
      },
      message: {
        attachment: {
          type: 'image',
          payload: {
            url: imageUrl,
          },
        },
      },
    };

    const response = await this.client.post(`/${instagramAccountId}/messages`, payload);
    return response.data;
  }

  /**
   * Sends an official Instagram audio direct message attachment (recipient must be an IGSID)
   */
  async sendAudioMessage(
    instagramAccountId: string,
    recipientIgsid: string,
    audioUrl: string
  ): Promise<MetaSendMessageResponse> {
    const payload = {
      recipient: {
        id: recipientIgsid,
      },
      message: {
        attachment: {
          type: 'audio',
          payload: {
            url: audioUrl,
          },
        },
      },
    };

    const response = await this.client.post(`/${instagramAccountId}/messages`, payload);
    return response.data;
  }

  /**
   * Sends an official Instagram video direct message attachment (recipient must be an IGSID)
   */
  async sendVideoMessage(
    instagramAccountId: string,
    recipientIgsid: string,
    videoUrl: string
  ): Promise<MetaSendMessageResponse> {
    const payload = {
      recipient: {
        id: recipientIgsid,
      },
      message: {
        attachment: {
          type: 'video',
          payload: {
            url: videoUrl,
          },
        },
      },
    };

    const response = await this.client.post(`/${instagramAccountId}/messages`, payload);
    return response.data;
  }

  /**
   * Sends a file/document attachment through Instagram messaging if supported
   */
  async sendFileMessage(
    instagramAccountId: string,
    recipientIgsid: string,
    fileUrl: string
  ): Promise<MetaSendMessageResponse> {
    const payload = {
      recipient: {
        id: recipientIgsid,
      },
      message: {
        attachment: {
          type: 'file',
          payload: {
            url: fileUrl,
          },
        },
      },
    };

    const response = await this.client.post(`/${instagramAccountId}/messages`, payload);
    return response.data;
  }

  /**
   * Replies to an Instagram post comment
   */
  async replyToComment(commentId: string, message: string): Promise<MetaCommentReplyResponse> {
    const response = await this.client.post(`/${commentId}/replies`, {
      message,
    });
    return response.data;
  }

  /**
   * Sends an official Instagram private direct message reply to a comment
   */
  async sendPrivateReplyToComment(
    instagramAccountId: string,
    commentId: string,
    text: string
  ): Promise<MetaSendMessageResponse> {
    const payload = {
      recipient: {
        comment_id: commentId,
      },
      message: {
        text,
      },
    };

    const response = await this.client.post(`/${instagramAccountId}/messages`, payload);
    return response.data;
  }

  /**
   * Fetches conversations from Meta Graph API
   */
  async getConversations(instagramAccountId: string, limit = 20) {
    const response = await this.client.get(`/${instagramAccountId}/conversations`, {
      params: {
        fields: 'id,updated_time,participants,messages.limit(1){id,message,created_time,from}',
        limit,
      },
    });
    return response.data;
  }

  /**
   * Fetches messages for a specific conversation
   */
  async getMessages(conversationId: string, limit = 25) {
    const response = await this.client.get(`/${conversationId}/messages`, {
      params: {
        fields: 'id,created_time,from,to,message,attachments',
        limit,
      },
    });
    return response.data;
  }

  /**
   * Resolves real Instagram usernames for messaging participants by querying
   * Meta's /{instagramAccountId}/conversations endpoint.
   */
  async getParticipantUsernames(instagramAccountId: string): Promise<Map<string, string>> {
    const usernameMap = new Map<string, string>();
    try {
      const response = await this.client.get(`/${instagramAccountId}/conversations`, {
        params: {
          fields: 'id,updated_time,participants',
          limit: 25,
        },
      });

      const convs = response.data?.data || [];
      for (const conv of convs) {
        const participants = conv.participants?.data || [];
        for (const p of participants) {
          if (p.id && p.username && p.id !== instagramAccountId) {
            usernameMap.set(p.id, p.username);
          }
        }
      }
    } catch (err: any) {
      logger.warn(`Could not resolve participant usernames from Meta API: ${err.message}`);
    }
    return usernameMap;
  }

  /**
   * Fetches real participant profile details (username, name, profile picture)
   * from Meta Graph API using the IGSID or connected business account.
   */
  async getParticipantProfile(
    igsid: string,
    officialAccountId?: string
  ): Promise<{ username?: string; name?: string; profilePic?: string }> {
    // Attempt 1: Query IGSID directly via graph.facebook.com
    try {
      const response = await this.client.get(`/${igsid}`, {
        params: {
          fields: 'name,username,profile_pic',
        },
      });
      if (response.data) {
        return {
          username: response.data.username,
          name: response.data.name,
          profilePic: response.data.profile_pic,
        };
      }
    } catch (e: any) {
      logger.debug(`Could not resolve IGSID direct profile for ${igsid}: ${e.message}`);
    }

    // Attempt 2: Query conversation participants list
    if (officialAccountId) {
      try {
        const response = await this.client.get(`/${officialAccountId}/conversations`, {
          params: {
            fields: 'id,participants{id,username,name,profile_pic,profile_picture_url}',
            limit: 25,
          },
        });
        const convs = response.data?.data || [];
        for (const conv of convs) {
          const participants = conv.participants?.data || [];
          for (const p of participants) {
            if (p.id === igsid) {
              const pic = p.profile_pic || p.profile_picture_url;
              return {
                username: p.username,
                name: p.name,
                profilePic: pic,
              };
            }
          }
        }
      } catch (err: any) {
        logger.debug(`Could not resolve participant from conversations: ${err.message}`);
      }
    }

    return {};
  }

  /**
   * Fetches real media (posts, reels, carousels) for the connected Instagram account
   */
  async getMedia(instagramAccountId: string, limit = 30) {
    const response = await this.client.get(`/${instagramAccountId}/media`, {
      params: {
        fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,media_product_type',
        limit,
      },
    });
    return response.data;
  }

  /**
   * Fetches active stories for the connected Instagram account
   */
  async getStories(instagramAccountId: string) {
    try {
      const response = await this.client.get(`/${instagramAccountId}/stories`, {
        params: {
          fields: 'id,media_type,media_url,thumbnail_url,timestamp,permalink',
        },
      });
      return response.data;
    } catch (e: any) {
      // If no active stories or permissions, return empty array gracefully
      return { data: [] };
    }
  }

  /**
   * Send conversion event(s) to Meta Conversions API (CAPI)
   */
  async sendConversionEvent(pixelOrDatasetId: string, events: any[], testEventCode?: string) {
    const payload: any = {
      data: events,
    };
    if (testEventCode) {
      payload.test_event_code = testEventCode;
    }
    const response = await this.client.post(`/${pixelOrDatasetId}/events`, payload);
    return response.data;
  }
}

