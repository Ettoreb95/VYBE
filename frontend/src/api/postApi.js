import client from './client';

export const getAllPosts = async (username) => {
    const url = username ? `/posts/feed?username=${username}` : '/posts/feed';
    const response = await client.get(url);
    return response.data;
};

export const getFollowingPosts = async () => {
    const response = await client.get('/posts/feed/following');
    return response.data;
};

export const likePost = async (postId) => {
    const response = await client.put(`/posts/${postId}/like`);
    return response.data;
};

export const createPost = async (postData) => {
    // postData should be FormData if it contains files
    const response = await client.post('/posts/create', postData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
    });
    return response.data;
};
