import axios, { AxiosInstance } from 'axios';
import { env } from '../config/env.js';
import { MetaApiError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { resolvePublicMediaUrl } from '../utils/public-url.js';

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

export type MetaGenericTemplateButton =
  | {
      type: 'web_url';
      url: string;
      title: string;
    }
  | {
      type: 'postback';
      title: string;
      payload: string;
    };

export interface MetaGenericTemplateElement {
  title: string;
  subtitle?: string;
  image_url?: string;
  default_action?: {
    type: 'web_url';
    url: string;
  };
  buttons?: MetaGenericTemplateButton[];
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

    const response = await this.client.post(`/${instagramAccountId}/messages`, payload, {
      timeout: 30000,
    });
    return response.data;
  }

  /**
   * Normalizes and sanitizes up to 3 Meta interactive template buttons.
   */
  private buildTemplateButtons(buttons: MetaGenericTemplateButton[]) {
    return buttons.slice(0, 3).map((btn) => {
      if (btn.type === 'web_url') {
        return {
          type: 'web_url',
          url: btn.url,
          title: (btn.title || 'View').substring(0, 20),
        };
      }
      return {
        type: 'postback',
        title: (btn.title || 'Select').substring(0, 20),
        payload: btn.payload || btn.title || 'BTN_CLICK',
      };
    });
  }

  /**
   * Normalizes and sanitizes Generic Template elements for Meta Graph API limits.
   */
  private buildGenericTemplateElements(elements: MetaGenericTemplateElement[]) {
    return elements.slice(0, 10).map((el) => {
      const elObj: any = {
        title: (el.title || ' ').substring(0, 80),
      };
      if (el.subtitle) {
        elObj.subtitle = el.subtitle.substring(0, 80);
      }
      if (el.image_url) {
        elObj.image_url = resolvePublicMediaUrl(el.image_url);
      }
      if (el.default_action) {
        elObj.default_action = el.default_action;
      }
      if (el.buttons && el.buttons.length > 0) {
        elObj.buttons = this.buildTemplateButtons(el.buttons);
      }
      return elObj;
    });
  }

  /**
   * Sends an official Instagram Button Template message (text + up to 3 interactive buttons)
   */
  async sendButtonTemplate(
    instagramAccountId: string,
    recipientIgsid: string,
    text: string,
    buttons: MetaGenericTemplateButton[]
  ): Promise<MetaSendMessageResponse> {
    const payload = {
      recipient: {
        id: recipientIgsid,
      },
      message: {
        attachment: {
          type: 'template',
          payload: {
            template_type: 'button',
            text: (text || ' ').substring(0, 640),
            buttons: this.buildTemplateButtons(buttons),
          },
        },
      },
    };

    logger.info(
      `[MetaApiService] Sending button template (${buttons.length} buttons) to ${recipientIgsid}`
    );
    const response = await this.client.post(`/${instagramAccountId}/messages`, payload, {
      timeout: 30000,
    });
    return response.data;
  }

  /**
   * Sends an official Instagram generic template message (Card or Carousel of cards)
   * Elements array: 1 card = single card, 2-10 cards = horizontal swipeable carousel
   */
  async sendGenericTemplate(
    instagramAccountId: string,
    recipientIgsid: string,
    elements: MetaGenericTemplateElement[]
  ): Promise<MetaSendMessageResponse> {
    const payload = {
      recipient: {
        id: recipientIgsid,
      },
      message: {
        attachment: {
          type: 'template',
          payload: {
            template_type: 'generic',
            elements: this.buildGenericTemplateElements(elements),
          },
        },
      },
    };

    logger.info(
      `[MetaApiService] Sending generic template (${elements.length} cards) to ${recipientIgsid}`
    );
    const response = await this.client.post(`/${instagramAccountId}/messages`, payload, {
      timeout: 30000,
    });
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

    const response = await this.client.post(`/${instagramAccountId}/messages`, payload, {
      timeout: 60000,
    });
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

    const response = await this.client.post(`/${instagramAccountId}/messages`, payload, {
      timeout: 60000,
    });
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

    const response = await this.client.post(`/${instagramAccountId}/messages`, payload, {
      timeout: 60000,
    });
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
   * Sends an official Instagram Button Template (text + interactive buttons) as a Private Reply to a comment
   */
  async sendPrivateReplyButtonTemplateToComment(
    instagramAccountId: string,
    commentId: string,
    text: string,
    buttons: MetaGenericTemplateButton[]
  ): Promise<MetaSendMessageResponse> {
    const payload = {
      recipient: {
        comment_id: commentId,
      },
      message: {
        attachment: {
          type: 'template',
          payload: {
            template_type: 'button',
            text: (text || ' ').substring(0, 640),
            buttons: this.buildTemplateButtons(buttons),
          },
        },
      },
    };

    logger.info(
      `[MetaApiService] Sending private reply button template (${buttons.length} buttons) to comment ${commentId}`
    );
    const response = await this.client.post(`/${instagramAccountId}/messages`, payload, {
      timeout: 30000,
    });
    return response.data;
  }

  /**
   * Sends an official Instagram Generic Template (with interactive buttons) as a Private Reply to a comment
   */
  async sendPrivateReplyTemplateToComment(
    instagramAccountId: string,
    commentId: string,
    elements: MetaGenericTemplateElement[]
  ): Promise<MetaSendMessageResponse> {
    const payload = {
      recipient: {
        comment_id: commentId,
      },
      message: {
        attachment: {
          type: 'template',
          payload: {
            template_type: 'generic',
            elements: this.buildGenericTemplateElements(elements),
          },
        },
      },
    };

    logger.info(
      `[MetaApiService] Sending private reply generic template (${elements.length} cards) to comment ${commentId}`
    );
    const response = await this.client.post(`/${instagramAccountId}/messages`, payload, {
      timeout: 30000,
    });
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

  /**
   * Checks whether an Instagram user follows the connected business account via Meta Graph API
   */
  async checkFollowerStatus(
    igsid: string
  ): Promise<{ status: 'follows' | 'not_follows' | 'unavailable'; isFollower?: boolean; warning?: string }> {
    try {
      const response = await this.client.get(`/${igsid}`, {
        params: {
          fields: 'is_user_follow_business,name,username',
        },
      });

      if (response.data && typeof response.data.is_user_follow_business === 'boolean') {
        const isFollower = response.data.is_user_follow_business;
        return {
          status: isFollower ? 'follows' : 'not_follows',
          isFollower,
        };
      }

      return {
        status: 'unavailable',
        warning: 'Follower relationship data is not exposed by Meta API for this contact.',
      };
    } catch (err: any) {
      logger.warn(`[MetaApiService] checkFollowerStatus for ${igsid} failed: ${err.message}`);
      return {
        status: 'unavailable',
        warning: `Meta API follower check unavailable: ${err.response?.data?.error?.message || err.message}`,
      };
    }
  }

  /**
   * Sets Instagram Conversation Starters (Ice Breakers) via Messenger Profile API
   */
  async setIceBreakers(
    instagramAccountId: string,
    questions: Array<{ question: string; payload: string }>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const formattedIceBreakers = questions.map((q) => ({
        question: q.question,
        payload: q.payload,
      }));

      // Try setting on the Instagram Account ID endpoint
      const response = await this.client.post(
        `/${instagramAccountId}/messenger_profile`,
        {
          platform: 'instagram',
          ice_breakers: formattedIceBreakers,
        },
        {
          params: { platform: 'instagram' },
        }
      );

      logger.info(`[MetaApiService] Successfully set ice breakers for ${instagramAccountId}:`, response.data);
      return { success: true };
    } catch (err: any) {
      logger.warn(`[MetaApiService] Failed to set ice breakers for ${instagramAccountId}: ${err.message}`);
      // Fallback attempt on /me/messenger_profile
      try {
        await this.client.post(
          `/me/messenger_profile`,
          {
            platform: 'instagram',
            ice_breakers: questions.map((q) => ({
              question: q.question,
              payload: q.payload,
            })),
          },
          {
            params: { platform: 'instagram' },
          }
        );
        return { success: true };
      } catch (meErr: any) {
        return {
          success: false,
          error: err.response?.data?.error?.message || err.message,
        };
      }
    }
  }

  /**
   * Clears Ice Breakers
   */
  async deleteIceBreakers(instagramAccountId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.client.delete(`/${instagramAccountId}/messenger_profile`, {
        params: {
          platform: 'instagram',
        },
        data: {
          fields: ['ice_breakers'],
        },
      });
      logger.info(`[MetaApiService] Deleted ice breakers for ${instagramAccountId}`);
      return { success: true };
    } catch (err: any) {
      logger.warn(`[MetaApiService] Failed to delete ice breakers for ${instagramAccountId}: ${err.message}`);
      return { success: false, error: err.response?.data?.error?.message || err.message };
    }
  }

  /**
   * Sets Persistent Menu (Main Menu)
   */
  async setPersistentMenu(
    instagramAccountId: string,
    menuItems: Array<{ title: string; payload?: string; url?: string; webUrl?: string; type?: string }>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const callToActions = menuItems.map((item) => {
        const targetUrl = item.url || item.webUrl;
        if (targetUrl || item.type === 'web_url') {
          return {
            type: 'web_url',
            title: (item.title || '').substring(0, 30),
            url: targetUrl || 'https://instagram.com',
          };
        }
        return {
          type: 'postback',
          title: (item.title || '').substring(0, 30),
          payload: item.payload || `MAIN_MENU_${(item as any).id || (item.title || '').toUpperCase().replace(/\s+/g, '_')}`,
        };
      });

      await this.client.post(
        `/${instagramAccountId}/messenger_profile`,
        {
          platform: 'instagram',
          persistent_menu: [
            {
              locale: 'default',
              call_to_actions: callToActions,
            },
          ],
        },
        {
          params: { platform: 'instagram' },
        }
      );
      logger.info(`[MetaApiService] Set persistent menu for ${instagramAccountId}`);
      return { success: true };
    } catch (err: any) {
      logger.warn(`[MetaApiService] Failed to set persistent menu for ${instagramAccountId}: ${err.message}`);
      return { success: false, error: err.response?.data?.error?.message || err.message };
    }
  }

  /**
   * Clears Persistent Menu (Main Menu)
   */
  async deletePersistentMenu(instagramAccountId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.client.delete(`/${instagramAccountId}/messenger_profile`, {
        params: {
          platform: 'instagram',
        },
        data: {
          fields: ['persistent_menu'],
        },
      });
      logger.info(`[MetaApiService] Deleted persistent menu for ${instagramAccountId}`);
      return { success: true };
    } catch (err: any) {
      logger.warn(`[MetaApiService] Failed to delete persistent menu for ${instagramAccountId}: ${err.message}`);
      return { success: false, error: err.response?.data?.error?.message || err.message };
    }
  }
}


