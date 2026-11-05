import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  console.log('--- Current Collections & Counts ---');
  const collections = await db.listCollections().toArray();
  for (const col of collections) {
    const count = await db.collection(col.name).countDocuments();
    console.log(`${col.name}: ${count}`);
  }

  // Find real accounts vs dummy accounts
  const accounts = await db.collection('instagramaccounts').find({}).toArray();
  console.log('\n--- Instagram Accounts ---');
  for (const acc of accounts) {
    console.log(`ID: ${acc._id}, Username: ${acc.username}, AccountName: ${acc.accountName}, MetaID: ${acc.instagramAccountId}`);
  }

  // Find contacts
  const contacts = await db.collection('contacts').find({}).toArray();
  console.log('\n--- Contacts ---');
  for (const c of contacts) {
    console.log(`ID: ${c._id}, Username: ${c.username}, IGSID: ${c.instagramScopedId}, AccountId: ${c.instagramAccountId}`);
  }

  await mongoose.disconnect();
}

run().catch(console.error);

