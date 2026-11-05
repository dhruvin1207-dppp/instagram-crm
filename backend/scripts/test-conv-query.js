import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { Conversation } from '../src/models/Conversation.js';
import { conversationService } from '../src/modules/conversations/conversation.service.js';

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const allConvs = await Conversation.find({}).lean();
  console.log('All Convs in DB:', allConvs);

  const wsId = allConvs[0].workspaceId.toString();

  console.log('\n--- Query with status = all ---');
  const resAll = await conversationService.getConversations({
    workspaceId: wsId,
    status: 'all',
  });
  console.log('Total returned for all:', resAll.total);
  console.log('Convs for all:', resAll.conversations.map(c => ({
    id: c._id,
    contactUsername: c.contactId?.username,
    contactIdRaw: c.contactId,
    status: c.status,
    unreadCount: c.unreadCount
  })));

  console.log('\n--- Query with status = unread ---');
  const resUnread = await conversationService.getConversations({
    workspaceId: wsId,
    status: 'unread',
  });
  console.log('Total returned for unread:', resUnread.total);
  console.log('Convs for unread:', resUnread.conversations.map(c => ({
    id: c._id,
    contactUsername: c.contactId?.username,
    status: c.status,
    unreadCount: c.unreadCount
  })));

  await mongoose.disconnect();
}

run().catch(console.error);

