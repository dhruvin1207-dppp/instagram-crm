import { AutomationTemplate } from '../types';

export const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  {
    id: 'auto-dm-links-from-comments',
    title: 'Auto-DM links from comments',
    description: 'Send a link when people comment on a post or reel.',
    goal: 'traffic',
    triggerCategory: 'comment',
    isPopular: true,
    isQuickAutomation: true,
    nodes: [
      {
        id: 'node_trigger_1',
        type: 'triggerNode',
        position: { x: 100, y: 150 },
        data: {
          title: 'When...',
          triggerType: 'User comments on a post or reel',
          triggerConfig: {
            postType: 'specific_or_all',
            keywords: ['link', 'send', 'info', 'me'],
            matchType: 'contains',
          },
        },
      },
      {
        id: 'node_ig_1',
        type: 'instagramNode',
        position: { x: 500, y: 150 },
        data: {
          title: 'Instagram',
          subtitle: 'Send Message',
          messageText: 'Hey there! 👋 Thanks for your comment! Here is the link you requested:',
          buttons: [
            {
              id: 'btn_1',
              title: 'Get Free Access 🚀',
              url: 'https://example.com/special-offer',
            },
          ],
        },
      },
      {
        id: 'node_action_1',
        type: 'actionNode',
        position: { x: 900, y: 150 },
        data: {
          title: 'Actions',
          actions: [
            { type: 'add_tag', value: 'Comment Lead' },
            { type: 'notify_team', value: 'New lead from Reel comment' },
          ],
        },
      },
    ],
    edges: [
      {
        id: 'e1-2',
        source: 'node_trigger_1',
        target: 'node_ig_1',
        sourceHandle: 'output',
        targetHandle: 'input',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#0090FF', strokeWidth: 2 },
      },
      {
        id: 'e2-3',
        source: 'node_ig_1',
        target: 'node_action_1',
        sourceHandle: 'output',
        targetHandle: 'input',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#0090FF', strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'generate-leads-with-stories',
    title: 'Generate leads with stories',
    description: 'Use limited-time offers in your Stories to convert leads.',
    goal: 'engage',
    triggerCategory: 'story',
    isQuickAutomation: true,
    nodes: [
      {
        id: 'node_trigger_2',
        type: 'triggerNode',
        position: { x: 100, y: 150 },
        data: {
          title: 'When...',
          triggerType: 'User replies to a story',
          triggerConfig: {
            keywords: ['deal', 'code', 'story', 'yes'],
            matchType: 'contains',
          },
        },
      },
      {
        id: 'node_ig_2',
        type: 'instagramNode',
        position: { x: 500, y: 150 },
        data: {
          title: 'Instagram',
          subtitle: 'Send Message',
          messageText: "Awesome! Here is your exclusive 20% discount code: PROMO20 🎉 Click below to shop now:",
          buttons: [
            {
              id: 'btn_2',
              title: 'Claim Discount 🎁',
              url: 'https://example.com/shop',
            },
          ],
        },
      },
    ],
    edges: [
      {
        id: 'e_story_1',
        source: 'node_trigger_2',
        target: 'node_ig_2',
        sourceHandle: 'output',
        targetHandle: 'input',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#0090FF', strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'respond-to-all-your-dms',
    title: 'Respond to all your DMs',
    description: 'Auto-send customized replies when people DM you.',
    goal: 'engage',
    triggerCategory: 'dm',
    isQuickAutomation: true,
    nodes: [
      {
        id: 'node_trigger_3',
        type: 'triggerNode',
        position: { x: 100, y: 150 },
        data: {
          title: 'When...',
          triggerType: 'User sends a DM',
          triggerConfig: {
            matchType: 'any_dm',
          },
        },
      },
      {
        id: 'node_ig_3',
        type: 'instagramNode',
        position: { x: 500, y: 150 },
        data: {
          title: 'Instagram',
          subtitle: 'Send Message',
          messageText: "Hey there! Thanks for reaching out! We've received your message and will reply shortly. In the meantime, how can we help?",
          buttons: [
            { id: 'btn_3a', title: 'Pricing & Plans 🏷️', url: 'https://example.com/pricing' },
            { id: 'btn_3b', title: 'Customer Support 💬', url: 'https://example.com/support' },
          ],
        },
      },
    ],
    edges: [
      {
        id: 'e_dm_1',
        source: 'node_trigger_3',
        target: 'node_ig_3',
        sourceHandle: 'output',
        targetHandle: 'input',
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#0090FF', strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'grow-followers-from-comments',
    title: 'Grow followers from comments',
    description: 'Incentivize a follow to grow your account.',
    goal: 'followers',
    triggerCategory: 'comment',
    isQuickAutomation: true,
    nodes: [
      {
        id: 'node_trigger_4',
        type: 'triggerNode',
        position: { x: 100, y: 150 },
        data: {
          title: 'When...',
          triggerType: 'User comments on a post or reel',
          triggerConfig: {
            keywords: ['follow', 'freebie', 'guide'],
          },
        },
      },
      {
        id: 'node_cond_4',
        type: 'conditionNode',
        position: { x: 500, y: 130 },
        data: {
          title: 'Condition',
          conditions: [{ field: 'follower_status', operator: 'equals', value: 'following' }],
        },
      },
      {
        id: 'node_ig_4_yes',
        type: 'instagramNode',
        position: { x: 880, y: 60 },
        data: {
          title: 'Instagram',
          subtitle: 'Send Message (Follower)',
          messageText: "Thanks for being a follower! 🌟 Here is your VIP download link:",
          buttons: [{ id: 'btn_vip', title: 'Download Guide 📥', url: 'https://example.com/guide' }],
        },
      },
      {
        id: 'node_ig_4_no',
        type: 'instagramNode',
        position: { x: 880, y: 260 },
        data: {
          title: 'Instagram',
          subtitle: 'Send Message (Non-follower)',
          messageText: "Hey! Make sure to follow @griwa_automation first, then tap below to unlock the guide!",
          buttons: [{ id: 'btn_follow', title: 'I Followed! Unlock 🎉', url: 'https://example.com/guide' }],
        },
      },
    ],
    edges: [
      {
        id: 'e_cond_in',
        source: 'node_trigger_4',
        target: 'node_cond_4',
        sourceHandle: 'output',
        targetHandle: 'input',
        type: 'smoothstep',
        style: { stroke: '#0090FF', strokeWidth: 2 },
      },
      {
        id: 'e_cond_yes',
        source: 'node_cond_4',
        target: 'node_ig_4_yes',
        sourceHandle: 'yes',
        targetHandle: 'input',
        type: 'smoothstep',
        style: { stroke: '#10B981', strokeWidth: 2 },
      },
      {
        id: 'e_cond_no',
        source: 'node_cond_4',
        target: 'node_ig_4_no',
        sourceHandle: 'no',
        targetHandle: 'input',
        type: 'smoothstep',
        style: { stroke: '#94A3B8', strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'send-affiliate-product-links',
    title: 'Send affiliate product links',
    description: 'Include product card with photos and links of your affiliate collabs.',
    goal: 'traffic',
    triggerCategory: 'comment',
    isQuickAutomation: true,
    nodes: [
      {
        id: 'node_trigger_5',
        type: 'triggerNode',
        position: { x: 100, y: 150 },
        data: {
          title: 'When...',
          triggerType: 'User comments on a post or reel',
          triggerConfig: { keywords: ['shop', 'outfit', 'product'] },
        },
      },
      {
        id: 'node_ig_5',
        type: 'instagramNode',
        position: { x: 500, y: 150 },
        data: {
          title: 'Instagram',
          subtitle: 'Send Link & Product',
          messageText: "Here are all the product links from the video! Tap below to get exclusive discounts:",
          buttons: [
            { id: 'btn_prod1', title: 'Shop Outfit #1 👗', url: 'https://example.com/affiliate-1' },
            { id: 'btn_prod2', title: 'Shop Accessories 👜', url: 'https://example.com/affiliate-2' },
          ],
        },
      },
    ],
    edges: [
      {
        id: 'e_aff_1',
        source: 'node_trigger_5',
        target: 'node_ig_5',
        sourceHandle: 'output',
        targetHandle: 'input',
        type: 'smoothstep',
        style: { stroke: '#0090FF', strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'respond-to-live-comments',
    title: 'Respond to Live comments',
    description: 'Auto-send DMs when viewers type keywords in your Instagram Live stream.',
    goal: 'engage',
    triggerCategory: 'live',
    isQuickAutomation: true,
    nodes: [
      {
        id: 'node_trigger_6',
        type: 'triggerNode',
        position: { x: 100, y: 150 },
        data: {
          title: 'When...',
          triggerType: 'Live comment',
          triggerConfig: { keywords: ['live', 'join', 'offer'] },
        },
      },
      {
        id: 'node_ig_6',
        type: 'instagramNode',
        position: { x: 500, y: 150 },
        data: {
          title: 'Instagram',
          subtitle: 'Send Message',
          messageText: "Hey! Saw you in our Live stream! 🎥 As promised, here is the special link for Live viewers only:",
          buttons: [
            { id: 'btn_live', title: 'Claim Live Offer ⚡', url: 'https://example.com/live-special' },
          ],
        },
      },
    ],
    edges: [
      {
        id: 'e_live_1',
        source: 'node_trigger_6',
        target: 'node_ig_6',
        sourceHandle: 'output',
        targetHandle: 'input',
        type: 'smoothstep',
        style: { stroke: '#0090FF', strokeWidth: 2 },
      },
    ],
  },
];

