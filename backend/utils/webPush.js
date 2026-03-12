import webpush from 'web-push';
import logger from './logger.js';

const { VAPID_EMAIL, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;

if (VAPID_EMAIL && VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
} else {
  logger.warn('VAPID env vars missing: Web Push disabled until configured', {
    hasEmail: Boolean(VAPID_EMAIL),
    hasPublic: Boolean(VAPID_PUBLIC_KEY),
    hasPrivate: Boolean(VAPID_PRIVATE_KEY),
  });
}

export async function sendPushNotification(subscription, payload) {
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
    return { expired: false };
  } catch (err) {
    if (err?.statusCode === 410 || err?.statusCode === 404) {
      logger.info('Push subscription expired, should be removed', {
        endpoint: subscription?.endpoint,
      });
      return { expired: true };
    }
    logger.error('Push notification failed', {
      error: err?.message,
      code: err?.statusCode,
    });
    return { expired: false, error: err };
  }
}

export { webpush };
