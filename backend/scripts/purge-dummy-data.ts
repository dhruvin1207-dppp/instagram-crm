import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function purgeDummyData() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  console.log('🧹 Purging dummy data from MongoDB Atlas...');

  // 1. Identify the real Instagram account
  const realAccount = await db.collection('instagramaccounts').findOne({
    username: { $in: ['griwa_automation', 'griwa automation'] }
  });

  if (!realAccount) {
    console.error('❌ Could not find real account @griwa_automation');
    process.exit(1);
  }

  console.log(`✅ Keeping real Instagram account: @${realAccount.username} (${realAccount._id})`);

  // Delete any other mock/demo accounts
  const deletedAccounts = await db.collection('instagramaccounts').deleteMany({
    _id: { $ne: realAccount._id }
  });
  console.log(`Deleted ${deletedAccounts.deletedCount} dummy instagram account(s)`);

  // 2. Delete dummy contacts (keep real IGSID 1595136705270338)
  const realIgsids = ['1595136705270338'];
  const deletedContacts = await db.collection('contacts').deleteMany({
    instagramScopedId: { $nin: realIgsids }
  });
  console.log(`Deleted ${deletedContacts.deletedCount} dummy contact(s)`);

  // Update real contact with real username 'dhruvin_1207'
  await db.collection('contacts').updateOne(
    { instagramScopedId: '1595136705270338' },
    {
      $set: {
        username: 'dhruvin_1207',
        fullName: 'dhruvin_1207',
        tags: ['Instagram Lead'],
      }
    }
  );
  console.log('✅ Updated real contact 1595136705270338 username to "dhruvin_1207"');

  // 3. Delete dummy conversations (keep conversations for real contacts)
  const realContacts = await db.collection('contacts').find({}).toArray();
  const realContactIds = realContacts.map(c => c._id);

  const deletedConvs = await db.collection('conversations').deleteMany({
    contactId: { $nin: realContactIds }
  });
  console.log(`Deleted ${deletedConvs.deletedCount} dummy conversation(s)`);

  // 4. Delete dummy messages (keep messages for real conversations)
  const realConvs = await db.collection('conversations').find({}).toArray();
  const realConvIds = realConvs.map(c => c._id);

  const deletedMessages = await db.collection('messages').deleteMany({
    conversationId: { $nin: realConvIds }
  });
  console.log(`Deleted ${deletedMessages.deletedCount} dummy message(s)`);

  // 5. Delete dummy comments and engagement events
  const deletedComments = await db.collection('comments').deleteMany({});
  console.log(`Deleted ${deletedComments.deletedCount} dummy comment(s)`);

  const deletedEngagements = await db.collection('engagementevents').deleteMany({});
  console.log(`Deleted ${deletedEngagements.deletedCount} dummy engagement event(s)`);

  // 6. Delete simulation test events from webhookevents
  const deletedWebhookEvents = await db.collection('webhookevents').deleteMany({
    'sanitizedPayload.entry.messaging.sender.id': 'meta_test_user_001'
  });
  console.log(`Deleted ${deletedWebhookEvents.deletedCount} test simulation webhook event(s)`);

  console.log('\n--- Status After Cleanup ---');
  const remainingAccounts = await db.collection('instagramaccounts').find({}).toArray();
  console.log('Accounts:', remainingAccounts.map(a => a.username));

  const remainingContacts = await db.collection('contacts').find({}).toArray();
  console.log('Contacts:', remainingContacts.map(c => ({ id: c._id, username: c.username, igsid: c.instagramScopedId })));

  const remainingConvs = await db.collection('conversations').find({}).toArray();
  console.log('Conversations:', remainingConvs.map(c => ({ id: c._id, preview: c.lastMessagePreview, status: c.status })));

  await mongoose.disconnect();
  console.log('🎉 Cleanup complete!');
}

purgeDummyData().catch(console.error);

