const isProd = process.env.NODE_ENV === 'production';
const baseOptions = () => ({
  httpOnly: true,
  secure: isProd ? true : false,
  sameSite: isProd ? 'None' : 'Lax',
  path: '/',
});

export const setAuthCookies = (res, accessToken, refreshToken) => {
  if (accessToken) {
    res.cookie('token', accessToken, {
      ...baseOptions(),
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('access-token', accessToken, {
      ...baseOptions(),
      maxAge: 15 * 60 * 1000,
    });
  }
  if (refreshToken) {
    res.cookie('refresh-token', refreshToken, {
      ...baseOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
};

export const clearAuthCookies = (res) => {
  const opts = baseOptions();
  res.clearCookie('token', opts);
  res.clearCookie('access-token', opts);
  res.clearCookie('refresh-token', opts);
};

export const setPending2faCookie = (res, token) => {
  res.cookie('pending-2fa', token, {
    ...baseOptions(),
    maxAge: 10 * 60 * 1000,
  });
};

export const clearPending2faCookie = (res) => {
  res.clearCookie('pending-2fa', baseOptions());
};
