import { TriggerOption } from '../types';

export const INSTAGRAM_TRIGGERS: TriggerOption[] = [
  {
    id: 'instagram_post_or_reel_comment',
    category: 'instagram',
    categoryLabel: 'Post or Reel Comments',
    name: 'User comments on your Post or Reel',
  },
  {
    id: 'instagram_story_reply',
    category: 'instagram',
    categoryLabel: 'Story Reply',
    name: 'User replies to your Story',
  },
  {
    id: 'instagram_message',
    category: 'instagram',
    categoryLabel: 'Instagram Message',
    name: 'User sends a message',
  },
  {
    id: 'instagram_ad_click',
    category: 'instagram',
    categoryLabel: 'Instagram Ads',
    name: 'User clicks an Instagram Ad',
  },
  {
    id: 'instagram_live_comment',
    category: 'instagram',
    categoryLabel: 'Live Comments',
    name: 'User comments on your Live',
  },
  {
    id: 'instagram_ref_url',
    category: 'instagram',
    categoryLabel: 'Instagram Ref URL',
    name: 'User clicks a referral link',
  },
];

export const CONTACT_EVENT_TRIGGERS: TriggerOption[] = [
  {
    id: 'contact_created',
    category: 'contact_event',
    categoryLabel: 'Contact Event',
    name: 'New contact created',
  },
  {
    id: 'custom_field_changed',
    category: 'contact_event',
    categoryLabel: 'Contact Event',
    name: 'Custom field value is changed',
  },
  {
    id: 'system_field_changed',
    category: 'contact_event',
    categoryLabel: 'Contact Event',
    name: 'System field value is changed',
  },
  {
    id: 'tag_applied',
    category: 'contact_event',
    categoryLabel: 'Contact Event',
    name: 'Tag is applied to a contact',
  },
  {
    id: 'tag_removed',
    category: 'contact_event',
    categoryLabel: 'Contact Event',
    name: 'Tag is removed from a contact',
  },
  {
    id: 'sequence_subscribed',
    category: 'contact_event',
    categoryLabel: 'Contact Event',
    name: 'Contact subscribed to a sequence',
  },
  {
    id: 'sequence_unsubscribed',
    category: 'contact_event',
    categoryLabel: 'Contact Event',
    name: 'Contact unsubscribed from a sequence',
  },
  {
    id: 'datetime_occurred',
    category: 'contact_event',
    categoryLabel: 'Contact Event',
    name: 'Date/Time occurred',
  },
];

