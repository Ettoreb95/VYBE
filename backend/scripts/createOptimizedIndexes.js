import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import logger from '../utils/logger.js';
import validateEnv from '../utils/envValidator.js';
import Post from '../models/post.model.js';
import User from '../models/user.model.js';
import RefreshToken from '../models/RefreshToken.js';
import InteractionHistory from '../models/interactionHistory.model.js';
import EmailToken from '../models/emailToken.model.js';

const DRY_RUN = process.argv.includes('--dry-run');

function deepEqualKeys(a, b) {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const k of aKeys) {
    if (!(k in b)) return false;
    if (a[k] !== b[k]) return false;
  }
  return true;
}

async function ensureIndex(collection, keys, options = {}) {
  const existing = await collection.indexes();
  const exists = existing.some((ix) => deepEqualKeys(ix.key, keys));
  if (exists) {
    logger.info('Indice già esistente', { collection: collection.collectionName, keys });
    return { status: 'exists' };
  }
  if (DRY_RUN) {
    logger.info('Dry-run: indice da creare', {
      collection: collection.collectionName,
      keys,
      options,
    });
    return { status: 'dry-run' };
  }
  try {
    const name = await collection.createIndex(keys, options);
    logger.info('Indice creato', {
      collection: collection.collectionName,
      keys,
      options: { ...options, name },
    });
    return { status: 'created', name };
  } catch (err) {
    const msg = err?.message || '';
    if (msg.includes('already exists') || err?.codeName === 'IndexOptionsConflict') {
      logger.warn('Indice in conflitto/esistente, skip', {
        collection: collection.collectionName,
        keys,
        error: err.codeName || 'IndexExists',
      });
      return { status: 'exists_conflict' };
    }
    logger.error('Errore creazione indice', {
      collection: collection.collectionName,
      keys,
      error: msg,
    });
    throw err;
  }
}

async function ensureUserTextIndex() {
  const collection = User.collection;
  const desired = { username: 'text', name: 'text', surname: 'text' };
  const existing = await collection.indexes();
  const textIdx = existing.find((ix) => Object.values(ix.key).includes('text'));
  if (textIdx && deepEqualKeys(textIdx.key, desired)) {
    logger.info('Indice testo utente già conforme', { name: textIdx.name });
    return { status: 'exists' };
  }
  if (textIdx && !deepEqualKeys(textIdx.key, desired)) {
    if (DRY_RUN) {
      logger.info('Dry-run: sostituzione indice testo utente', { from: textIdx.key, to: desired });
      return { status: 'dry-run' };
    }
    try {
      await collection.dropIndex(textIdx.name);
      logger.info('Indice testo utente precedente rimosso', { name: textIdx.name });
    } catch (err) {
      logger.warn('Drop indice testo utente fallito (continua)', {
        error: err.message,
        name: textIdx.name,
      });
    }
  }
  return ensureIndex(collection, desired, { name: 'user_text_search' });
}

async function run() {
  const start = Date.now();
  try {
    validateEnv();
    await mongoose.connect(process.env.MONGO_URI);
    logger.info('Connessione MongoDB aperta');

    if (!DRY_RUN) {
      const backfill = await EmailToken.updateMany(
        { tokenType: { $exists: false } },
        { $set: { tokenType: 'confirmation' } },
      );
      logger.info('Backfill tokenType completato', {
        matched: backfill?.matchedCount ?? backfill?.n ?? 0,
        modified: backfill?.modifiedCount ?? backfill?.nModified ?? 0,
      });

      const backfillOtpFields = await EmailToken.updateMany(
        {
          $or: [{ attempts: { $exists: false } }, { otpCode: { $exists: false } }],
        },
        { $set: { attempts: 0, otpCode: null } },
      );
      logger.info('Backfill otpCode/attempts completato', {
        matched: backfillOtpFields?.matchedCount ?? backfillOtpFields?.n ?? 0,
        modified: backfillOtpFields?.modifiedCount ?? backfillOtpFields?.nModified ?? 0,
      });
    } else {
      logger.info('Dry-run: backfill tokenType skip');
    }

    // Post indexes
    await ensureIndex(
      Post.collection,
      { status: 1, createdAt: -1 },
      { name: 'post_status_createdAt' },
    );
    await ensureIndex(
      Post.collection,
      { author: 1, createdAt: -1 },
      { name: 'post_author_createdAt' },
    );
    await ensureIndex(
      Post.collection,
      { targetThreads: 1, status: 1, createdAt: -1 },
      { name: 'post_targetThreads_status_createdAt' },
    );
    await ensureIndex(
      Post.collection,
      { engagementScore: -1 },
      { name: 'post_engagementScore_desc' },
    );

    // User indexes
    const ihModelPresent = !!InteractionHistory?.collection;
    if (ihModelPresent) {
      await ensureIndex(
        InteractionHistory.collection,
        { targetUserId: 1, lastAt: -1 },
        { name: 'ih_targetUser_lastAt' },
      );
    } else {
      await ensureIndex(
        User.collection,
        { 'interactionHistory.targetUserId': 1, 'interactionHistory.lastAt': -1 },
        { name: 'user_interactionHistory_target_lastAt' },
      );
    }
    await ensureUserTextIndex();

    // RefreshToken indexes
    await ensureIndex(
      RefreshToken.collection,
      { userId: 1, family: 1, revoked: 1 },
      { name: 'rt_user_family_revoked' },
    );
    await ensureIndex(
      RefreshToken.collection,
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: 'rt_expiresAt_ttl' },
    );

    // EmailToken indexes (password reset / email confirmation)
    await ensureIndex(
      EmailToken.collection,
      { userId: 1, tokenType: 1, used: 1 },
      { name: 'emailToken_user_type_used' },
    );
    await ensureIndex(
      EmailToken.collection,
      { userId: 1, tokenType: 1, used: 1, expiresAt: 1 },
      { name: 'emailToken_user_type_used_expiresAt' },
    );

    const elapsedMs = Date.now() - start;
    logger.info('Migrazione indici completata', { elapsedMs });
  } catch (err) {
    logger.error('Errore migrazione indici', { error: err.message });
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
      logger.info('Connessione MongoDB chiusa');
    } catch {}
  }
}

await run();
