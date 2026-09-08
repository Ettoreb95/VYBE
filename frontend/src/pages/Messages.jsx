import React, { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Paperclip, Send, MessageCircle, Plus, Search } from 'lucide-react';
import { useToast } from '../components/ToastProvider';
import { useLanguage } from '../contexts/LanguageContext';
import { useSocket } from '../hooks/useSocket';
import { useFormatters } from '../hooks/useFormatters';
import { useCrypto } from '../hooks/useCrypto';
import { searchUsers as searchUsersApi } from '../api/userApi';
import E2ESetupBanner from '../components/E2ESetupBanner';
import {
  fetchConversations,
  openConversationWithUser,
  fetchOlderMessages,
  sendMessage as sendMessageThunk,
  setActiveConversation as setActiveConversationAction,
  receiveSocketMessage,
  setTypingState,
  updateReadReceipts,
  markConversationRead,
} from '../redux/messagesSlice';

const Messages = () => {
  const { t } = useLanguage();
  const formatters = useFormatters();
  const { addToast } = useToast();
  const dispatch = useDispatch();
  const { currentUser } = useSelector((state) => state.user);
  const {
    conversations: conversationsFromStore,
    activeConversationId: activeConversationIdFromStore,
    messagesById: messagesByIdFromStore,
    uploadProgressByConversationId,
  } = useSelector((state) => state.messages);
  const location = useLocation();
  const navigate = useNavigate();
  const [messageInput, setMessageInput] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const { socket, onlineUsers } = useSocket() || {};
  const cryptoApi = useCrypto();
  const listRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const demoInitRef = useRef(false);
  const demoSentUrlsRef = useRef([]);
  const MAX_FILE_BYTES = 5 * 1024 * 1024 * 1024;
  const MAX_FILES = 10;
  const [viewer, setViewer] = useState(null);
  const [receiptOpenForId, setReceiptOpenForId] = useState(null);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatQuery, setNewChatQuery] = useState('');
  const [newChatResults, setNewChatResults] = useState([]);
  const [newChatLoading, setNewChatLoading] = useState(false);
  const newChatInputRef = useRef(null);

  // Get search query from URL
  const searchParams = new URLSearchParams(location.search);
  const searchQuery = searchParams.get('q') || '';
  const isDemoChat =
    import.meta.env.VITE_DEMO === '1' ||
    (import.meta.env.DEV &&
      import.meta.env.MODE !== 'test' &&
      searchParams.get('demoChat') === '1');
  const [filterText, setFilterText] = useState(searchQuery);
  const [demoConversations, setDemoConversations] = useState([]);
  const [demoActiveConversationId, setDemoActiveConversationId] = useState(null);
  const [demoMessagesById, setDemoMessagesById] = useState({});

  useEffect(() => {
    if (!isDemoChat) return;
    if (!Array.isArray(demoConversations) || demoConversations.length === 0) return;
    const nextTotal = demoConversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
    const params = new URLSearchParams(location.search);
    const nextValue = String(nextTotal);
    if (params.get('demoUnread') === nextValue) return;
    params.set('demoUnread', nextValue);
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
  }, [isDemoChat, demoConversations, location.pathname, location.search, navigate]);

  // Sync URL -> State
  useEffect(() => {
    setFilterText(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (isDemoChat) return;
    dispatch(fetchConversations());
  }, [dispatch, isDemoChat]);

  useEffect(() => {
    if (!isDemoChat) return;
    if (demoInitRef.current) return;
    if (!currentUser?._id) return;
    demoInitRef.current = true;

    const now = Date.now();
    const logoUrl = new URL('../assets/vybe_logo_512.png', import.meta.url).href;
    const me = {
      _id: currentUser._id,
      username: currentUser.username,
      name: currentUser.name || currentUser.username,
    };
    const mario = { _id: 'u2', username: 'mrossi', name: 'Mario Rossi' };
    const giulia = { _id: 'u3', username: 'gbi', name: 'Giulia Bianchi' };

    const conv1Id = 'demo-conv-1';
    const conv2Id = 'demo-conv-2';
    const conv3Id = 'demo-conv-3';

    const conv1Items = [
      {
        _id: 'c1-m1',
        sender: mario,
        text: 'Ciao! Ho visto il tuo thread, davvero top.',
        createdAt: new Date(now - 1000 * 60 * 55).toISOString(),
        deliveredTo: [{ user: me._id, deliveredAt: new Date(now - 1000 * 60 * 54).toISOString() }],
        readBy: [{ user: me._id, readAt: new Date(now - 1000 * 60 * 53).toISOString() }],
      },
      {
        _id: 'c1-m2',
        sender: me,
        text: 'Grazie! Se vuoi ti mando anche gli appunti e la parte sul deploy.',
        createdAt: new Date(now - 1000 * 60 * 53).toISOString(),
        deliveredTo: [
          { user: mario._id, deliveredAt: new Date(now - 1000 * 60 * 52).toISOString() },
        ],
        readBy: [{ user: mario._id, readAt: new Date(now - 1000 * 60 * 51).toISOString() }],
      },
      {
        _id: 'c1-m3',
        sender: mario,
        text: "Sì, volentieri. Ah, mi interessa anche come gestisci i messaggi non letti nella sidebar: così capisco subito se c'è qualcosa da aprire.",
        createdAt: new Date(now - 1000 * 60 * 50).toISOString(),
        deliveredTo: [{ user: me._id, deliveredAt: new Date(now - 1000 * 60 * 49).toISOString() }],
        readBy: [{ user: me._id, readAt: new Date(now - 1000 * 60 * 48).toISOString() }],
      },
      {
        _id: 'c1-m4',
        sender: me,
        text: 'Perfetto. Intanto ti lascio un file (mock) per vedere come appaiono gli allegati.',
        createdAt: new Date(now - 1000 * 60 * 49).toISOString(),
        deliveredTo: [
          { user: mario._id, deliveredAt: new Date(now - 1000 * 60 * 48).toISOString() },
        ],
        readBy: [{ user: mario._id, readAt: new Date(now - 1000 * 60 * 47).toISOString() }],
        attachments: [
          {
            _id: 'att-1',
            url: logoUrl,
            mimetype: 'image/png',
            originalName: 'vybe_logo_512.png',
          },
        ],
      },
      {
        _id: 'c1-m5',
        sender: mario,
        text: 'Ricevuto! Ultima cosa: se scrivo un messaggio lungo, va a capo correttamente su mobile?',
        createdAt: new Date(now - 1000 * 60 * 2).toISOString(),
        deliveredTo: [{ user: me._id, deliveredAt: new Date(now - 1000 * 60 * 2).toISOString() }],
        readBy: [],
      },
      {
        _id: 'c1-m6',
        sender: mario,
        text: 'Questo è un messaggio volutamente molto lungo per testare il wrapping, i limiti di larghezza e la leggibilità. Deve restare dentro al bubble, non uscire dai bordi e non spostare elementi della UI.',
        createdAt: new Date(now - 1000 * 60).toISOString(),
        deliveredTo: [{ user: me._id, deliveredAt: new Date(now - 1000 * 60).toISOString() }],
        readBy: [],
      },
    ];

    const conv2Items = [
      {
        _id: 'c2-m1',
        sender: giulia,
        text: 'Ciao! Ti ho mandato una richiesta su un topic.',
        createdAt: new Date(now - 1000 * 60 * 180).toISOString(),
        deliveredTo: [{ user: me._id, deliveredAt: new Date(now - 1000 * 60 * 179).toISOString() }],
        readBy: [{ user: me._id, readAt: new Date(now - 1000 * 60 * 178).toISOString() }],
      },
      {
        _id: 'c2-m2',
        sender: me,
        text: 'Vista, grazie. Ti rispondo tra poco.',
        createdAt: new Date(now - 1000 * 60 * 178).toISOString(),
        deliveredTo: [
          { user: giulia._id, deliveredAt: new Date(now - 1000 * 60 * 177).toISOString() },
        ],
        readBy: [],
      },
    ];

    const conv3Items = [
      {
        _id: 'c3-m1',
        sender: mario,
        text: 'Ragazzi, facciamo un check veloce su UI e accessibilità?',
        createdAt: new Date(now - 1000 * 60 * 90).toISOString(),
        deliveredTo: [{ user: me._id, deliveredAt: new Date(now - 1000 * 60 * 89).toISOString() }],
        readBy: [{ user: me._id, readAt: new Date(now - 1000 * 60 * 88).toISOString() }],
      },
      {
        _id: 'c3-m2',
        sender: giulia,
        text: 'Ok. Io controllo la parte notifiche e badge.',
        createdAt: new Date(now - 1000 * 60 * 88).toISOString(),
        deliveredTo: [{ user: me._id, deliveredAt: new Date(now - 1000 * 60 * 87).toISOString() }],
        readBy: [{ user: me._id, readAt: new Date(now - 1000 * 60 * 86).toISOString() }],
      },
      {
        _id: 'c3-m3',
        sender: me,
        text: 'Io verifico desktop/mobile e che aria-label sia corretto.',
        createdAt: new Date(now - 1000 * 60 * 87).toISOString(),
        deliveredTo: [
          { user: mario._id, deliveredAt: new Date(now - 1000 * 60 * 86).toISOString() },
          { user: giulia._id, deliveredAt: new Date(now - 1000 * 60 * 86).toISOString() },
        ],
        readBy: [{ user: mario._id, readAt: new Date(now - 1000 * 60 * 85).toISOString() }],
      },
      {
        _id: 'c3-m4',
        sender: giulia,
        text: 'Perfetto. Sulla chat, aprendo la conversazione deve azzerare i non letti.',
        createdAt: new Date(now - 1000 * 60 * 5).toISOString(),
        deliveredTo: [{ user: me._id, deliveredAt: new Date(now - 1000 * 60 * 5).toISOString() }],
        readBy: [],
      },
    ];

    const demoConversations = [
      {
        _id: conv1Id,
        participants: [me, mario],
        lastMessage: conv1Items[conv1Items.length - 1].text,
        unreadCount: 2,
        timestamp: '1m',
      },
      {
        _id: conv2Id,
        participants: [me, giulia],
        lastMessage: conv2Items[conv2Items.length - 1].text,
        unreadCount: 0,
        timestamp: '3h',
      },
      {
        _id: conv3Id,
        participants: [me, mario, giulia],
        lastMessage: conv3Items[conv3Items.length - 1].text,
        unreadCount: 5,
        timestamp: '5m',
      },
    ];

    setDemoConversations(demoConversations);
    setDemoMessagesById({
      [conv1Id]: { items: conv1Items, page: 1, hasMore: false, loading: false },
      [conv2Id]: { items: conv2Items, page: 1, hasMore: false, loading: false },
      [conv3Id]: { items: conv3Items, page: 1, hasMore: false, loading: false },
    });
    setDemoActiveConversationId(conv1Id);
  }, [isDemoChat, currentUser?._id, currentUser?.name, currentUser?.username]);

  const conversations = isDemoChat ? demoConversations : conversationsFromStore;
  const activeConversationId = isDemoChat
    ? demoActiveConversationId
    : activeConversationIdFromStore;
  const messagesById = isDemoChat ? demoMessagesById : messagesByIdFromStore;

  const activeConversation = useMemo(() => {
    return conversations.find((c) => (c._id || c.id) === activeConversationId) || null;
  }, [conversations, activeConversationId]);

  const activeBucket = activeConversationId ? messagesById[activeConversationId] : null;
  const currentMessages = useMemo(() => activeBucket?.items || [], [activeBucket]);
  const nextCursor = activeBucket?.nextCursor || null;
  const hasMore = isDemoChat ? Boolean(activeBucket?.hasMore) : Boolean(nextCursor);
  const isLoadingMore = activeBucket?.loading || false;
  const uploadProgress = activeConversationId
    ? uploadProgressByConversationId?.[activeConversationId]
    : undefined;

  const getOtherUser = (conv) => {
    if (!conv) return null;
    if (conv.otherUser) return conv.otherUser;
    const me = currentUser?._id;
    const participant = conv.participants?.find((p) => (p._id || p.id) !== me) || conv.user;
    return participant || null;
  };

  const otherUser = getOtherUser(activeConversation);
  const isOtherOnline = !!(
    otherUser &&
    onlineUsers &&
    onlineUsers.includes(otherUser._id || otherUser.id)
  );

  // Filtro conversazioni
  const filteredConversations = conversations.filter((conv) => {
    const other = getOtherUser(conv);
    const name = other?.name || other?.username || '';
    const last =
      typeof conv.lastMessage === 'string' ? conv.lastMessage : conv.lastMessage?.text || '';
    if (!filterText) return true;
    const lowerFilter = filterText.toLowerCase();
    return name.toLowerCase().includes(lowerFilter) || last.toLowerCase().includes(lowerFilter);
  });

  const handleOpenConversation = (conv) => {
    if (isDemoChat) {
      const cid = conv?._id || conv?.id;
      if (!cid) return;
      setDemoActiveConversationId(cid);
      setDemoConversations((prev) =>
        prev.map((c) => ((c._id || c.id) === cid ? { ...c, unreadCount: 0 } : c)),
      );
      return;
    }
    const other = getOtherUser(conv);
    const userId = other?._id || other?.id;
    if (userId) {
      dispatch(openConversationWithUser({ userId })).then((res) => {
        const conversation = res.payload?.conversation || res.payload;
        const cid = conversation?._id || conversation?.id;
        if (cid) {
          dispatch(setActiveConversationAction(cid));
          dispatch(markConversationRead({ conversationId: cid }));
        }
      });
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    const plaintextToSend = messageInput;
    if (!messageInput.trim() && (!selectedFiles || selectedFiles.length === 0)) return;
    if (!activeConversationId) return;
    if (isDemoChat) {
      const now = Date.now();
      const demoAttachments = (selectedFiles || []).map((f) => ({
        _id: f.id,
        url: f.url,
        mimetype: f.file?.type || '',
        originalName: f.file?.name || 'file',
        size: f.file?.size || 0,
      }));
      const msg = {
        _id: `demo-${now}`,
        sender: { _id: currentUser?._id, username: currentUser?.username, name: currentUser?.name },
        text: messageInput,
        createdAt: new Date(now).toISOString(),
        readBy: [],
        attachments: demoAttachments,
      };
      setDemoMessagesById((prev) => {
        const bucket = prev[activeConversationId] || { items: [], page: 1, hasMore: false };
        return {
          ...prev,
          [activeConversationId]: { ...bucket, items: [...bucket.items, msg] },
        };
      });
      setDemoConversations((prev) =>
        prev.map((c) =>
          (c._id || c.id) === activeConversationId
            ? { ...c, lastMessage: messageInput, timestamp: 'Ora', unreadCount: 0 }
            : c,
        ),
      );
      setMessageInput('');
      demoSentUrlsRef.current = [
        ...(Array.isArray(demoSentUrlsRef.current) ? demoSentUrlsRef.current : []),
        ...(Array.isArray(selectedFiles) ? selectedFiles.map((f) => f.url) : []),
      ];
      clearAllSelectedFiles({ preserveUrls: true });
      if (e.target && e.target.reset) e.target.reset();
      return;
    }
    dispatch(
      sendMessageThunk({
        conversationId: activeConversationId,
        text: messageInput,
        files: selectedFiles.map((f) => f.file),
      }),
    )
      .unwrap()
      .then(({ message }) => {
        if (socket && otherUser) {
          (async () => {
            try {
              const conversationKey = await cryptoApi.getConversationKey(activeConversationId);
              const e2e = await cryptoApi.encryptMessage(plaintextToSend, conversationKey);
              socket.emit('sendMessage', {
                conversationId: activeConversationId,
                to: otherUser._id || otherUser.id,
                messageId: message?._id || message?.id,
                message: {
                  _id: message?._id || message?.id,
                  sender: currentUser?._id || currentUser?.id,
                  e2e,
                  createdAt: message?.createdAt || new Date().toISOString(),
                  attachments: Array.isArray(message?.attachments) ? message.attachments : [],
                },
              });
            } catch {
              socket.emit('sendMessage', {
                conversationId: activeConversationId,
                to: otherUser._id || otherUser.id,
                messageId: message?._id || message?.id,
              });
            }
          })();
        }
      })
      .catch(() => {})
      .finally(() => {
        setMessageInput('');
        clearAllSelectedFiles();
        if (e.target && e.target.reset) e.target.reset();
      });
  };

  const handleTyping = (value) => {
    setMessageInput(value);
    if (isDemoChat) return;
    if (!socket || !activeConversationId || !otherUser) return;
    socket.emit('typing', {
      conversationId: activeConversationId,
      to: otherUser._id || otherUser.id,
    });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('stopTyping', {
        conversationId: activeConversationId,
        to: otherUser._id || otherUser.id,
      });
    }, 1200);
  };

  useEffect(() => {
    if (isDemoChat) return;
    if (!socket) return;
    const onTyping = ({ conversationId }) => {
      dispatch(setTypingState({ conversationId, isTyping: true }));
    };
    const onStopTyping = ({ conversationId }) => {
      dispatch(setTypingState({ conversationId, isTyping: false }));
    };
    const onMessage = (payload) => {
      dispatch(
        receiveSocketMessage({ conversationId: payload.conversationId, message: payload.message }),
      );
    };
    const onMessagesRead = ({ conversationId, messageIds, userId }) => {
      dispatch(updateReadReceipts({ conversationId, messageIds, userId }));
      if (activeConversationId === conversationId) {
        dispatch(markConversationRead({ conversationId }));
      }
    };
    socket.on('typing', onTyping);
    socket.on('stopTyping', onStopTyping);
    socket.on('message', onMessage);
    socket.on('messagesRead', onMessagesRead);
    return () => {
      socket.off('typing', onTyping);
      socket.off('stopTyping', onStopTyping);
      socket.off('message', onMessage);
      socket.off('messagesRead', onMessagesRead);
    };
  }, [socket, dispatch, activeConversationId, isDemoChat]);

  useEffect(() => {
    if (isDemoChat) return;
    if (!listRef.current || !activeConversationId || !hasMore || isLoadingMore || !nextCursor)
      return;
    const el = listRef.current;
    const onScroll = () => {
      if (el.scrollTop <= 0) {
        const prevHeight = el.scrollHeight;
        dispatch(
          fetchOlderMessages({ conversationId: activeConversationId, cursor: nextCursor }),
        ).then(() => {
          const newHeight = el.scrollHeight;
          el.scrollTop = newHeight - prevHeight;
        });
      }
    };
    el.addEventListener('scroll', onScroll);
    return () => el.removeEventListener('scroll', onScroll);
  }, [dispatch, activeConversationId, nextCursor, hasMore, isLoadingMore, isDemoChat]);

  useEffect(() => {
    if (isDemoChat) return;
    if (activeConversationId) {
      dispatch(markConversationRead({ conversationId: activeConversationId }));
      if (socket && otherUser) {
        const othersMessages = currentMessages.filter(
          (m) => (m.sender?._id || m.senderId) === (otherUser._id || otherUser.id),
        );
        const ids = othersMessages.map((m) => m._id || m.id);
        if (ids.length > 0) {
          socket.emit('readMessages', { conversationId: activeConversationId, messageIds: ids });
        }
      }
    }
  }, [activeConversationId, socket, otherUser, currentMessages, dispatch, isDemoChat]);

  const initialsFromName = (name = '') => {
    const parts = name.trim().split(' ').filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  const startNewChatWithUser = async (user) => {
    const userId = user?._id || user?.id;
    if (!userId || !currentUser?._id) return;
    if (String(userId) === String(currentUser._id)) return;

    if (isDemoChat) {
      const me = {
        _id: currentUser._id,
        username: currentUser.username,
        name: currentUser.name || currentUser.username,
      };
      const other = { _id: userId, username: user.username, name: user.name || user.username };
      const convId = `demo-conv-${userId}`;
      const now = Date.now();

      setDemoConversations((prev) => {
        const existing = Array.isArray(prev) ? prev : [];
        const already = existing.find((c) => (c._id || c.id) === convId);
        if (already) return existing;
        return [
          {
            _id: convId,
            participants: [me, other],
            lastMessage: '',
            unreadCount: 0,
            timestamp: 'Ora',
          },
          ...existing,
        ];
      });
      setDemoMessagesById((prev) => {
        const existing = prev || {};
        if (existing[convId]) return existing;
        return {
          ...existing,
          [convId]: {
            items: [
              {
                _id: `demo-${now}`,
                sender: other,
                text: 'Ciao! Vuoi provare l’invio di allegati?',
                createdAt: new Date(now).toISOString(),
                deliveredTo: [{ user: me._id, deliveredAt: new Date(now).toISOString() }],
                readBy: [],
                attachments: [],
              },
            ],
            page: 1,
            hasMore: false,
            loading: false,
          },
        };
      });
      setDemoActiveConversationId(convId);
      setNewChatOpen(false);
      setNewChatQuery('');
      setNewChatResults([]);
      return;
    }

    try {
      const res = await dispatch(openConversationWithUser({ userId })).unwrap();
      const conversation = res?.conversation || res;
      const conversationId = conversation?._id || conversation?.id;
      if (conversationId) {
        dispatch(setActiveConversationAction(conversationId));
        dispatch(markConversationRead({ conversationId }));
      }
      setNewChatOpen(false);
      setNewChatQuery('');
      setNewChatResults([]);
    } catch (_err) {
      addToast('Impossibile avviare la chat', 'error');
    }
  };

  const handleFilesChange = (e) => {
    const incoming = Array.from(e.target.files || []);
    if (incoming.length === 0) return;
    const normalized = incoming
      .filter((f) => (f?.size || 0) <= MAX_FILE_BYTES)
      .map((file) => ({
        id: `${file.name}:${file.size}:${file.lastModified}`,
        file,
        url: URL.createObjectURL(file),
      }));
    if (normalized.length !== incoming.length) {
      addToast('File troppo grande (max 5GB)', 'error');
    }
    setSelectedFiles((prev) => {
      const existing = Array.isArray(prev) ? prev : [];
      const existingIds = new Set(existing.map((x) => x.id));
      const merged = [...existing];
      for (const item of normalized) {
        if (merged.length >= MAX_FILES) break;
        if (!existingIds.has(item.id)) {
          merged.push(item);
          existingIds.add(item.id);
        } else {
          try {
            URL.revokeObjectURL(item.url);
          } catch (_err) {
            void _err;
          }
        }
      }
      if (existing.length + normalized.length > MAX_FILES) {
        addToast(`Massimo ${MAX_FILES} file per messaggio`, 'error');
      }
      return merged;
    });
    e.target.value = '';
  };

  useEffect(() => {
    return () => {
      const current = Array.isArray(selectedFiles) ? selectedFiles : [];
      const demoUrls = Array.isArray(demoSentUrlsRef.current) ? demoSentUrlsRef.current : [];
      const allUrls = [...current.map((f) => f.url), ...demoUrls];
      for (const u of allUrls) {
        try {
          URL.revokeObjectURL(u);
        } catch (_err) {
          void _err;
        }
      }
    };
  }, [selectedFiles]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setViewer(null);
        setReceiptOpenForId(null);
        setNewChatOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (e.target && e.target.closest && e.target.closest('[data-receipt-popover]')) return;
      setReceiptOpenForId(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useEffect(() => {
    if (!newChatOpen) return;
    const id = setTimeout(() => {
      try {
        newChatInputRef.current?.focus?.();
      } catch (_err) {
        void _err;
      }
    }, 0);
    return () => clearTimeout(id);
  }, [newChatOpen]);

  useEffect(() => {
    if (!newChatOpen) return;
    const q = String(newChatQuery || '').trim();
    if (q.length < 2) {
      setNewChatResults([]);
      setNewChatLoading(false);
      return;
    }

    let cancelled = false;
    setNewChatLoading(true);
    const timer = setTimeout(async () => {
      try {
        if (import.meta.env.VITE_DEMO === '1') {
          const demoUsers = [
            { _id: 'u2', username: 'mrossi', name: 'Mario Rossi' },
            { _id: 'u3', username: 'gbi', name: 'Giulia Bianchi' },
          ];
          const lower = q.toLowerCase();
          const filtered = demoUsers.filter((u) => {
            const hay = `${u.name || ''} ${u.username || ''}`.toLowerCase();
            return hay.includes(lower);
          });
          if (!cancelled) setNewChatResults(filtered);
          return;
        }
        const res = await searchUsersApi(q);
        const users = res?.data || res?.users || res || [];
        const list = Array.isArray(users) ? users : [];
        if (!cancelled) setNewChatResults(list);
      } catch (_err) {
        if (!cancelled) setNewChatResults([]);
      } finally {
        if (!cancelled) setNewChatLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [newChatOpen, newChatQuery]);

  const formatBytes = (bytes) => {
    const b = Number(bytes || 0);
    if (!b) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const idx = Math.min(units.length - 1, Math.floor(Math.log(b) / Math.log(1024)));
    const value = b / Math.pow(1024, idx);
    return `${value.toFixed(value >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
  };

  const attachmentPreviewStyle = {
    width: 'auto',
    height: 'auto',
    maxWidth: 'min(18rem, 72vw)',
    maxHeight: '14rem',
  };

  const formatTime = (d) => formatters.date(d, { hour: '2-digit', minute: '2-digit' });

  const formatTimeLong = (d) =>
    formatters.date(d, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

  const normalizeReceiptUserId = (entry) => {
    const u = entry?.user;
    if (!u) return null;
    if (typeof u === 'string') return u;
    return u?._id || u?.id || null;
  };

  const getDeliveredAtForUser = (msg, userId) => {
    const entries = Array.isArray(msg?.deliveredTo) ? msg.deliveredTo : [];
    for (const e of entries) {
      const uid = normalizeReceiptUserId(e);
      if (uid && userId && String(uid) === String(userId)) return e?.deliveredAt || null;
    }
    return null;
  };

  const getReadAtForUser = (msg, userId) => {
    const entries = Array.isArray(msg?.readBy) ? msg.readBy : [];
    for (const e of entries) {
      if (typeof e === 'string') {
        if (userId && String(e) === String(userId)) return null;
        continue;
      }
      const uid = normalizeReceiptUserId(e);
      if (uid && userId && String(uid) === String(userId)) return e?.readAt || null;
    }
    return null;
  };

  const ReceiptIcon = ({ status }) => {
    if (status === 'sent') {
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M6.2 11.2 2.8 7.8l1-1 2.4 2.4L12.2 3.2l1 1-7 7Z" fill="currentColor" />
        </svg>
      );
    }
    return (
      <svg width="16" height="14" viewBox="0 0 18 16" fill="none" aria-hidden="true">
        <path d="M6.5 11.2 3.1 7.8l1-1 2.4 2.4L12.5 3.2l1 1-7 7Z" fill="currentColor" />
        <path d="M11 11.2 7.6 7.8l1-1 2.4 2.4L17 3.2l1 1-7 7Z" fill="currentColor" opacity="0.85" />
      </svg>
    );
  };

  ReceiptIcon.propTypes = {
    status: PropTypes.string,
  };

  const getReceiptStatus = ({ isMe, deliveredAt, readAt }) => {
    if (!isMe) return null;
    if (readAt) return 'read';
    if (deliveredAt) return 'delivered';
    return 'sent';
  };

  const buildReceiptRows = ({ sentAt, deliveredAt, readAt }) => {
    return [
      { label: 'Inviato', value: sentAt ? formatTimeLong(sentAt) : '—' },
      { label: 'Ricevuto', value: deliveredAt ? formatTimeLong(deliveredAt) : '—' },
      { label: 'Letto', value: readAt ? formatTimeLong(readAt) : '—' },
    ];
  };

  const openAttachment = (att) => {
    const url = att?.url || att?.secureUrl || '';
    if (!url) return;
    const type = att?.mimetype || att?.type || '';
    const name = att?.originalName || att?.filename || att?.name || 'file';
    setViewer({ url, type, name });
  };

  const openLocalFile = (item) => {
    if (!item?.url) return;
    const type = item?.file?.type || '';
    const name = item?.file?.name || 'file';
    setViewer({ url: item.url, type, name });
  };

  const sanitizeFilename = (name) => {
    const raw = String(name || 'file');
    return raw.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 180) || 'file';
  };

  const buildDownloadUrl = (url, filename) => {
    const u = String(url || '');
    if (!u) return '';
    if (u.includes('res.cloudinary.com') && u.includes('/upload/')) {
      const safe = sanitizeFilename(filename);
      const encoded = encodeURIComponent(safe);
      return u.replace('/upload/', `/upload/fl_attachment:${encoded}/`);
    }
    return u;
  };

  const removeSelectedFile = (id) => {
    setSelectedFiles((prev) => {
      const current = Array.isArray(prev) ? prev : [];
      const next = current.filter((x) => x.id !== id);
      const removed = current.find((x) => x.id === id);
      if (removed?.url) {
        try {
          URL.revokeObjectURL(removed.url);
        } catch (_err) {
          void _err;
        }
      }
      return next;
    });
  };

  const clearAllSelectedFiles = ({ preserveUrls } = {}) => {
    setSelectedFiles((prev) => {
      const current = Array.isArray(prev) ? prev : [];
      if (!preserveUrls) {
        for (const f of current) {
          try {
            URL.revokeObjectURL(f.url);
          } catch (_err) {
            void _err;
          }
        }
      }
      return [];
    });
  };

  const renderViewerBody = () => {
    const url = viewer?.url;
    const type = String(viewer?.type || '');
    if (!url) return null;
    if (type.startsWith('image/')) {
      return (
        <img src={url} alt={viewer?.name || ''} className="max-h-[70vh] max-w-full rounded-md" />
      );
    }
    if (type.startsWith('video/')) {
      return (
        <video controls className="max-h-[70vh] max-w-full rounded-md">
          <source src={url} type={type || undefined} />
        </video>
      );
    }
    if (type.startsWith('audio/')) {
      return (
        <audio controls className="w-full">
          <source src={url} type={type || undefined} />
        </audio>
      );
    }
    if (type === 'application/pdf' || type.startsWith('text/')) {
      return (
        <iframe
          title={viewer?.name || 'file'}
          src={url}
          className="w-full h-[70vh] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-base)]"
        />
      );
    }
    return (
      <div className="text-sm text-[var(--text-secondary)]">
        <div className="mb-3">{viewer?.name}</div>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center px-4 py-2 rounded-[var(--radius-md)] bg-[var(--accent)] text-white"
        >
          Apri
        </a>
      </div>
    );
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-1.25rem)] w-full max-w-5xl flex-col px-4 py-3 sm:px-5 sm:py-4 lg:px-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('messages.title')}</h1>
        <button
          type="button"
          onClick={() => setNewChatOpen(true)}
          className="h-10 w-10 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] flex items-center justify-center"
          aria-label="Nuova chat"
        >
          <Plus size={18} />
        </button>
      </div>

      <E2ESetupBanner />

      <div className="min-h-0 flex-1 overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)] md:grid md:grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Colonna sinistra: Lista Conversazioni */}
        <div
          className={`flex flex-col border-r border-[var(--border-subtle)] h-full min-h-0 ${activeConversationId ? 'hidden md:flex' : 'flex'}`}
        >
          {/* Search Bar Removed - handled by Header */}

          {/* Lista Utenti */}
          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {filteredConversations.length === 0 && (
              <div className="p-6 text-center text-[var(--text-muted)] text-sm">
                {filterText
                  ? t('messages.noConversationsFound')
                  : t('messages.noRecentConversations')}
              </div>
            )}
            {filteredConversations.map((conv) => (
              <div
                key={conv._id || conv.id}
                onClick={() => handleOpenConversation(conv)}
                className={`flex items-center gap-3 px-4 py-3.5 cursor-pointer transition-all duration-[var(--duration-base)] hover:bg-[var(--bg-hover)]
                  ${activeConversationId === (conv._id || conv.id) ? 'bg-[var(--accent-soft)] border-l-2 border-[var(--accent)]' : 'border-l-2 border-transparent'}
                `}
              >
                {/* Avatar */}
                <div className="relative">
                  <div
                    className={`w-10 h-10 rounded-full bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)] font-semibold text-sm border border-[var(--border-subtle)]`}
                  >
                    {initialsFromName(getOtherUser(conv)?.name || '')}
                  </div>
                  {(() => {
                    const other = getOtherUser(conv);
                    return other && onlineUsers && onlineUsers.includes(other._id || other.id);
                  })() && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-[var(--bg-surface)] rounded-full"></div>
                  )}
                </div>

                {/* Info Conversazione */}
                <div className="flex-1 min-w-0">
                  <div className="mb-0.5 flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                    <h3 className="min-w-0 flex-1 line-clamp-2 text-sm font-semibold leading-tight text-[var(--text-primary)]">
                      {getOtherUser(conv)?.name || ''}
                    </h3>
                    <span className="ml-auto shrink-0 text-xs text-[var(--text-muted)] whitespace-nowrap">
                      {conv.timestamp || ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <p
                      className={`min-w-0 flex-1 truncate pr-1 text-xs ${conv.unreadCount > 0 ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'}`}
                    >
                      {conv.isTyping
                        ? t('messages.typing')
                        : typeof conv.lastMessage === 'string'
                          ? conv.lastMessage
                          : conv.lastMessage?.text || ''}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Colonna destra: Chat Window */}
        <div
          className={`flex flex-col h-full min-h-0 bg-[var(--bg-surface)] ${!activeConversationId ? 'hidden md:flex' : 'flex'}`}
        >
          {activeConversationId ? (
            <>
              {/* Header Chat */}
              <div className="flex shrink-0 items-center gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5">
                <button
                  type="button"
                  className="md:hidden mr-1 text-[var(--text-secondary)]"
                  onClick={() => dispatch(setActiveConversationAction(null))}
                >
                  ←
                </button>
                <div className="relative">
                  <div
                    className={`w-10 h-10 rounded-full bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)] font-semibold text-sm border border-[var(--border-subtle)]`}
                  >
                    {initialsFromName(getOtherUser(activeConversation)?.name || '')}
                  </div>
                  {isOtherOnline && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-[var(--bg-surface)] rounded-full"></div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-2 text-sm font-semibold leading-tight text-[var(--text-primary)]">
                    {getOtherUser(activeConversation)?.name || ''}
                  </h3>
                  <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                    {activeConversation?.isTyping
                      ? t('messages.typing')
                      : isOtherOnline
                        ? t('common.online')
                        : t('common.offline')}
                  </p>
                </div>
              </div>

              {/* Area Messaggi */}
              <div
                ref={listRef}
                className="chat-scrollbar flex-1 min-h-0 space-y-4 overflow-y-auto px-4 py-4 pb-40 pr-2 overscroll-contain sm:px-5 md:pb-28"
              >
                {currentMessages.map((msg) => {
                  const senderId = msg.sender?._id || msg.senderId;
                  const isMe = senderId === currentUser?._id;
                  const otherId =
                    getOtherUser(activeConversation)?._id || getOtherUser(activeConversation)?.id;
                  const sentAt = msg.createdAt || null;
                  const deliveredAt = isMe
                    ? getDeliveredAtForUser(msg, otherId)
                    : getDeliveredAtForUser(msg, currentUser?._id);
                  const readAt = isMe
                    ? getReadAtForUser(msg, otherId)
                    : getReadAtForUser(msg, currentUser?._id);
                  const timeLabel = sentAt ? formatTime(sentAt) : '';
                  return (
                    <div
                      key={msg._id || msg.id}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[84%] rounded-2xl px-4 py-2.5 text-sm shadow-sm sm:max-w-[78%]
                        ${
                          isMe
                            ? 'bg-[var(--accent)] text-white rounded-tr-none'
                            : 'bg-[var(--bg-base)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-tl-none'
                        }
                      `}
                      >
                        {msg.text && <p className="break-words leading-6">{msg.text}</p>}
                        {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                          <div className="mt-2 space-y-2">
                            {msg.attachments.map((att) => {
                              const key = att._id || att.url || att.name;
                              const url = att.url || att.secureUrl || '';
                              const type = att.mimetype || att.type || '';
                              if (type.startsWith('image/')) {
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    onClick={() => openAttachment(att)}
                                    className="block max-w-full text-left"
                                    aria-label={`Apri ${att.originalName || att.filename || 'immagine'}`}
                                  >
                                    <img
                                      src={url}
                                      alt=""
                                      className="max-w-full rounded-md border border-[var(--border-subtle)]"
                                      style={attachmentPreviewStyle}
                                    />
                                  </button>
                                );
                              }
                              if (type.startsWith('video/')) {
                                return (
                                  <div key={key} className="space-y-2">
                                    <video
                                      controls
                                      className="max-w-full rounded-md border border-[var(--border-subtle)]"
                                      style={attachmentPreviewStyle}
                                    >
                                      <source src={url} type={type} />
                                    </video>
                                    <button
                                      type="button"
                                      onClick={() => openAttachment(att)}
                                      className="text-xs underline text-[var(--text-primary)]"
                                    >
                                      Apri in piattaforma
                                    </button>
                                  </div>
                                );
                              }
                              if (type.startsWith('audio/')) {
                                return (
                                  <div key={key} className="space-y-2">
                                    <audio controls className="w-full">
                                      <source src={url} type={type} />
                                    </audio>
                                    <button
                                      type="button"
                                      onClick={() => openAttachment(att)}
                                      className="text-xs underline text-[var(--text-primary)]"
                                    >
                                      Apri in piattaforma
                                    </button>
                                  </div>
                                );
                              }
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => openAttachment(att)}
                                  className="underline text-left"
                                >
                                  {att.originalName || att.filename || 'file'}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <p
                          className={`text-[10px] mt-1 text-right ${isMe ? 'text-white/70' : 'text-[var(--text-muted)]'} relative`}
                        >
                          <span className="inline-flex items-center justify-end gap-1">
                            <span>{timeLabel}</span>
                            {(() => {
                              const id = msg._id || msg.id;
                              const status = getReceiptStatus({ isMe, deliveredAt, readAt });
                              if (!status) return null;
                              const isOpen = receiptOpenForId === id;
                              const color =
                                status === 'read'
                                  ? 'text-blue-400'
                                  : isMe
                                    ? 'text-white/80'
                                    : 'text-[var(--text-muted)]';
                              return (
                                <>
                                  <button
                                    type="button"
                                    data-receipt-popover
                                    className={`inline-flex items-center ${color}`}
                                    aria-label={
                                      status === 'read'
                                        ? 'Letto'
                                        : status === 'delivered'
                                          ? 'Ricevuto'
                                          : 'Inviato'
                                    }
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setReceiptOpenForId((prev) => (prev === id ? null : id));
                                    }}
                                    onMouseEnter={() => setReceiptOpenForId(id)}
                                    onMouseLeave={() =>
                                      setReceiptOpenForId((prev) => (prev === id ? null : prev))
                                    }
                                  >
                                    <ReceiptIcon status={status === 'sent' ? 'sent' : 'double'} />
                                  </button>
                                  {isOpen && (
                                    <div
                                      data-receipt-popover
                                      className="absolute bottom-5 left-1/2 z-40 w-[min(260px,calc(100vw-3rem))] -translate-x-1/2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-primary)] shadow-[var(--shadow-dropdown)] sm:left-auto sm:right-0 sm:translate-x-0"
                                      role="tooltip"
                                    >
                                      {buildReceiptRows({ sentAt, deliveredAt, readAt }).map(
                                        (row) => (
                                          <div
                                            key={row.label}
                                            className="flex items-start justify-between gap-3"
                                          >
                                            <span className="text-[var(--text-muted)]">
                                              {row.label}
                                            </span>
                                            <span className="text-right">{row.value}</span>
                                          </div>
                                        ),
                                      )}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Input Area */}
              <div className="sticky bottom-0 z-20 mb-[var(--app-bottom-offset)] shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 shadow-[0_-6px_18px_rgba(0,0,0,0.04)] sm:px-5">
                {typeof uploadProgress === 'number' &&
                  uploadProgress >= 0 &&
                  uploadProgress < 100 && (
                    <div className="mb-3">
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-1">
                        <span>Caricamento</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--bg-base)] border border-[var(--border-subtle)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent)] transition-[width] duration-150"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                <form onSubmit={handleSendMessage} className="flex items-end gap-2">
                  <label className="w-10 h-10 flex items-center justify-center bg-[var(--bg-base)] text-[var(--text-primary)] rounded-full border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] cursor-pointer">
                    <input type="file" multiple onChange={handleFilesChange} className="hidden" />
                    <Paperclip size={18} />
                  </label>
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => handleTyping(e.target.value)}
                    placeholder={t('messages.typeMessage')}
                    className="min-w-0 flex-1 rounded-[var(--radius-full)] border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-2.5 text-sm text-[var(--text-primary)] transition-colors focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={
                      !messageInput.trim() && (!selectedFiles || selectedFiles.length === 0)
                    }
                    className="w-10 h-10 flex items-center justify-center bg-[var(--accent)] text-white rounded-full hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Send size={18} />
                  </button>
                </form>
                {Array.isArray(selectedFiles) && selectedFiles.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedFiles.map((f) => (
                      <div
                        key={f.id}
                        className="flex max-w-full items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => openLocalFile(f)}
                          className="max-w-[min(220px,42vw)] truncate text-xs text-[var(--text-primary)] hover:underline sm:max-w-[220px]"
                          aria-label={`Apri ${f.file?.name || 'file'}`}
                        >
                          {f.file?.name || 'file'}
                        </button>
                        <span className="text-[10px] text-[var(--text-muted)] whitespace-nowrap">
                          {formatBytes(f.file?.size || 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeSelectedFile(f.id)}
                          className="text-[var(--text-muted)] hover:text-[var(--error)]"
                          aria-label={`Rimuovi ${f.file?.name || 'file'}`}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-[var(--text-muted)] p-8 text-center">
              <div className="w-16 h-16 bg-[var(--bg-base)] rounded-full flex items-center justify-center mb-4 border border-[var(--border-subtle)]">
                <MessageCircle size={32} className="text-[var(--accent)] opacity-50" />
              </div>
              <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                {t('messages.noConversationSelected')}
              </h3>
              <p className="text-sm max-w-[250px]">{t('messages.newMessage')}</p>
            </div>
          )}
        </div>
      </div>
      {viewer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={viewer?.name || 'Allegato'}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setViewer(null);
          }}
        >
          <div className="w-full max-w-3xl bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-[var(--shadow-modal)] overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
              <div className="min-w-0">
                <div className="line-clamp-2 text-sm font-semibold leading-tight text-[var(--text-primary)]">
                  {viewer?.name}
                </div>
                <div className="line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                  {viewer?.type || ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={buildDownloadUrl(viewer?.url, viewer?.name)}
                  download={sanitizeFilename(viewer?.name)}
                  className="h-9 px-3 inline-flex items-center justify-center rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] text-sm"
                >
                  Salva
                </a>
                <button
                  type="button"
                  className="w-9 h-9 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
                  onClick={() => setViewer(null)}
                  aria-label="Chiudi"
                >
                  ×
                </button>
              </div>
            </div>
            <div className="p-4 flex items-center justify-center">{renderViewerBody()}</div>
          </div>
        </div>
      )}
      {newChatOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Nuova chat"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setNewChatOpen(false);
          }}
        >
          <div className="w-full max-w-lg bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-[var(--shadow-modal)] overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
              <div className="text-sm font-semibold text-[var(--text-primary)]">Nuova chat</div>
              <button
                type="button"
                className="w-9 h-9 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
                onClick={() => setNewChatOpen(false)}
                aria-label="Chiudi"
              >
                ×
              </button>
            </div>
            <div className="p-4">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--text-muted)]">
                  <Search size={16} />
                </div>
                <input
                  ref={newChatInputRef}
                  type="search"
                  value={newChatQuery}
                  onChange={(e) => setNewChatQuery(e.target.value)}
                  placeholder="Cerca persone…"
                  className="w-full pl-10 pr-3 py-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-[var(--radius-full)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                />
              </div>

              <div className="mt-4">
                {newChatLoading && <div className="text-sm text-[var(--text-muted)]">Ricerca…</div>}
                {!newChatLoading &&
                  newChatQuery.trim().length >= 2 &&
                  newChatResults.length === 0 && (
                    <div className="text-sm text-[var(--text-muted)]">Nessun risultato.</div>
                  )}
                <div className="mt-2 divide-y divide-[var(--border-subtle)]">
                  {newChatResults
                    .filter((u) => String(u?._id || u?.id || '') !== String(currentUser?._id || ''))
                    .slice(0, 10)
                    .map((u) => {
                      const id = u?._id || u?.id;
                      const username = u?.username || '';
                      const name = u?.name || u?.fullName || username || 'Utente';
                      const initials = initialsFromName(name);
                      return (
                        <button
                          key={id || username}
                          type="button"
                          onClick={() => startNewChatWithUser(u)}
                          className="w-full py-3 flex items-center gap-3 text-left hover:bg-[var(--bg-hover)] px-2 rounded-[var(--radius-md)]"
                        >
                          <div className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center font-semibold text-sm border border-[var(--border-subtle)]">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="line-clamp-2 text-sm font-semibold leading-tight text-[var(--text-primary)]">
                              {name}
                            </div>
                            <div className="break-all text-xs leading-relaxed text-[var(--text-muted)]">
                              {username ? `@${username}` : ''}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Messages;
