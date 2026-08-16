export { config } from './config';
export { default as monitoring } from './monitoring';

export const api = {
  client: () => import('./api/client').then((m) => m.default),
  admin: () => import('./api/adminApi'),
  auth: () => import('./api/authApi'),
  comment: () => import('./api/commentApi'),
  favorites: () => import('./api/favoritesApi'),
  messages: () => import('./api/messages'),
  notifications: () => import('./api/notificationsApi'),
  post: () => import('./api/postApi'),
  search: () => import('./api/searchApi'),
  thread: () => import('./api/threadApi'),
  threads: () => import('./api/threads'),
  user: () => import('./api/userApi'),
};
