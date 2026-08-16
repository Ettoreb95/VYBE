import axios from 'axios';
import { config } from '@/config';

const api = axios.create({
  baseURL: config.serverUrl,
  withCredentials: true,
});

let isRefreshing = false;
let failedQueue = [];
let csrfTokenCache = '';
let csrfFetchedAt = 0;
let logoutInProgress = false;

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

const markLogoutInProgress = () => {
  logoutInProgress = true;
  isRefreshing = false;
  csrfTokenCache = '';
  csrfFetchedAt = 0;
  processQueue(new Error('LOGOUT_IN_PROGRESS'));
};

if (typeof window !== 'undefined' && window?.addEventListener) {
  window.addEventListener('auth:logout-intent', markLogoutInProgress);
  window.addEventListener('auth:logout', markLogoutInProgress);
}

// Attach CSRF token proactively for mutating requests
api.interceptors.request.use(
  async (req) => {
    const method = (req.method || 'get').toLowerCase();
    const needsCsrf = ['post', 'put', 'patch', 'delete'].includes(method);
    if (!needsCsrf) return req;
    if (!req.headers) req.headers = {};
    if (req.headers['x-csrf-token']) return req;

    const now = Date.now();
    const isFresh = csrfTokenCache && now - csrfFetchedAt < 60_000; // 60s cache
    try {
      if (!isFresh) {
        const base = (config.serverUrl || '').replace(/\/+$/, '');
        const csrfUrl = `${base}/auth/csrf-token`;
        const res = await axios.get(csrfUrl, { withCredentials: true });
        csrfTokenCache =
          res.data?.data?.token ||
          res.data?.csrfToken ||
          res.headers['x-csrf-token'] ||
          res.headers['X-CSRF-Token'] ||
          '';
        csrfFetchedAt = Date.now();
      }
      if (csrfTokenCache) {
        req.headers['x-csrf-token'] = csrfTokenCache;
      }
    } catch (_e) {
      // Best-effort: proceed without token; server will 401/403 and response interceptor will handle
    }
    return req;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => {
    const url = response?.config?.url || '';
    if (url.includes('/auth/signin') || url.includes('/auth/refresh-token')) {
      logoutInProgress = false;
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 403 &&
      error.response?.data?.message === 'Invalid CSRF token' &&
      !originalRequest?._csrfRetry &&
      !originalRequest?.url?.includes('/auth/csrf-token')
    ) {
      originalRequest._csrfRetry = true;
      try {
        const base = (config.serverUrl || '').replace(/\/+$/, '');
        const csrfRes = await axios.get(`${base}/auth/csrf-token`, { withCredentials: true });
        const csrfToken =
          csrfRes.data?.data?.token ||
          csrfRes.data?.csrfToken ||
          csrfRes.headers['x-csrf-token'] ||
          csrfRes.headers['X-CSRF-Token'] ||
          '';
        if (csrfToken) {
          csrfTokenCache = csrfToken;
          csrfFetchedAt = Date.now();
          if (!originalRequest.headers) originalRequest.headers = {};
          originalRequest.headers['x-csrf-token'] = csrfToken;
        }
        return api(originalRequest);
      } catch (csrfErr) {
        return Promise.reject(csrfErr);
      }
    }

    if (
      !logoutInProgress &&
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/me') &&
      !originalRequest.url?.includes('/auth/csrf-token') &&
      !originalRequest.url?.includes('/auth/refresh-token') &&
      !originalRequest.url?.includes('/auth/signin')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => api(originalRequest))
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const base = (config.serverUrl || '').replace(/\/+$/, '');
        const csrfRes = await axios.get(`${base}/auth/csrf-token`, { withCredentials: true });
        const csrfToken =
          csrfRes.data?.data?.token ||
          csrfRes.data?.csrfToken ||
          csrfRes.headers['x-csrf-token'] ||
          '';

        await axios.post(
          `${base}/auth/refresh-token`,
          {},
          {
            withCredentials: true,
            headers: { 'x-csrf-token': csrfToken },
          },
        );

        processQueue(null);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        markLogoutInProgress();
        if (!originalRequest.url?.includes('/auth/me')) {
          window.dispatchEvent(new CustomEvent('auth:logout'));
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default api;
