export const sendPushNotification = async ({ token, title, body, data = {} }) => {
  if (!token || !token.startsWith('ExponentPushToken')) {
    console.warn('[expoPush] Token non valido o mancante:', token);
    return { status: 'skipped', reason: 'invalid_token' };
  }
  if (process.env.NODE_ENV === 'test') {
    return { status: 'test_mock', token, title, body };
  }
  console.warn('[expoPush] Invio reale non ancora implementato — stub attivo');
  return { status: 'stub', token, title, body, data };
};

export const sendBulkNotifications = async (notifications = []) => {
  return Promise.all(notifications.map((n) => sendPushNotification(n)));
};
