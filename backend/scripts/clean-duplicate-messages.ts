import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

async function cleanDuplicates() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  console.log('--- Cleaning Duplicate Messages ---');
  const allMessages = await db.collection('messages').find({}).sort({ createdAt: 1 }).toArray();

  const seen = new Set<string>();
  const toDelete: mongoose.Types.ObjectId[] = [];

  for (const msg of allMessages) {
    // Generate a deduplication key: conversationId + senderType + text + sentAt rounded to 5 seconds
    const sentTime = msg.sentAt ? Math.floor(new Date(msg.sentAt).getTime() / 5000) : 0;
    const key = `${msg.conversationId}_${msg.senderType}_${msg.text}_${sentTime}`;

    if (seen.has(key)) {
      console.log(`Marking duplicate for deletion: id=${msg._id}, text="${msg.text}", sender=${msg.senderType}`);
      toDelete.push(msg._id);
    } else {
      seen.add(key);
    }
  }

  if (toDelete.length > 0) {
    const res = await db.collection('messages').deleteMany({
      _id: { $in: toDelete }
    });
    console.log(`✅ Deleted ${res.deletedCount} duplicate message(s).`);
  } else {
    console.log('No duplicates found.');
  }

  const remaining = await db.collection('messages').find({}).toArray();
  console.log('\nRemaining Messages in DB:');
  for (const m of remaining) {
    console.log(`- [${m.senderType}] "${m.text}" (ID: ${m._id}, mid: ${m.instagramMessageId})`);
  }

  await mongoose.disconnect();
}

cleanDuplicates().catch(console.error);

