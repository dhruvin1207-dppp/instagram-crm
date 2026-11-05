import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const msgs = await mongoose.connection.db.collection('messages').find({}).toArray();
  console.log(JSON.stringify(msgs.map(m => ({
    id: m._id,
    senderType: m.senderType,
    text: m.text,
    deliveryStatus: m.deliveryStatus,
    instagramMessageId: m.instagramMessageId,
    createdAt: m.createdAt
  })), null, 2));
  await mongoose.disconnect();
}

run().catch(console.error);

