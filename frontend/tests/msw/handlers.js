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
  _id: 'c1',
  participants: [{ _id: 'u1', name: 'Demo User' }, { _id: 'u2', name: 'Mario Rossi' }],
  lastMessage: { text: 'Ciao!' },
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
    return HttpResponse.json({ success: true, message: 'ok', data: [demoConversation] });
  }),
  http.post('*/messages/conversations/:userId', ({ params }) => {
    const { userId } = params;
    const conversation = {
      ...demoConversation,
      participants: [{ _id: demoUser._id, name: 'Demo User' }, { _id: userId, name: 'Mario Rossi' }],
    };
    return HttpResponse.json({ success: true, message: 'ok', data: conversation });
  }),
  http.get('*/messages/:conversationId', ({ params }) => {
    const { conversationId } = params;
    return HttpResponse.json({
      success: true,
      message: 'ok',
      data: {
        messages: [
          {
            _id: 'm1',
            conversationId,
            text: 'Ciao!',
            sender: { _id: 'u2' },
            createdAt: new Date().toISOString(),
            readBy: [],
            attachments: [],
          },
        ],
        nextCursor: null,
      },
    });
  }),
  http.post('*/messages/:conversationId', async ({ request, params }) => {
    const { conversationId } = params;
    const contentType = request.headers.get('content-type') || '';
    let text = '';
    if (contentType.includes('multipart/form-data')) {
      // In JSDOM it's tricky to read FormData; just respond with a generic message
      text = 'file message';
    } else {
      const body = await request.json();
      text = body.text || '';
    }
    return HttpResponse.json({
      success: true,
      message: 'ok',
      data: {
        _id: Math.random().toString(36).slice(2),
        conversationId,
        text,
        sender: { _id: 'u1' },
        createdAt: new Date().toISOString(),
        readBy: [],
        attachments: [],
      },
    });
  }),
  http.put('*/messages/:conversationId/read', () => {
    return HttpResponse.json({ success: true });
  }),

  // Notifications
  http.get('*/v1/notifications', () => {
    return HttpResponse.json({ data: notifications });
  }),
  http.get('*/v1/notifications/unread-count', () => {
    const count = notifications.filter((n) => !n.read).length;
    return HttpResponse.json({ success: true, message: 'ok', data: { count } });
  }),
  http.patch('*/v1/notifications/:id/read', ({ params }) => {
    const { id } = params;
    notifications = notifications.map((n) => (String(n.id) === String(id) ? { ...n, read: true } : n));
    return HttpResponse.json({ success: true });
  }),
  http.patch('*/v1/notifications/read-all', () => {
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

  // Logout
  http.post('*/v1/auth/logout', () => {
    return HttpResponse.json({ success: true, message: 'ok' });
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
