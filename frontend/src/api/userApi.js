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
