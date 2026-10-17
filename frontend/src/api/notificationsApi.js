import client from './client';

// Nota: `client` ha già baseURL `/api/v1`, quindi i path sono relativi a `/api/v1`.
export const getNotifications = async () => {
  const res = await client.get('/notifications');
  return res.data;
};

export const getUnreadCount = async () => {
  const res = await client.get('/notifications/unread-count');
  return res.data;
};

export const markAsRead = async (id) => {
  const res = await client.patch(`/notifications/${id}/read`);
  return res.data;
};

export const markAllAsRead = async () => {
  const res = await client.patch('/notifications/read-all');
  return res.data;
};

export const deleteNotification = async (id) => {
  const res = await client.delete(`/notifications/${id}`);
  return res.data;
};
