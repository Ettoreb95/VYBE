import client from './client';

export const login = async (credentials) => {
    const response = await client.post('/auth/signin', credentials);
    return response.data;
};

export const signup = async (userData) => {
    const response = await client.post('/auth/signup', userData);
    return response.data;
};

export const logout = async () => {
    const response = await client.post('/auth/logout');
    return response.data;
};

export const getCurrentUser = async () => {
    const response = await client.get('/auth/me');
    return response.data;
};
