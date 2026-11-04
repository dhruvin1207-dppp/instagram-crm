import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { decrypt } from '../src/utils/crypto.js';
import axios from 'axios';

async function testConversationsEndpoint() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const account = await mongoose.connection.db.collection('instagramaccounts').findOne({
    username: 'griwa_automation'
  });

  const token = decrypt(account.encryptedAccessToken);
  const igAccountId = account.instagramAccountId; // 17841437974108087

  console.log(`Checking conversations for IG Account: ${igAccountId}`);

  // Endpoint 1: /{IG_ACCOUNT_ID}/conversations
  try {
    const url = `https://graph.facebook.com/v21.0/${igAccountId}/conversations`;
    const res = await axios.get(url, {
      params: {
        access_token: token,
        fields: 'id,updated_time,participants',
      },
    });
    console.log('✅ Endpoint 1 (Conversations):', JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.log('❌ Endpoint 1 error:', err.response?.data || err.message);
  }

  // Endpoint 2: Test Page-scoped conversation endpoint: /{PAGE_ID}/conversations?platform=instagram
  const pageId = '122121623133485379';
  try {
    const url = `https://graph.facebook.com/v21.0/${pageId}/conversations`;
    const res = await axios.get(url, {
      params: {
        access_token: token,
        platform: 'instagram',
        fields: 'id,updated_time,participants,messages{message,from,to}',
      },
    });
    console.log('✅ Endpoint 2 (Page Conversations with platform=instagram):', JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.log('❌ Endpoint 2 error:', err.response?.data || err.message);
  }

  // Endpoint 3: Check webhook event raw payload from webhookevents collection
  const lastWebhook = await mongoose.connection.db.collection('webhookevents')
    .find({})
    .sort({ receivedAt: -1 })
    .limit(2)
    .toArray();
  console.log('Last webhook payloads in DB:', JSON.stringify(lastWebhook.map(w => w.sanitizedPayload), null, 2));

  await mongoose.disconnect();
}

testConversationsEndpoint().catch(console.error);

