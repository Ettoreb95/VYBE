import client from './client';

// Helper to get auth header
const getAuthHeader = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const fetchPostById = async (postId) => {
  const response = await client.get(`/posts/${postId}`, {
    headers: getAuthHeader(),
  });
  return response.data.data;
};

export const fetchComments = async (postId) => {
  const response = await client.get(`/comments/${postId}`, {
    headers: getAuthHeader(),
  });
  return response.data.data.comments;
};

export const createComment = async (postId, content, topic) => {
  const response = await client.post(
    `/comments/create`,
    { postId, content, topic: topic || 'generale' },
    {
      headers: getAuthHeader(),
    },
  );
  return response.data;
};

export const toggleLikePost = async (postId) => {
  const response = await client.put(
    `/posts/${postId}/like`,
    {},
    {
      headers: getAuthHeader(),
    },
  );
  return response.data;
};

export const toggleLikeComment = async (postId, commentId) => {
  const response = await client.put(
    `/comments/${commentId}/like`,
    {},
    {
      headers: getAuthHeader(),
    },
  );
  return response.data;
};
