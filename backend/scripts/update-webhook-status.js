import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('No MONGODB_URI found');
    process.exit(1);
  }
  await mongoose.connect(uri);
  const result = await mongoose.connection.db.collection('instagramaccounts').updateMany(
    { webhookVerificationStatus: { $ne: 'verified' } },
    { $set: { connectionStatus: 'webhook_not_verified' } }
  );
  console.log(`Updated ${result.modifiedCount} account(s) to webhook_not_verified.`);
  
  const accounts = await mongoose.connection.db.collection('instagramaccounts').find({}).toArray();
  console.log('Current accounts:', accounts.map(a => ({
    username: a.username,
    connectionStatus: a.connectionStatus,
    webhookVerificationStatus: a.webhookVerificationStatus,
  })));

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

