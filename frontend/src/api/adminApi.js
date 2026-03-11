import client from './client';

export const getAdminStats = async () => {
  const res = await client.get('/admin/stats');
  return res.data;
};

export const getUsers = async (q = '', page = 1, limit = 20) => {
  const res = await client.get(
    `/admin/users?q=${encodeURIComponent(q)}&page=${page}&limit=${limit}`,
  );
  return res.data;
};

export const banUser = async (userId) => {
  const res = await client.post(`/admin/users/${userId}/ban`);
  return res.data;
};

export const unbanUser = async (userId) => {
  const res = await client.post(`/admin/users/${userId}/unban`);
  return res.data;
};

export const getPendingReports = async (page = 1, limit = 20) => {
  const res = await client.get(`/admin/reports?status=pending&page=${page}&limit=${limit}`);
  return res.data;
};

export const getRecentReports = async (limit = 5) => {
  const res = await client.get(`/admin/reports/recent?limit=${limit}`);
  return res.data;
};

export const resolveReport = async (reportId, action = 'resolve') => {
  const res = await client.post(`/admin/reports/${reportId}/${action}`);
  return res.data;
};

export const getAdminPosts = async (q = '', page = 1, limit = 20) => {
  const res = await client.get(
    `/admin/posts?q=${encodeURIComponent(q)}&page=${page}&limit=${limit}`,
  );
  return res.data;
};

export const deletePost = async (postId) => {
  const res = await client.delete(`/admin/posts/${postId}`);
  return res.data;
};
