// MSW handlers for API endpoints used in tests
// Requires: msw >= v2
import { http, HttpResponse } from 'msw';

const demoUser = {
  _id: 'u1',
  username: 'DemoUser',
  email: 'demo@vybe.com',
  profileImage: null,
};

const demoConversation = {
  id: 'c1',
  participants: [{ id: 'u1', name: 'Demo User' }, { id: 'u2', name: 'Mario Rossi' }],
  otherUser: { id: 'u2', name: 'Mario Rossi' },
  lastMessage: 'Ciao!',
  unreadCount: 1,
  timestamp: '10:00',
};

let notifications = [
  {
    id: 'n1',
    type: 'like',
    typeKey: 'like',
    read: false,
    user: 'MarioR',
    target: { type: 'post', id: 'thread123' },
    createdAt: new Date().toISOString(),
  },
  {
    id: 'n2',
    type: 'follow',
    typeKey: 'follow',
    read: true,
    user: 'Anna',
    target: { type: 'user', id: 'anna' },
    createdAt: new Date().toISOString(),
  },
];

export const handlers = [
  // Auth
  http.post('*/auth/signin', async ({ request }) => {
    const body = await request.json();
    if (body.email === 'bad@example.com') {
      return HttpResponse.json({ code: 'INVALID_CREDENTIALS', message: 'Credenziali non valide' }, { status: 401 });
    }
    return HttpResponse.json({ success: true, user: demoUser, message: 'ok' });
  }),
  http.post('*/auth/signup', async ({ request }) => {
    const body = await request.json();
    if (!body?.email || !body?.password || !body?.username) {
      return HttpResponse.json({ code: 'VALIDATION_ERROR', message: 'Dati mancanti' }, { status: 400 });
    }
    if (body.username === 'taken') {
      return HttpResponse.json({ code: 'USERNAME_TAKEN', message: 'Username già in uso', field: 'username' }, { status: 400 });
    }
    return HttpResponse.json({ success: true, message: 'Registered' }, { status: 201 });
  }),

  // Posts feed and like
  http.get('*/posts/feed', () => {
    return HttpResponse.json({
      posts: [
        {
          _id: 'p1',
          content: 'Hello world',
          author: { username: 'DemoUser' },
          likes: [],
          comments: [],
          createdAt: new Date().toISOString(),
        },
      ],
      nextCursor: null,
      hasMore: false,
    });
  }),
  http.put('*/posts/:postId/like', ({ params }) => {
    const { postId: _postId } = params;
    // Return a fake likes array
    return HttpResponse.json({ likes: [{ _id: 'u1' }] });
  }),

  // Favorites
  http.post('*/user/favorites', async () => {
    return HttpResponse.json({ success: true });
  }),
  http.delete('*/user/favorites/:postId', async () => {
    return HttpResponse.json({ success: true });
  }),

  // Messages
  http.get('*/messages/conversations', () => {
    return HttpResponse.json({ conversations: [demoConversation] });
  }),
  http.get('*/messages/conversation/:userId', ({ params }) => {
    const { userId } = params;
    const conversation = { ...demoConversation, id: 'c1' };
    const messages = [
      { id: 'm1', text: 'Ciao!', senderId: userId, createdAt: new Date().toISOString(), readBy: [] },
    ];
    return HttpResponse.json({ conversation, messages, hasMore: false });
  }),
  http.get('*/messages/:conversationId/messages', ({ params, request: _request }) => {
    const { conversationId: _conversationId } = params;
    return HttpResponse.json({ messages: [], hasMore: false });
  }),
  http.post('*/messages/send', async ({ request }) => {
    const contentType = request.headers.get('content-type') || '';
    let text = '';
    if (contentType.includes('multipart/form-data')) {
      // In JSDOM it's tricky to read FormData; just respond with a generic message
      text = 'file message';
    } else {
      const body = await request.json();
      text = body.text || '';
    }
    return HttpResponse.json({ message: { id: Math.random().toString(36).slice(2), text, senderId: 'u1', createdAt: new Date().toISOString(), readBy: [] } });
  }),
  http.put('*/messages/conversations/:conversationId/read', () => {
    return HttpResponse.json({ success: true });
  }),

  // Notifications
  http.get('*/v1/notifications', () => {
    return HttpResponse.json({ data: notifications });
  }),
  http.patch('*/v1/notifications/:id/read', ({ params }) => {
    const { id } = params;
    notifications = notifications.map((n) => (String(n.id) === String(id) ? { ...n, read: true } : n));
    return HttpResponse.json({ success: true });
  }),
  http.post('*/v1/notifications/read-all', () => {
    notifications = notifications.map((n) => ({ ...n, read: true }));
    return HttpResponse.json({ success: true });
  }),
  http.delete('*/v1/notifications/:id', ({ params }) => {
    const { id } = params;
    notifications = notifications.filter((n) => String(n.id) !== String(id));
    return HttpResponse.json({ success: true });
  }),

  // FIX: csrf-token richiesto all'avvio del client Axios
  http.get('http://localhost:5001/api/v1/auth/csrf-token', () => {
    return HttpResponse.json({ csrfToken: 'test-csrf-token' });
  }),

  // FIX: bookmark/favorites — causa il fallimento del test PostCard
  http.post('http://localhost:5001/api/v1/user/favorites', () => {
    return HttpResponse.json({ success: true, favorited: true });
  }),

  // Rimozione bookmark (DELETE o POST con toggle — adatta al tuo endpoint)
  http.delete('http://localhost:5001/api/v1/user/favorites/:postId', () => {
    return HttpResponse.json({ success: true, favorited: false });
  }),
];
