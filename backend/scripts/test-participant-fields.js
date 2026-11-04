import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { decrypt } from '../src/utils/crypto.js';
import axios from 'axios';

async function testParticipantsFields() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const account = await mongoose.connection.db.collection('instagramaccounts').findOne({
    username: 'griwa_automation'
  });

  const token = decrypt(account.encryptedAccessToken);
  const igAccountId = account.instagramAccountId;

  try {
    const url = `https://graph.facebook.com/v21.0/${igAccountId}/conversations`;
    const res = await axios.get(url, {
      params: {
        access_token: token,
        fields: 'id,updated_time,participants{id,username,name,profile_picture_url}',
      },
    });
    console.log('✅ Participants with extra fields:', JSON.stringify(res.data.data[0], null, 2));
  } catch (err) {
    console.log('❌ Error with fields:', err.response?.data || err.message);
  }

  // Also test fetching dhruvin_1207 profile directly using username if available:
  try {
    const url = `https://graph.facebook.com/v21.0/1595136705270338`;
    // Try passing user access token or page token with Instagram User fields
    const res = await axios.get(url, {
      params: {
        access_token: token,
        fields: 'username,name',
      },
    });
    console.log('✅ Direct IGSID query:', res.data);
  } catch (err) {
    console.log('❌ Direct IGSID query error:', err.response?.data?.error?.message || err.message);
  }

  await mongoose.disconnect();
}

testParticipantsFields().catch(console.error);

