import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { decrypt } from '../src/utils/crypto.js';
import axios from 'axios';

async function checkTokenInfo() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const account = await mongoose.connection.db.collection('instagramaccounts').findOne({
    username: 'griwa_automation'
  });

  const token = decrypt(account.encryptedAccessToken);
  console.log('Account Details:', {
    username: account.username,
    instagramAccountId: account.instagramAccountId,
    facebookPageId: account.facebookPageId,
    authMethod: account.authenticationMethod
  });

  // Check /me
  try {
    const meRes = await axios.get('https://graph.facebook.com/v21.0/me', {
      params: { access_token: token, fields: 'id,name' },
    });
    console.log('/me response:', meRes.data);
  } catch (err) {
    console.log('/me error:', err.response?.data || err.message);
  }

  // Check /me/accounts (to see if this is a User token that has access to Pages)
  try {
    const pagesRes = await axios.get('https://graph.facebook.com/v21.0/me/accounts', {
      params: { access_token: token },
    });
    console.log('/me/accounts (Pages):', JSON.stringify(pagesRes.data, null, 2));
  } catch (err) {
    console.log('/me/accounts error:', err.response?.data || err.message);
  }

  // Check Instagram Account ID directly
  try {
    const igRes = await axios.get(`https://graph.facebook.com/v21.0/${account.instagramAccountId}`, {
      params: { access_token: token, fields: 'id,username,name' },
    });
    console.log('IG Account info:', igRes.data);
  } catch (err) {
    console.log('IG Account error:', err.response?.data || err.message);
  }

  await mongoose.disconnect();
}

checkTokenInfo().catch(console.error);

