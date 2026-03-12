import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { Paperclip, Send, MessageCircle } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useSocket } from '../hooks/useSocket';
import { useFormatters } from '../hooks/useFormatters';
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
  const dispatch = useDispatch();
  const { currentUser } = useSelector((state) => state.user);
  const { conversations, activeConversationId, messagesById } = useSelector(
    (state) => state.messages,
  );
  const location = useLocation();
  const [messageInput, setMessageInput] = useState('');
  const [files, setFiles] = useState([]);
  const { socket, onlineUsers } = useSocket() || {};
  const listRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // Get search query from URL
  const searchParams = new URLSearchParams(location.search);
  const searchQuery = searchParams.get('q') || '';
  const [filterText, setFilterText] = useState(searchQuery);

  // Sync URL -> State
  useEffect(() => {
    setFilterText(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    dispatch(fetchConversations());
  }, [dispatch]);

  const activeConversation = useMemo(() => {
    return conversations.find((c) => (c._id || c.id) === activeConversationId) || null;
  }, [conversations, activeConversationId]);

  const activeBucket = activeConversationId ? messagesById[activeConversationId] : null;
  const currentMessages = useMemo(() => activeBucket?.items || [], [activeBucket]);
  const currentPage = activeBucket?.page || 1;
  const hasMore = activeBucket?.hasMore ?? true;
  const isLoadingMore = activeBucket?.loading || false;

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
    const last = conv.lastMessage || '';
    if (!filterText) return true;
    const lowerFilter = filterText.toLowerCase();
    return name.toLowerCase().includes(lowerFilter) || last.toLowerCase().includes(lowerFilter);
  });

  const handleOpenConversation = (conv) => {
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
    if (!messageInput.trim() && (!files || files.length === 0)) return;
    if (!activeConversationId) return;
    dispatch(sendMessageThunk({ conversationId: activeConversationId, text: messageInput, files }))
      .unwrap()
      .then(({ message }) => {
        if (socket && otherUser) {
          socket.emit('sendMessage', {
            conversationId: activeConversationId,
            to: otherUser._id || otherUser.id,
            messageId: message?._id || message?.id,
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        setMessageInput('');
        setFiles([]);
        if (e.target && e.target.reset) e.target.reset();
      });
  };

  const handleTyping = (value) => {
    setMessageInput(value);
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
  }, [socket, dispatch, activeConversationId]);

  useEffect(() => {
    if (!listRef.current || !activeConversationId || !hasMore || isLoadingMore) return;
    const el = listRef.current;
    const onScroll = () => {
      if (el.scrollTop <= 0) {
        const prevHeight = el.scrollHeight;
        dispatch(
          fetchOlderMessages({ conversationId: activeConversationId, page: currentPage + 1 }),
        ).then(() => {
          const newHeight = el.scrollHeight;
          el.scrollTop = newHeight - prevHeight;
        });
      }
    };
    el.addEventListener('scroll', onScroll);
    return () => el.removeEventListener('scroll', onScroll);
  }, [dispatch, activeConversationId, currentPage, hasMore, isLoadingMore]);

  useEffect(() => {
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
  }, [activeConversationId, socket, otherUser, currentMessages, dispatch]);

  const initialsFromName = (name = '') => {
    const parts = name.trim().split(' ').filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-100px)] md:h-[calc(100vh-120px)]">
      <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-6 px-4 md:px-0">
        {t('messages.title')}
      </h1>

      <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] overflow-hidden border border-[var(--border-subtle)] mx-4 md:mx-0 h-[calc(100%-80px)] md:grid md:grid-cols-[300px_1fr]">
        {/* Colonna sinistra: Lista Conversazioni */}
        <div
          className={`flex flex-col border-r border-[var(--border-subtle)] h-full ${activeConversationId ? 'hidden md:flex' : 'flex'}`}
        >
          {/* Search Bar Removed - handled by Header */}

          {/* Lista Utenti */}
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {filteredConversations.length === 0 && (
              <div className="p-4 text-center text-[var(--text-muted)] text-sm">
                {filterText
                  ? t('messages.noConversationsFound')
                  : t('messages.noRecentConversations')}
              </div>
            )}
            {filteredConversations.map((conv) => (
              <div
                key={conv._id || conv.id}
                onClick={() => handleOpenConversation(conv)}
                className={`p-4 cursor-pointer hover:bg-[var(--bg-hover)] transition-all duration-[var(--duration-base)] flex items-center gap-3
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
                  <div className="flex justify-between items-baseline mb-0.5">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {getOtherUser(conv)?.name || ''}
                    </h3>
                    <span className="text-xs text-[var(--text-muted)] ml-2 whitespace-nowrap">
                      {conv.timestamp || ''}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <p
                      className={`text-xs truncate pr-2 ${conv.unreadCount > 0 ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'}`}
                    >
                      {conv.isTyping ? t('messages.typing') : conv.lastMessage || ''}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-[var(--accent)] text-white text-[10px] font-bold rounded-full">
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
          className={`flex flex-col h-full bg-[var(--bg-surface)] ${!activeConversationId ? 'hidden md:flex' : 'flex'}`}
        >
          {activeConversationId ? (
            <>
              {/* Header Chat */}
              <div className="p-4 border-b border-[var(--border-subtle)] flex items-center gap-3 shrink-0">
                <button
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
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {getOtherUser(activeConversation)?.name || ''}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {activeConversation?.isTyping
                      ? t('messages.typing')
                      : isOtherOnline
                        ? t('common.online')
                        : t('common.offline')}
                  </p>
                </div>
              </div>

              {/* Area Messaggi */}
              <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-4">
                {currentMessages.map((msg) => {
                  const senderId = msg.sender?._id || msg.senderId;
                  const isMe = senderId === currentUser?._id;
                  const readBy = msg.readBy || [];
                  const otherId =
                    getOtherUser(activeConversation)?._id || getOtherUser(activeConversation)?.id;
                  const isRead = isMe && otherId ? readBy.includes(otherId) : false;
                  const timestamp = msg.createdAt
                    ? formatters.relative(msg.createdAt)
                    : msg.timestamp || '';
                  return (
                    <div
                      key={msg._id || msg.id}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm shadow-sm
                        ${
                          isMe
                            ? 'bg-[var(--accent)] text-white rounded-tr-none'
                            : 'bg-[var(--bg-base)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-tl-none'
                        }
                      `}
                      >
                        {msg.text && <p>{msg.text}</p>}
                        {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                          <div className="mt-2 space-y-2">
                            {msg.attachments.map((att) => {
                              const key = att._id || att.url || att.name;
                              const url = att.url || att.secureUrl || '';
                              const type = att.mimetype || att.type || '';
                              if (type.startsWith('image/')) {
                                return (
                                  <img
                                    key={key}
                                    src={url}
                                    alt=""
                                    className="max-w-full rounded-md border border-[var(--border-subtle)]"
                                  />
                                );
                              }
                              if (type.startsWith('video/')) {
                                return (
                                  <video
                                    key={key}
                                    controls
                                    className="max-w-full rounded-md border border-[var(--border-subtle)]"
                                  >
                                    <source src={url} type={type} />
                                  </video>
                                );
                              }
                              return (
                                <a
                                  key={key}
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline"
                                >
                                  {att.originalName || att.filename || 'file'}
                                </a>
                              );
                            })}
                          </div>
                        )}
                        <p
                          className={`text-[10px] mt-1 text-right ${isMe ? 'text-white/70' : 'text-[var(--text-muted)]'}`}
                        >
                          {timestamp} {isRead ? '✓✓' : ''}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Input Area */}
              <div className="p-4 border-t border-[var(--border-subtle)] shrink-0 bg-[var(--bg-surface)]">
                <form onSubmit={handleSendMessage} className="flex gap-2 items-center">
                  <label className="w-10 h-10 flex items-center justify-center bg-[var(--bg-base)] text-[var(--text-primary)] rounded-full border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] cursor-pointer">
                    <input
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      onChange={(e) => setFiles(Array.from(e.target.files))}
                      className="hidden"
                    />
                    <Paperclip size={18} />
                  </label>
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => handleTyping(e.target.value)}
                    placeholder={t('messages.typeMessage')}
                    className="flex-1 px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-[var(--radius-full)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={!messageInput.trim() && (!files || files.length === 0)}
                    className="w-10 h-10 flex items-center justify-center bg-[var(--accent)] text-white rounded-full hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Send size={18} />
                  </button>
                </form>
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
    </div>
  );
};

export default Messages;
