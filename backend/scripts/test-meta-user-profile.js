import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { decrypt } from '../src/utils/crypto.js';
import axios from 'axios';

async function testFetchMetaUserProfile() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const account = await mongoose.connection.db.collection('instagramaccounts').findOne({
    username: 'griwa_automation'
  });

  if (!account) {
    console.error('Account not found');
    process.exit(1);
  }

  const token = decrypt(account.encryptedAccessToken);
  const igsid = '1595136705270338'; // from the real incoming message!

  console.log(`Testing Meta API user profile fetch for IGSID: ${igsid}`);
  console.log(`Using access token starting with: ${token.substring(0, 15)}...`);

  // Test 1: GET /{IGSID}?fields=name,username,profile_pic
  try {
    const url = `https://graph.facebook.com/v21.0/${igsid}`;
    const res = await axios.get(url, {
      params: {
        fields: 'name,username,profile_pic',
        access_token: token,
      },
    });
    console.log('✅ Meta API Success with fields=name,username,profile_pic:', res.data);
  } catch (err) {
    console.log('❌ Failed with fields=name,username,profile_pic:', err.response?.data || err.message);
  }

  // Test 2: If test 1 failed, test fields without username (some IGSIDs support name,profile_pic)
  try {
    const url = `https://graph.facebook.com/v21.0/${igsid}`;
    const res = await axios.get(url, {
      params: {
        fields: 'name,profile_pic',
        access_token: token,
      },
    });
    console.log('✅ Meta API Success with fields=name,profile_pic:', res.data);
  } catch (err) {
    console.log('❌ Failed with fields=name,profile_pic:', err.response?.data || err.message);
  }

  await mongoose.disconnect();
}

testFetchMetaUserProfile().catch(console.error);

