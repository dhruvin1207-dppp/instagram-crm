import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { decrypt } from '../src/utils/crypto.js';
import axios from 'axios';

async function testConversationDirect() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const account = await mongoose.connection.db.collection('instagramaccounts').findOne({
    username: 'griwa_automation'
  });

  const token = decrypt(account.encryptedAccessToken);
  const convId = 'bmV3X2lnX2RtOjE6SUdNZAXNzYWdlVGhyZAWFkOjE3ODQxNDM3OTc0MTA4MDg3OjM0MDI4MjM2Njg0MTcxMDMwMTI0NDI1OTgyMDI4NTMyNDA4OTcyNwZDZD';

  try {
    const url = `https://graph.facebook.com/v21.0/${convId}`;
    const res = await axios.get(url, {
      params: {
        access_token: token,
        fields: 'id,updated_time,participants',
      },
    });
    console.log('✅ Direct Conversation query:', JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.log('❌ Direct Conversation error:', err.response?.data || err.message);
  }

  await mongoose.disconnect();
}

testConversationDirect().catch(console.error);

