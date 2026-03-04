import client from './client';

export const getSubscribedThreads = async (page = 1, limit = 20) => {
    const response = await client.get(`/threads/subscribed?page=${page}&limit=${limit}`);
    return response.data;
};

export const getFriendThreads = async (page = 1, limit = 20) => {
    const response = await client.get(`/threads/friends?page=${page}&limit=${limit}`);
    return response.data;
};

export const markThreadAsRead = async (threadId) => {
    const response = await client.put(`/threads/${threadId}/read`);
    return response.data;
};

export const hideThread = async (threadId) => {
    const response = await client.put(`/threads/${threadId}/hide`);
    return response.data;
};

export const unhideThread = async (threadId) => {
    const response = await client.put(`/threads/${threadId}/unhide`);
    return response.data;
};

// New endpoints

// Helper for exponential backoff
const exponentialBackoff = async (fn, retries = 3, delay = 1000) => {
    try {
        return await fn();
    } catch (error) {
        if (retries === 0) throw error;
        await new Promise(resolve => setTimeout(resolve, delay));
        return exponentialBackoff(fn, retries - 1, delay * 2);
    }
};

export const getSubscribedThreadsByEngagement = async (page = 1, limit = 50) => {
    const response = await client.get(`/threads/subscribed-by-engagement?page=${page}&limit=${limit}`);
    return response.data;
};

export const getFriendsContent = async (page = 1, limit = 100, timeRange = 'all') => {
    return exponentialBackoff(async () => {
        const response = await client.get(`/threads/friends-content?page=${page}&limit=${limit}&timeRange=${timeRange}`);
        return response.data;
    });
};

export const searchThreads = async (query) => {
    const response = await client.get(`/threads/search?q=${encodeURIComponent(query)}`);
    return response.data;
};
