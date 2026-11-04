import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import {
  User,
  Workspace,
  WorkspaceMember,
  InstagramAccount,
  Contact,
  Conversation,
  Message,
  Comment,
  EngagementEvent,
  Automation,
  AutomationExecution,
  Notification,
} from './models/index.js';
import { encrypt } from './utils/crypto.js';
import { logger } from './utils/logger.js';

async function seedDatabase() {
  logger.info('🌱 Starting InstaFlow CRM seed process...');
  await connectDB();

  // Clear existing collections for a clean idempotent seed
  await Promise.all([
    User.deleteMany({ email: 'demo@instaflow.io' }),
    Workspace.deleteMany({ slug: 'growth-creators-demo' }),
  ]);

  // 1. Create Demo User
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('InstaFlow2026!', salt);

  const demoUser = await User.create({
    name: 'Alex Rivera',
    email: 'demo@instaflow.io',
    passwordHash,
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    lastLoginAt: new Date(),
  });

  // 2. Create Demo Workspace
  const demoWorkspace = await Workspace.create({
    name: 'Growth Creators Studio',
    slug: 'growth-creators-demo',
    ownerId: demoUser._id,
    accountLimit: 10,
    timezone: 'America/New_York',
    settings: {
      notificationsEnabled: true,
      autoAssignConversations: true,
      defaultReplyWindowHours: 24,
    },
  });

  // Assign user to workspace as Owner
  await WorkspaceMember.create({
    workspaceId: demoWorkspace._id,
    userId: demoUser._id,
    role: 'owner',
    status: 'active',
  });

  demoUser.defaultWorkspaceId = demoWorkspace._id;
  await demoUser.save();

  // 3. Connect Demo Instagram Professional Account
  const encryptedToken = encrypt('mock_access_token_demo_valid_60days');
  const demoAccount = await InstagramAccount.create({
    workspaceId: demoWorkspace._id,
    createdBy: demoUser._id,
    accountName: 'Growth Creators Studio Official',
    username: 'growthcreators',
    instagramAccountId: '17841405309211999',
    facebookPageId: '1098451294821',
    authenticationMethod: 'manual_token',
    encryptedAccessToken: encryptedToken,
    connectionStatus: 'connected',
    webhookVerificationStatus: 'verified',
    isDefault: true,
    profilePictureUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150',
    followersCount: 24500,
    mediaCount: 142,
    lastConnectionCheckAt: new Date(),
  });

  // 4. Create Contacts
  const contactsData = [
    {
      username: 'sarah_designs',
      fullName: 'Sarah Jenkins',
      igsid: 'ig_user_101_sarah',
      profilePictureUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
      tags: ['VIP Client', 'Design Inquiry'],
      lastInteractionAt: new Date(Date.now() - 15 * 60 * 1000), // 15 mins ago
      conversationCount: 1,
    },
    {
      username: 'tech_founder_dan',
      fullName: 'Dan Vance',
      igsid: 'ig_user_102_dan',
      profilePictureUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
      tags: ['SaaS', 'High Intent'],
      lastInteractionAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      conversationCount: 1,
    },
    {
      username: 'fashion_maya',
      fullName: 'Maya Lin',
      igsid: 'ig_user_103_maya',
      profilePictureUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150',
      tags: ['Influencer', 'Collaboration'],
      lastInteractionAt: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
      conversationCount: 1,
    },
    {
      username: 'elena_fitness',
      fullName: 'Elena Rostova',
      igsid: 'ig_user_104_elena',
      profilePictureUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
      tags: ['New Contact'],
      lastInteractionAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      conversationCount: 1,
    },
  ];

  const createdContacts: any[] = [];
  for (const c of contactsData) {
    const contact = await Contact.create({
      workspaceId: demoWorkspace._id,
      instagramAccountId: demoAccount._id,
      instagramScopedId: c.igsid,
      username: c.username,
      fullName: c.fullName,
      profilePictureUrl: c.profilePictureUrl,
      tags: c.tags,
      lastInteractionAt: c.lastInteractionAt,
      conversationCount: c.conversationCount,
      notes: [
        {
          content: `Initial Instagram outreach from @${c.username}. Interested in our services.`,
          authorId: demoUser._id,
          createdAt: new Date(),
        },
      ],
    });
    createdContacts.push(contact);
  }

  // 5. Create Conversations & Messages
  // Conversation 1: Sarah Jenkins (Unread)
  const conv1 = await Conversation.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    contactId: createdContacts[0]._id,
    participantIgsid: createdContacts[0].instagramScopedId,
    status: 'unread',
    lastMessagePreview: 'Do you offer custom branding packages for a Q1 launch?',
    lastMessageAt: new Date(Date.now() - 15 * 60 * 1000),
    lastMessageSender: 'contact',
    unreadCount: 1,
    replyWindowExpiresAt: new Date(Date.now() + 23 * 60 * 60 * 1000),
    tags: ['Design Inquiry'],
  });

  await Message.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    conversationId: conv1._id,
    contactId: createdContacts[0]._id,
    senderType: 'contact',
    instagramMessageId: 'm_mid_001_sarah_1',
    messageType: 'text',
    text: 'Hey Alex! Loved your latest post on Instagram workflow automation.',
    deliveryStatus: 'delivered',
    sentAt: new Date(Date.now() - 25 * 60 * 1000),
  });

  await Message.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    conversationId: conv1._id,
    contactId: createdContacts[0]._id,
    senderType: 'contact',
    instagramMessageId: 'm_mid_001_sarah_2',
    messageType: 'text',
    text: 'Do you offer custom branding packages for a Q1 launch?',
    deliveryStatus: 'delivered',
    sentAt: new Date(Date.now() - 15 * 60 * 1000),
  });

  // Conversation 2: Dan Vance (Open with outgoing reply)
  const conv2 = await Conversation.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    contactId: createdContacts[1]._id,
    participantIgsid: createdContacts[1].instagramScopedId,
    status: 'open',
    lastMessagePreview: 'We have 3 tiers available. Sending over the brochure now!',
    lastMessageAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    lastMessageSender: 'user',
    unreadCount: 0,
    replyWindowExpiresAt: new Date(Date.now() + 21 * 60 * 60 * 1000),
    tags: ['SaaS', 'High Intent'],
  });

  await Message.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    conversationId: conv2._id,
    contactId: createdContacts[1]._id,
    senderType: 'contact',
    instagramMessageId: 'm_mid_002_dan_1',
    messageType: 'text',
    text: 'Hey there! What are your pricing plans for enterprise teams?',
    deliveryStatus: 'delivered',
    sentAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
  });

  await Message.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    conversationId: conv2._id,
    contactId: createdContacts[1]._id,
    senderType: 'user',
    senderUserId: demoUser._id,
    instagramMessageId: 'm_mid_002_dan_2',
    messageType: 'text',
    text: 'We have 3 tiers available. Sending over the brochure now!',
    deliveryStatus: 'sent',
    sentAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
  });

  // 6. Comments
  await Comment.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    instagramCommentId: 'comment_ig_901',
    mediaId: 'media_post_44910',
    mediaPermalink: 'https://instagram.com/p/sample1',
    mediaType: 'IMAGE',
    text: 'This Instagram CRM interface is ridiculously clean! Is there a beta trial?',
    from: { id: 'ig_user_102_dan', username: 'tech_founder_dan' },
    repliesCount: 0,
    replyStatus: 'unanswered',
    postedAt: new Date(Date.now() - 45 * 60 * 1000),
  });

  await Comment.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    instagramCommentId: 'comment_ig_902',
    mediaId: 'media_post_44910',
    mediaPermalink: 'https://instagram.com/p/sample1',
    mediaType: 'IMAGE',
    text: 'Love the color scheme and responsiveness! Great work team ✨',
    from: { id: 'ig_user_103_maya', username: 'fashion_maya' },
    repliesCount: 1,
    replyStatus: 'replied',
    replyText: 'Thank you Maya! Appreciate the support ❤️',
    repliedAt: new Date(Date.now() - 30 * 60 * 1000),
    repliedBy: demoUser._id,
    postedAt: new Date(Date.now() - 90 * 60 * 1000),
  });

  // 7. Engagement Events (Mentions & Comments)
  await EngagementEvent.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    eventType: 'comment',
    actor: {
      igsid: 'ig_user_102_dan',
      username: 'tech_founder_dan',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
    },
    contentPreview: 'This Instagram CRM interface is ridiculously clean!',
    targetId: 'media_post_44910',
    status: 'new',
    occurredAt: new Date(Date.now() - 45 * 60 * 1000),
  });

  await EngagementEvent.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    eventType: 'mention',
    actor: {
      igsid: 'ig_user_103_maya',
      username: 'fashion_maya',
      avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150',
    },
    contentPreview: '@growthcreators helped us scale our creator business 10x! 🚀',
    targetId: 'story_mention_7821',
    status: 'reviewed',
    occurredAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
  });

  // 8. Automations (Placeholder architecture ready for future builder)
  const auto1 = await Automation.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    name: 'Instant Welcome DM for New Inquiries',
    description: 'Automatically greets first-time DM senders and tags them as New Lead',
    triggerType: 'new_message',
    triggerConfiguration: {
      matchType: 'contains',
      keywords: [],
    },
    actions: [
      { id: 'act_1', type: 'add_tag', config: { tag: 'New Lead' }, order: 1 },
      { id: 'act_2', type: 'send_dm', config: { message: 'Thanks for reaching out! A teammate will be with you shortly.' }, order: 2 },
    ],
    status: 'active',
    createdBy: demoUser._id,
    executionCount: 14,
    lastExecutedAt: new Date(Date.now() - 15 * 60 * 1000),
  });

  await AutomationExecution.create({
    workspaceId: demoWorkspace._id,
    automationId: auto1._id,
    instagramAccountId: demoAccount._id,
    executionStatus: 'completed',
    startedAt: new Date(Date.now() - 15 * 60 * 1000),
    completedAt: new Date(Date.now() - 15 * 60 * 1000 + 420),
    durationMs: 420,
    triggerEventSummary: 'Triggered by new_message: "Do you offer custom branding packages..."',
    actionsExecuted: [
      { actionType: 'add_tag', status: 'success', output: { tag: 'New Lead' } },
      { actionType: 'send_dm', status: 'success', output: { sent: true } },
    ],
  });

  const auto2 = await Automation.create({
    workspaceId: demoWorkspace._id,
    instagramAccountId: demoAccount._id,
    name: 'Pricing Keyword Auto-Responder',
    description: 'Replies instantly when customers ask about pricing, cost, or plans',
    triggerType: 'keyword_match',
    triggerConfiguration: {
      matchType: 'contains',
      keywords: ['price', 'pricing', 'cost', 'plan'],
    },
    actions: [
      { id: 'act_1', type: 'add_tag', config: { tag: 'High Intent' }, order: 1 },
      { id: 'act_2', type: 'update_status', config: { status: 'open' }, order: 2 },
    ],
    status: 'active',
    createdBy: demoUser._id,
    executionCount: 38,
    lastExecutedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
  });

  // 9. Notifications
  await Notification.create({
    workspaceId: demoWorkspace._id,
    userId: demoUser._id,
    type: 'message',
    title: 'New Instagram DM from @sarah_designs',
    message: 'Sarah Jenkins: "Do you offer custom branding packages for a Q1 launch?"',
    link: '/inbox',
  });

  await Notification.create({
    workspaceId: demoWorkspace._id,
    userId: demoUser._id,
    type: 'comment',
    title: 'New comment on your Reel',
    message: '@tech_founder_dan commented: "This Instagram CRM interface is ridiculously clean!"',
    link: '/engagement',
  });

  logger.info('🎉 Seed complete! Demo credentials:');
  logger.info('   Email: demo@instaflow.io');
  logger.info('   Password: InstaFlow2026!');
  logger.info('   Workspace: Growth Creators Studio');
  logger.info('   Connected Account: @growthcreators');

  await disconnectDB();
}

seedDatabase().catch((err) => {
  logger.error('Seed failed:', err);
  process.exit(1);
});

