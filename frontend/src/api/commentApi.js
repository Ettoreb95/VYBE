import client from './client';

export const createComment = async (data) => {
    const response = await client.post('/comments/create', data);
    return response.data;
};

export const getComments = async (postId, page = 1, limit = 10) => {
    const response = await client.get(`/comments/${postId}?page=${page}&limit=${limit}`);
    return response.data;
};

export const deleteComment = async (commentId) => {
    const response = await client.delete(`/comments/${commentId}`);
    return response.data;
};

export const editComment = async (commentId, content) => {
    const response = await client.put(`/comments/${commentId}`, { content });
    return response.data;
};

export const likeComment = async (commentId) => {
    const response = await client.put(`/comments/${commentId}/like`);
    return response.data;
};
