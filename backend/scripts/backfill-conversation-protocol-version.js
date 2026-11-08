#!/usr/bin/env node
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { pathToFileURL } from 'node:url';
import Conversation from '../models/conversation.model.js';

dotenv.config();

export const LEGACY_PROTOCOL_VERSION = 'LEGACY_SERVER_ENCRYPTED';
export const LEGACY_PROTOCOL_VERSION_BACKFILL_FILTER = {
  $or: [{ protocolVersion: { $exists: false } }, { protocolVersion: null }],
};

export async function backfillConversationProtocolVersion({
  ConversationModel = Conversation,
} = {}) {
  const result = await ConversationModel.updateMany(LEGACY_PROTOCOL_VERSION_BACKFILL_FILTER, {
    $set: { protocolVersion: LEGACY_PROTOCOL_VERSION },
  });

  return {
    matchedCount: result?.matchedCount ?? result?.n ?? 0,
    modifiedCount: result?.modifiedCount ?? result?.nModified ?? 0,
  };
}

export async function runBackfillConversationProtocolVersion() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI non definita');
  }

  await mongoose.connect(mongoUri);
  console.log('[BACKFILL] Connected to MongoDB');

  try {
    const result = await backfillConversationProtocolVersion();
    console.log(
      `[BACKFILL] Updated conversations: ${result.modifiedCount} (matched: ${result.matchedCount})`,
    );
    return result;
  } finally {
    await mongoose.disconnect();
    console.log('[BACKFILL] Disconnected from MongoDB');
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  runBackfillConversationProtocolVersion().catch((error) => {
    console.error('[BACKFILL] FATAL:', error?.message || error);
    process.exitCode = 1;
  });
}
