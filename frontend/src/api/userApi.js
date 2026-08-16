import client from './client';

export const getCurrentUser = async () => {
  const response = await client.get('/auth/me');
  return response.data;
};

export const getSettings = async () => {
  const response = await client.get('/user/settings');
  return response.data;
};

export const updateSettings = async (settingsData) => {
  const response = await client.post('/user/settings', settingsData);
  return response.data;
};

export const updateProfile = async (profileData) => {
  const response = await client.put('/user/profile', profileData);
  return response.data;
};

export const uploadProfileImage = async (formData) => {
  const response = await client.post('/user/profile-image', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const checkUsernameAvailability = async (username) => {
  const response = await client.get(`/user/check-username?username=${username}`);
  return response.data;
};

export const getUserProfile = async (username) => {
  const response = await client.get(`/user/${username}`);
  return response.data;
};

export const followUser = async (userId) => {
  const response = await client.post(`/user/follow/${userId}`);
  return response.data;
};

export const unfollowUser = async (userId) => {
  const response = await client.post(`/user/unfollow/${userId}`);
  return response.data;
};

export const getFollowers = async (userId) => {
  const response = await client.get(`/user/followers/${userId}`);
  return response.data;
};

export const getFollowing = async (userId) => {
  const response = await client.get(`/user/following/${userId}`);
  return response.data;
};

export const searchUsers = async (query) => {
  const response = await client.get(`/user/search?q=${query}`);
  return response.data;
};

export const blockUser = async (targetId) => {
  const response = await client.post(`/user/block/${targetId}`);
  return response.data;
};

export const unblockUser = async (targetId) => {
  const response = await client.delete(`/user/block/${targetId}`);
  return response.data;
};

export const changePassword = async (passwordData) => {
  const response = await client.put('/users/change-password', passwordData);
  return response.data;
};

export const deleteAccount = async () => {
  const response = await client.delete('/users/me');
  return response.data;
};

export const getSecurityQuestionsStatus = async () => {
  const response = await client.get('/user/security-questions/status');
  return response.data;
};

export const setSecurityQuestions = async ({ currentPassword, questions }) => {
  const response = await client.post('/user/security-questions', { currentPassword, questions });
  return response.data;
};

export const disableSecurityQuestions = async ({ currentPassword }) => {
  const response = await client.delete('/user/security-questions', { data: { currentPassword } });
  return response.data;
};

export const getMyE2EKeys = async () => {
  const response = await client.get('/users/me/keys');
  return response.data;
};

export const registerE2EKeys = async ({ publicKeyBase64, encryptedPrivateKey }) => {
  const response = await client.post('/users/keys/register', {
    publicKeyBase64,
    encryptedPrivateKey,
  });
  return response.data;
};
