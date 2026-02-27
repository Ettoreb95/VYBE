import client from './client';

export const createComment = async (data) => {
    const response = await client.post('/comments/create', data);
    return response.data;
};

export const getComments = async (postId) => {
    const response = await client.get(`/comments/${postId}`);
    return response.data;
};
