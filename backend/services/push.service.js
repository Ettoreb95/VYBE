import crypto from 'crypto';
import webpush from 'web-push';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import UserRepository from '../repositories/user.repository.js';

function isConfigured() {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

function ensureConfigured() {
  if (!isConfigured()) {
    throw new AppError('Push non configurato', 503, ErrorCodes.SERVICE_UNAVAILABLE);
  }
  const subject = process.env.VAPID_SUBJECT || 'mailto:security@vybe.app';
  webpush.setVapidDetails(subject, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
}

export function generateVAPIDKeys() {
  return webpush.generateVAPIDKeys();
}

export function getVapidPublicKey() {
  return String(process.env.VAPID_PUBLIC_KEY || '').trim();
}

function normalizeSubscription(subscription) {
  const endpoint = String(subscription?.endpoint || '').trim();
  const p256dh = String(subscription?.keys?.p256dh || '').trim();
  const auth = String(subscription?.keys?.auth || '').trim();
  const expirationTime =
    subscription?.expirationTime == null ? null : Number(subscription.expirationTime);

  if (!endpoint || !p256dh || !auth) {
    throw new AppError('Subscription non valida', 400, ErrorCodes.VALIDATION_ERROR);
  }
  return { endpoint, keys: { p256dh, auth }, expirationTime };
}

export async function subscribe(userId, subscription, { userAgent = '' } = {}) {
  if (!userId) throw new AppError('UserId mancante', 401, ErrorCodes.UNAUTHORIZED);
  const normalized = normalizeSubscription(subscription);
  const payload = {
    endpoint: normalized.endpoint,
    keys: normalized.keys,
    expirationTime: normalized.expirationTime,
    userAgent: String(userAgent || ''),
    createdAt: new Date(),
  };

  await UserRepository.updateOne(
    { _id: userId },
    {
      $pull: { pushSubscriptions: { endpoint: normalized.endpoint } },
    },
  );
  await UserRepository.updateOne(
    { _id: userId },
    {
      $push: { pushSubscriptions: payload },
    },
  );

  return { endpoint: normalized.endpoint };
}

export async function unsubscribe(userId, endpoint) {
  if (!userId) throw new AppError('UserId mancante', 401, ErrorCodes.UNAUTHORIZED);
  const ep = String(endpoint || '').trim();
  if (!ep) throw new AppError('Endpoint mancante', 400, ErrorCodes.VALIDATION_ERROR);
  await UserRepository.updateOne(
    { _id: userId },
    { $pull: { pushSubscriptions: { endpoint: ep } } },
  );
  return { endpoint: ep };
}

export async function sendNotification(userId, { title, body, icon, url } = {}) {
  if (!userId) return { sent: 0, failed: 0 };
  if (!isConfigured()) return { sent: 0, failed: 0 };

  ensureConfigured();

  const user = await UserRepository.findByIdWithSelect(userId, 'pushSubscriptions');
  const subs = Array.isArray(user?.pushSubscriptions) ? user.pushSubscriptions : [];
  if (!subs.length) return { sent: 0, failed: 0 };

  const payload = JSON.stringify({
    title: title || 'VYBE',
    body: body || '',
    icon: icon || '/pwa-192x192.png',
    url: url || '/notifications',
  });

  let sent = 0;
  let failed = 0;
  const toRemove = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        const subscription = {
          endpoint: sub.endpoint,
          expirationTime: sub.expirationTime ?? null,
          keys: {
            p256dh: sub?.keys?.p256dh,
            auth: sub?.keys?.auth,
          },
        };
        const ttl = 60 * 60;
        const topic = crypto.createHash('sha1').update(String(userId)).digest('hex').slice(0, 24);
        await webpush.sendNotification(subscription, payload, { TTL: ttl, topic });
        sent += 1;
      } catch (err) {
        failed += 1;
        const statusCode = err?.statusCode || err?.status;
        if (statusCode === 404 || statusCode === 410) {
          toRemove.push(sub.endpoint);
        }
      }
    }),
  );

  if (toRemove.length) {
    await UserRepository.updateOne(
      { _id: userId },
      { $pull: { pushSubscriptions: { endpoint: { $in: toRemove } } } },
    );
  }

  return { sent, failed };
}
