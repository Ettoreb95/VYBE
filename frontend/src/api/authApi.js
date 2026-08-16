import client from './client';

const MOCK_USER = {
  _id: 'mock-user-id',
  username: 'DemoUser',
  email: 'demo@vybe.com',
  profileImage: 'https://ui-avatars.com/api/?name=Demo+User&background=8B5A3C&color=fff',
  bio: 'This is a demo account for preview purposes.',
  followers: [],
  following: [],
  createdAt: new Date().toISOString(),
};

export const login = async (credentials) => {
  // Mock login for demo purposes if backend is unavailable or for testing
  if (credentials.email === 'demo@vybe.com' && credentials.password === 'Password123!') {
    localStorage.setItem('isDemo', 'true');
    return {
      success: true,
      user: MOCK_USER,
      message: 'Demo login successful',
    };
  }

  const response = await client.post('/auth/signin', credentials);
  return response.data;
};

export const signup = async (userData) => {
  const response = await client.post('/auth/register', userData);
  return response.data;
};

export const logout = async () => {
  if (localStorage.getItem('isDemo')) {
    localStorage.removeItem('isDemo');
    return { success: true, message: 'Logged out from demo' };
  }
  const response = await client.post('/auth/logout');
  return response.data;
};

export const getCurrentUser = async () => {
  if (localStorage.getItem('isDemo')) {
    return {
      success: true,
      user: MOCK_USER,
    };
  }
  const response = await client.get('/auth/me');
  return response.data;
};

export const logoutAllDevices = async () => {
  const response = await client.post('/auth/logout-all');
  return response.data;
};

export const forgotPassword = async (email) => {
  const response = await client.post('/auth/forgot-password', { email });
  return response.data;
};

export const setup2FA = async () => {
  const response = await client.post('/auth/2fa/setup');
  return response.data;
};

export const verify2FA = async (token) => {
  const response = await client.post('/auth/2fa/verify', { token });
  return response.data;
};

export const disable2FA = async () => {
  const response = await client.delete('/auth/2fa/disable');
  return response.data;
};

export const verifyEmail = async ({ email, otp }) => {
  const response = await client.post('/auth/verify-email', { email, otp });
  return response.data;
};

export const resendVerification = async ({ email }) => {
  const response = await client.post('/auth/resend-verification', { email });
  return response.data;
};

export const resendConfirmation = async ({ email }) => {
  const response = await client.post('/auth/resend-confirmation', { email });
  return response.data;
};

export const recoverySqChallenge = async ({ email }) => {
  const response = await client.post('/auth/recovery/security-questions/challenge', { email });
  return response.data;
};

export const recoverySqResetPassword = async ({ challengeToken, answers, newPassword }) => {
  const response = await client.post('/auth/recovery/security-questions/reset', {
    challengeToken,
    answers,
    newPassword,
  });
  return response.data;
};
