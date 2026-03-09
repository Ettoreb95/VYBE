import client from './client';

export const getNotifications = async () => {
  const res = await client.get('/v1/notifications');
  return res.data;
};

export const markAsRead = async (id) => {
  const res = await client.patch(`/v1/notifications/${id}/read`);
  return res.data;
};

export const markAllAsRead = async () => {
  const res = await client.post(`/v1/notifications/read-all`);
  return res.data;
};

export const deleteNotification = async (id) => {
  const res = await client.delete(`/v1/notifications/${id}`);
  return res.data;
};

