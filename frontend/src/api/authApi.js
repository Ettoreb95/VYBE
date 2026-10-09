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
  try {
    const response = await client.post('/auth/signin', credentials);
    try {
      localStorage.removeItem('isDemo');
    } catch (_err) {
      void _err;
    }
    return response.data;
  } catch (error) {
    const isDemoCredentials =
      credentials.email === 'demo@vybe.com' && credentials.password === 'Password123!';
    const backendUnavailable = !error?.response || error?.response?.status === 503;

    // Mock login only as a fallback when the backend is really unavailable.
    if (isDemoCredentials && backendUnavailable) {
      localStorage.setItem('isDemo', 'true');
      return {
        success: true,
        user: MOCK_USER,
        message: 'Demo login successful',
      };
    }

    throw error;
  }
};

export const confirmLogin2FA = async ({ otp, tempToken }) => {
  const response = await client.post('/auth/2fa/confirm', { otp, tempToken });
  return response.data;
};

export const verifyLoginOtp = async ({ otp }) => {
  const response = await client.post('/auth/verify-otp', { otp });
  return response.data;
};

export const resendLoginOtp = async () => {
  const response = await client.post('/auth/resend-otp');
  return response.data;
};

export const signup = async (userData) => {
  const response = await client.post('/auth/signup', userData);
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
  return {
    ...response.data,
    ...(response.data?.data || {}),
  };
};

export const verify2FA = async (otp) => {
  const response = await client.post('/auth/2fa/verify', { otp });
  return {
    ...response.data,
    ...(response.data?.data || {}),
  };
};

export const disable2FA = async ({ password, otp }) => {
  const response = await client.delete('/auth/2fa/disable', {
    data: { password, otp },
  });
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
