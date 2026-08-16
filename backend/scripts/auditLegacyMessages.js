import 'dotenv/config';
import mongoose from 'mongoose';
import '../models/index.js';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';

async function auditLegacyMessages() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI_MISSING');

  await mongoose.connect(uri);

  const legacyConversations = await Conversation.find(
    {
      $or: [
        { keyVersion: null },
        { keyVersion: { $exists: false } },
        { 'encryptedKey.ciphertext': { $exists: false } },
        { encryptedKey: { $exists: false } },
      ],
    },
    { _id: 1 },
  ).lean();

  const legacyConversationIds = legacyConversations.map((c) => c._id);

  const cursor = Message.find(
    {
      $or: [
        { isEncrypted: false, 'content.ciphertext': { $exists: true, $ne: null } },
        {
          conversationId: { $in: legacyConversationIds },
          'content.ciphertext': { $exists: true, $ne: null },
        },
      ],
    },
    { _id: 1, conversationId: 1, sender: 1, isEncrypted: 1, createdAt: 1 },
  )
    .sort({ createdAt: -1 })
    .cursor();

  let count = 0;
  const sample = [];
  for await (const doc of cursor) {
    count += 1;
    if (sample.length < 50) sample.push(doc);
  }

  console.log(
    JSON.stringify(
      {
        legacyConversations: legacyConversationIds.length,
        suspectLegacyMessages: count,
        sample: sample.map((m) => ({
          _id: String(m._id),
          conversationId: String(m.conversationId),
          sender: String(m.sender),
          isEncrypted: Boolean(m.isEncrypted),
          createdAt: m.createdAt,
        })),
      },
      null,
      2,
    ),
  );

  await mongoose.disconnect();
}

auditLegacyMessages().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
