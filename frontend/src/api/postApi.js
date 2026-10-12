import client from './client';

export const getAllPosts = async (username) => {
  const url = username ? `/posts/feed?username=${username}` : '/posts/feed';
  const response = await client.get(url);
  return response.data;
};

export const getFeed = async ({ limit = 10, cursor, username } = {}) => {
  const params = new URLSearchParams();
  if (limit) params.set('limit', String(limit));
  if (cursor) params.set('cursor', cursor);
  if (username) params.set('username', username);
  const qs = params.toString();
  const url = qs ? `/posts/feed?${qs}` : '/posts/feed';
  const response = await client.get(url);
  return response.data;
};

export const getFollowingPosts = async () => {
  const response = await client.get('/posts/feed/following');
  return response.data;
};

export const getTopPosts = async () => {
  const response = await client.get('/posts/feed/top');
  return response.data;
};

export const likePost = async (postId) => {
  const response = await client.put(`/posts/${postId}/like`);
  return response.data;
};

export const createPost = async (postData) => {
  // Ensure CSRF token present before mutating request
  try {
    await client.get('/auth/csrf-token');
  } catch (_e) {
    // best-effort; proceed and let interceptor/response handle if needed
  }
  const response = await client.post('/posts/create', postData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const votePoll = async (postId, optionId) => {
  const response = await client.post(`/posts/${postId}/poll/vote`, { optionId });
  return response.data;
};

export const exportPollToCSV = async (postId) => {
  const response = await client.get(`/posts/${postId}/poll/export`, {
    responseType: 'blob', // Important for file download
  });
  return response.data;
};

export const getLinkPreview = async (url) => {
  const response = await client.post('/posts/preview-link', { url });
  return response.data;
};

export const sharePost = async (postId) => {
  const response = await client.post(`/posts/${postId}/share`);
  return response.data;
};

export const unsharePost = async (postId) => {
  const response = await client.delete(`/posts/${postId}/share`);
  return response.data;
};

export const getSharedPosts = async (username) => {
  const response = await client.get(`/user/shared/${username}`);
  return response.data;
};

export const getCommentedPosts = async (username) => {
  const response = await client.get(`/user/commented/${username}`);
  return response.data;
};

export const createReport = async ({ targetType, targetId, reason, description }) => {
  const response = await client.post('/posts/report', {
    targetType,
    targetId,
    reason,
    description,
  });
  return response.data;
};
