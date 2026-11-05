import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  const events = await mongoose.connection.db.collection('webhookevents').find({
    _id: { $in: [
      new mongoose.Types.ObjectId('6ae330614b29e7bd04b76e34'),
      new mongoose.Types.ObjectId('6ae330614b29e7bd04b76e48')
    ] }
  }).toArray();
  console.log('READ EVENTS PAYLOAD:', JSON.stringify(events.map(e => e.sanitizedPayload), null, 2));
  await mongoose.disconnect();
}

run().catch(console.error);

