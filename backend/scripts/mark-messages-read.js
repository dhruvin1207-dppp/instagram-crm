import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const res = await mongoose.connection.db.collection('messages').updateMany(
    { senderType: 'user' },
    { $set: { deliveryStatus: 'read' } }
  );
  console.log(`Updated ${res.modifiedCount} outgoing message(s) to 'read'`);
  await mongoose.disconnect();
}

run().catch(console.error);

