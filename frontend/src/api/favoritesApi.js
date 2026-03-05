import client from './client';

export const getFavorites = async () => {
    try {
        const response = await client.get('/user/favorites');
        return response.data.favorites;
    } catch (error) {
        console.error("Error fetching favorites:", error);
        throw error;
    }
};

export const removeFavorite = async (postId) => {
    try {
        const response = await client.delete(`/user/favorites/${postId}`);
        return response.data;
    } catch (error) {
        console.error("Error removing favorite:", error);
        throw error;
    }
};

export const addFavorite = async (postId) => {
    try {
        const response = await client.post(`/user/favorites`, { postId });
        return response.data;
    } catch (error) {
        console.error("Error adding favorite:", error);
        throw error;
    }
};
