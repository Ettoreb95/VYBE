import client from './client';

export async function getVapidPublicKey() {
  const res = await client.get('/push/vapid-public-key');
  return res.data;
}

export async function subscribePush(subscription) {
  const res = await client.post('/push/subscribe', { subscription });
  return res.data;
}

export async function unsubscribePush(endpoint) {
  const res = await client.delete('/push/unsubscribe', { data: { endpoint } });
  return res.data;
}
