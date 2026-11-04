import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const accounts = await mongoose.connection.db.collection('instagramaccounts').find({}).toArray();
  console.log('INSTAGRAM ACCOUNTS:', JSON.stringify(accounts.map(a => ({
    id: a._id,
    accountName: a.accountName,
    username: a.username,
    instagramAccountId: a.instagramAccountId,
    connectionStatus: a.connectionStatus,
    webhookVerificationStatus: a.webhookVerificationStatus,
    updatedAt: a.updatedAt
  })), null, 2));
  await mongoose.disconnect();
}

run().catch(console.error);

