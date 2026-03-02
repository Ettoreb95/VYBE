import client from './client';

export const getFavorites = async () => {
    const response = await client.get('/favorites');
    return response.data;
};

export const addFavorite = async (postId) => {
    const response = await client.post(`/favorites/${postId}`);
    return response.data;
};

export const removeFavorite = async (postId) => {
    const response = await client.delete(`/favorites/${postId}`);
    return response.data;
};
