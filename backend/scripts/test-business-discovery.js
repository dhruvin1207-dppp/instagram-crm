import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { decrypt } from '../src/utils/crypto.js';
import axios from 'axios';

async function testBusinessDiscovery() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const account = await mongoose.connection.db.collection('instagramaccounts').findOne({
    username: 'griwa_automation'
  });

  const token = decrypt(account.encryptedAccessToken);
  const igAccountId = account.instagramAccountId;

  try {
    const url = `https://graph.facebook.com/v21.0/${igAccountId}`;
    const res = await axios.get(url, {
      params: {
        access_token: token,
        fields: 'business_discovery.username(dhruvin_1207){id,username,name,profile_picture_url,biography}',
      },
    });
    console.log('✅ Business Discovery Result:', JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.log('❌ Business Discovery error:', err.response?.data || err.message);
  }

  await mongoose.disconnect();
}

testBusinessDiscovery().catch(console.error);

