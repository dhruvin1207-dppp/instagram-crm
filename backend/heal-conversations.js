import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const activeAccount = await mongoose.connection.db.collection('instagramaccounts').findOne({
    username: 'griwa_automation'
  });
  console.log('Active Account:', activeAccount._id, activeAccount.username);

  const res = await mongoose.connection.db.collection('conversations').updateMany(
    { workspaceId: activeAccount.workspaceId },
    { $set: { instagramAccountId: activeAccount._id } }
  );
  console.log('Updated conversations:', res.modifiedCount);

  const verify = await mongoose.connection.db.collection('conversations').find({}).toArray();
  for (const c of verify) {
    console.log('CONV:', c._id, 'participant:', c.participantIgsid, 'igAccountId:', c.instagramAccountId);
  }

  await mongoose.disconnect();
  process.exit(0);
}
run();
