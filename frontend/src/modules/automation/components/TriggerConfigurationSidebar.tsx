import React from 'react';
import { PostReelCommentConfig } from './PostReelCommentConfig';
import { StoryReplyConfig } from './StoryReplyConfig';
import { UserSendsMessageConfig } from './UserSendsMessageConfig';
import { InstagramAdsConfig } from './InstagramAdsConfig';
import { LiveCommentsConfig } from './LiveCommentsConfig';
import { InstagramRefUrlConfig } from './InstagramRefUrlConfig';
import {
  FlowNodeData,
  PostReelCommentTriggerConfig,
  StoryReplyTriggerConfig,
  UserSendsMessageTriggerConfig,
  InstagramAdsTriggerConfig,
  LiveCommentsTriggerConfig,
  InstagramReferralUrlTriggerConfig,
} from '../types';

interface TriggerConfigurationSidebarProps {
  isOpen: boolean;
  triggerType: string;
  nodeData?: FlowNodeData;
  onSave: (updatedData: Partial<FlowNodeData>) => void;
  onClose: () => void;
  connectedAccountUsername?: string | null;
}

export const TriggerConfigurationSidebar: React.FC<TriggerConfigurationSidebarProps> = ({
  isOpen,
  triggerType,
  nodeData,
  onSave,
  onClose,
  connectedAccountUsername,
}) => {
  if (!isOpen) return null;

  const isInstagramRefUrl =
    triggerType === 'instagram_referral_url' ||
    triggerType === 'instagram_ref_url' ||
    triggerType.toLowerCase().includes('ref');

  const isLiveComments =
    !isInstagramRefUrl &&
    (triggerType === 'instagram_live_comments' ||
      triggerType === 'instagram_live_comment' ||
      triggerType.toLowerCase().includes('live'));

  const isPostOrReelComment =
    !isInstagramRefUrl &&
    !isLiveComments &&
    (triggerType === 'instagram_post_or_reel_comment' ||
      triggerType.toLowerCase().includes('post') ||
      triggerType.toLowerCase().includes('reel') ||
      (triggerType.toLowerCase().includes('comment') && !triggerType.toLowerCase().includes('live')));

  const isStoryReply =
    !isInstagramRefUrl &&
    !isLiveComments &&
    (triggerType === 'instagram_story_reply' ||
      triggerType.toLowerCase().includes('story'));

  const isUserSendsMessage =
    !isInstagramRefUrl &&
    !isLiveComments &&
    (triggerType === 'instagram_message' ||
      (triggerType.toLowerCase().includes('message') && !triggerType.toLowerCase().includes('live')) ||
      triggerType.toLowerCase().includes('user sends'));

  const isInstagramAds =
    !isInstagramRefUrl &&
    !isLiveComments &&
    (triggerType === 'instagram_ad_click' ||
      triggerType.toLowerCase().includes('ad'));

  // Find active trigger item if nodeData has multiple triggers
  const activeTrigger =
    nodeData?.triggers?.find(
      (t) =>
        t.type === triggerType ||
        t.id === nodeData?.activeTriggerId ||
        (isInstagramRefUrl && (t.type === 'instagram_ref_url' || t.type === 'instagram_referral_url' || t.type.includes('ref') || (t.name && t.name.toLowerCase().includes('ref')))) ||
        (isLiveComments && (t.type.includes('live') || t.name.toLowerCase().includes('live'))) ||
        (isInstagramAds && t.type === 'instagram_ad_click') ||
        (isPostOrReelComment && t.type === 'instagram_post_or_reel_comment') ||
        (isStoryReply && t.type === 'instagram_story_reply') ||
        (isUserSendsMessage && t.type === 'instagram_message')
    ) || nodeData?.trigger;

  const handlePostReelSave = (config: PostReelCommentTriggerConfig) => {
    onSave({
      title: 'When...',
      triggerType: 'User comments on your Post or Reel',
      trigger: {
        id: activeTrigger?.id || 'instagram_post_or_reel_comment',
        category: 'instagram',
        type: 'instagram_post_or_reel_comment',
        name: config.name,
        categoryLabel: 'Post or Reel Comments',
        selection_type: config.selection_type,
        media: config.media,
        current_step: config.current_step,
        step_1: config.step_1,
        step_2: config.step_2,
        step_3: config.step_3,
        configured: true,
      },
      triggerConfig: {
        selection_type: config.selection_type,
        media: config.media,
        step_1: config.step_1,
        step_2: config.step_2,
        step_3: config.step_3,
        include_keywords: config.step_2?.include_keywords || [],
        exclude_keywords: config.step_2?.exclude_keywords || [],
        public_reply_enabled: config.step_3?.public_reply_enabled ?? true,
        replies: config.step_3?.replies || [],
        triggerId: 'instagram_post_or_reel_comment',
        category: 'instagram',
        name: config.name,
      },
    });
  };

  const handleStoryReplySave = (config: StoryReplyTriggerConfig) => {
    onSave({
      title: 'When...',
      triggerType: 'User replies to your Story',
      trigger: {
        id: activeTrigger?.id || 'instagram_story_reply',
        category: 'instagram',
        type: 'instagram_story_reply',
        name: config.name,
        categoryLabel: 'Story Reply',
        story_selection: config.story_selection,
        story_id: config.story_id,
        selected_story: config.selected_story,
        reply_condition: config.reply_condition,
        keywords: config.keywords,
        delay_seconds: config.delay_seconds,
        automatically_like_replies: config.automatically_like_replies,
        configured: true,
      },
      triggerConfig: {
        story_selection: config.story_selection,
        story_id: config.story_id,
        reply_condition: config.reply_condition,
        keywords: config.keywords,
        delay_seconds: config.delay_seconds,
        automatically_like_replies: config.automatically_like_replies,
        triggerId: 'instagram_story_reply',
        category: 'instagram',
        name: config.name,
      },
    });
  };

  const handleUserSendsMessageSave = (config: UserSendsMessageTriggerConfig) => {
    onSave({
      title: 'When...',
      triggerType: 'User sends a message',
      trigger: {
        id: activeTrigger?.id || 'instagram_message',
        category: 'instagram',
        type: 'instagram_message',
        name: config.name,
        categoryLabel: 'Instagram Message',
        keywords: config.keywords,
        conditions: config.conditions,
        condition_logic: config.condition_logic,
        configured: true,
      },
      triggerConfig: {
        triggerId: 'instagram_message',
        category: 'instagram',
        name: config.name,
        keywords: config.keywords,
        conditions: config.conditions,
        condition_logic: config.condition_logic,
        configured: true,
      },
    });
    onClose();
  };

  const handleInstagramAdsSave = (config: InstagramAdsTriggerConfig) => {
    onSave({
      title: 'When...',
      triggerType: 'User clicks an Instagram Ad',
      trigger: {
        id: activeTrigger?.id || 'instagram_ad_click',
        category: 'instagram',
        type: 'instagram_ad_click',
        name: config.name,
        categoryLabel: 'Instagram Ads',
        configured: true,
      },
      triggerConfig: {
        triggerId: 'instagram_ad_click',
        category: 'instagram',
        name: config.name,
        configured: true,
      },
    });
    onClose();
  };

  const handleLiveCommentsSave = (config: LiveCommentsTriggerConfig) => {
    onSave({
      title: 'When...',
      triggerType: 'User comments on your Live',
      trigger: {
        id: activeTrigger?.id || 'instagram_live_comments',
        category: 'instagram',
        type: 'instagram_live_comments',
        name: config.trigger_name,
        trigger_name: config.trigger_name,
        categoryLabel: 'Live Comments',
        match_type: config.match_type,
        keywords: config.keywords,
        configured: true,
      },
      triggerConfig: {
        triggerId: 'instagram_live_comments',
        category: 'instagram',
        name: config.trigger_name,
        trigger_name: config.trigger_name,
        match_type: config.match_type,
        keywords: config.keywords,
        configured: true,
      },
    });
    onClose();
  };

  const handleRefUrlSave = (config: InstagramReferralUrlTriggerConfig) => {
    onSave({
      title: 'When...',
      triggerType: 'User clicks a referral link',
      trigger: {
        id: activeTrigger?.id || 'instagram_ref_url',
        category: 'instagram',
        type: 'instagram_ref_url',
        name: config.trigger_name,
        trigger_name: config.trigger_name,
        categoryLabel: 'Instagram Ref URL',
        referral_code: config.referral_code,
        referral_url: config.referral_url,
        additional_settings: config.additional_settings,
        custom_url: config.custom_url,
        custom_user_field_id: config.custom_user_field_id,
        custom_user_field_name: config.custom_user_field_name,
        configured: true,
      },
      triggerConfig: {
        triggerId: 'instagram_ref_url',
        category: 'instagram',
        name: config.trigger_name,
        trigger_name: config.trigger_name,
        referral_code: config.referral_code,
        referral_url: config.referral_url,
        additional_settings: config.additional_settings,
        custom_url: config.custom_url,
        custom_user_field_id: config.custom_user_field_id,
        custom_user_field_name: config.custom_user_field_name,
        configured: true,
      },
    });
    onClose();
  };

  return (
    <aside className="w-[350px] shrink-0 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30 shadow-lg flex flex-col animate-in slide-in-from-left duration-200">
      {isInstagramRefUrl && (
        <InstagramRefUrlConfig
          initialConfig={{
            name:
              activeTrigger?.trigger_name ||
              activeTrigger?.name ||
              'Instagram Ref URL #1',
            trigger_name:
              activeTrigger?.trigger_name ||
              activeTrigger?.name ||
              'Instagram Ref URL #1',
            referral_code:
              activeTrigger?.referral_code ||
              nodeData?.triggerConfig?.referral_code,
            referral_url:
              activeTrigger?.referral_url ||
              nodeData?.triggerConfig?.referral_url,
            additional_settings:
              activeTrigger?.additional_settings ??
              nodeData?.triggerConfig?.additional_settings ??
              false,
            custom_url:
              activeTrigger?.custom_url ||
              nodeData?.triggerConfig?.custom_url ||
              '',
            custom_user_field_id:
              activeTrigger?.custom_user_field_id ||
              nodeData?.triggerConfig?.custom_user_field_id,
            custom_user_field_name:
              activeTrigger?.custom_user_field_name ||
              nodeData?.triggerConfig?.custom_user_field_name,
            configured: Boolean(activeTrigger?.configured),
          }}
          onSave={handleRefUrlSave}
          onBack={onClose}
          connectedAccountUsername={connectedAccountUsername}
        />
      )}

      {isLiveComments && (
        <LiveCommentsConfig
          initialConfig={{
            name: 'User comments on your Live',
            trigger_name:
              activeTrigger?.trigger_name ||
              activeTrigger?.name ||
              'Live Comments #1',
            match_type: activeTrigger?.match_type || 'MESSAGE_IS',
            keywords:
              activeTrigger?.keywords ||
              nodeData?.triggerConfig?.keywords ||
              ['price', 'details', 'interested'],
            configured: Boolean(activeTrigger?.configured),
          }}
          onSave={handleLiveCommentsSave}
          onBack={onClose}
          connectedAccountUsername={connectedAccountUsername}
        />
      )}

      {isInstagramAds && (
        <InstagramAdsConfig
          initialConfig={{
            name: activeTrigger?.name || 'Instagram Ads #1',
            configured: Boolean(activeTrigger?.configured),
          }}
          onSave={handleInstagramAdsSave}
          onBack={onClose}
        />
      )}

      {isPostOrReelComment && (
        <PostReelCommentConfig
          initialConfig={{
            name: nodeData?.trigger?.name || nodeData?.triggerType || 'Post or Reel Comments #1',
            selection_type:
              nodeData?.trigger?.step_1?.selection_type ||
              nodeData?.trigger?.selection_type ||
              'SPECIFIC_POST_OR_REEL',
            media: nodeData?.trigger?.step_1?.media || nodeData?.trigger?.media,
            current_step: nodeData?.trigger?.current_step || 1,
            step_1: nodeData?.trigger?.step_1,
            step_2: nodeData?.trigger?.step_2,
            step_3: nodeData?.trigger?.step_3,
            configured: Boolean(nodeData?.trigger?.configured),
          }}
          onSave={handlePostReelSave}
          onBack={onClose}
          connectedAccountUsername={connectedAccountUsername}
        />
      )}

      {isStoryReply && (
        <StoryReplyConfig
          initialConfig={{
            name: nodeData?.trigger?.name || nodeData?.triggerType || 'Story Reply #1',
            story_selection: nodeData?.trigger?.story_selection || 'ALL_STORIES',
            story_id: nodeData?.trigger?.story_id,
            selected_story: nodeData?.trigger?.selected_story,
            reply_condition: nodeData?.trigger?.reply_condition || 'REPLY_ANY_WORD_OR_REACTION',
            keywords: nodeData?.trigger?.keywords || ['Price', 'Details', 'Interested', 'Hello'],
            delay_seconds: nodeData?.trigger?.delay_seconds ?? 0,
            automatically_like_replies: nodeData?.trigger?.automatically_like_replies ?? false,
            configured: Boolean(nodeData?.trigger?.configured),
          }}
          onSave={handleStoryReplySave}
          onBack={onClose}
          connectedAccountUsername={connectedAccountUsername}
        />
      )}

      {isUserSendsMessage && (
        <UserSendsMessageConfig
          initialConfig={{
            name: nodeData?.trigger?.name || 'User sends a message',
            keywords: nodeData?.trigger?.keywords || nodeData?.triggerConfig?.keywords || [],
            conditions: nodeData?.trigger?.conditions || nodeData?.triggerConfig?.conditions || [],
            condition_logic: 'AND',
            configured: Boolean(nodeData?.trigger?.configured),
          }}
          onSave={handleUserSendsMessageSave}
          onBack={onClose}
          connectedAccountUsername={connectedAccountUsername}
        />
      )}
    </aside>
  );
};

