import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { config } from '../services';
import { logoutUser } from '../redux/userSlice';
import { useToast } from '../components/ToastProvider';
import { incrementNotificationCount, setNotificationCount } from '../redux/userSlice';
import { fetchConversations, receiveSocketMessage, clearMessages } from '../redux/messagesSlice';
import PropTypes from 'prop-types';
import { useCrypto } from './useCrypto';
import { usePushNotifications } from './usePushNotifications';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const dispatch = useDispatch();
  const { currentUser } = useSelector((state) => state.user);
  const { addToast } = useToast();
  const cryptoApi = useCrypto();
  const { showNotificationIfBackground } = usePushNotifications();
  const [onlineUsers, setOnlineUsers] = useState([]);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!currentUser) {
      dispatch(clearMessages());
      return;
    }
    if (import.meta.env.VITE_DEMO === '1') {
      return;
    }
    dispatch(fetchConversations());
  }, [currentUser, dispatch]);

  useEffect(() => {
    const isDev = import.meta.env.DEV;
    const isDemoMode = import.meta.env.VITE_DEMO === '1';

    // Skip socket connection on preview routes
    if (window.location.pathname.startsWith('/preview-')) return;

    if (isDemoMode) {
      setOnlineUsers(['mock-user-2', 'mock-user-3', 'mock-user-4']);
      return;
    }

    // Handle Demo User - Mock Socket Behavior
    const isDemoUser =
      localStorage.getItem('isDemo') ||
      currentUser?._id === 'mock-user-id' ||
      currentUser?._id === 'mock-user-1';
    if (isDemoUser) {
      if (isDev) {
        console.log('Demo User detected: skipping socket connection and using mock data');
      }
      setOnlineUsers(['mock-user-2', 'mock-user-3', 'mock-user-4']); // Mock online users IDs
      return;
    }

    if (!currentUser) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setOnlineUsers([]);
      }
      return;
    }

    if (socketRef.current) return;

    let cancelled = false;
    const connect = async () => {
      try {
        const mod = await import('socket.io-client');
        if (cancelled) return;

        const socketUrl = config.serverUrl.replace(/\/api(\/v\d+)?$/, '');
        const socket = mod.io(socketUrl, {
          withCredentials: true,
          reconnectionAttempts: 5,
          autoConnect: true,
        });

        socketRef.current = socket;

        socket.on('connect', () => {
          if (isDev) {
            console.log('Socket connected:', socket.id);
          }
        });

        socket.on('getOnlineUsers', (users) => {
          setOnlineUsers(users);
        });

        socket.on('newNotification', (notification) => {
          addToast(notification.message || 'Nuova notifica', 'info');
          dispatch(incrementNotificationCount());
          showNotificationIfBackground({
            title: 'VYBE',
            body: notification.message || 'Nuova notifica',
            icon: '/pwa-192x192.png',
            url: '/notifications',
          });
        });

        socket.on('message', (payload) => {
          if (!payload?.conversationId || !payload?.message) return;
          const run = async () => {
            let msg = payload.message;
            if (msg?.e2e?.ciphertext && msg?.e2e?.nonce && cryptoApi?.isReady) {
              try {
                const ck = await cryptoApi.getConversationKey(payload.conversationId);
                const pt = await cryptoApi.decryptMessage(msg.e2e, ck);
                msg = { ...msg, text: pt || '[Messaggio non decifrabile]' };
              } catch {
                msg = { ...msg, text: '[Messaggio non decifrabile]' };
              }
            } else if (msg?.e2e?.ciphertext && msg?.e2e?.nonce) {
              msg = { ...msg, text: '[Messaggio non decifrabile]' };
            }
            dispatch(
              receiveSocketMessage({
                conversationId: payload.conversationId,
                message: msg,
              }),
            );
          };
          run();
        });

        socket.on('sendMessage', (payload) => {
          if (!payload?.conversationId || !payload?.message) return;
          const run = async () => {
            let msg = payload.message;
            if (msg?.e2e?.ciphertext && msg?.e2e?.nonce && cryptoApi?.isReady) {
              try {
                const ck = await cryptoApi.getConversationKey(payload.conversationId);
                const pt = await cryptoApi.decryptMessage(msg.e2e, ck);
                msg = { ...msg, text: pt || '[Messaggio non decifrabile]' };
              } catch {
                msg = { ...msg, text: '[Messaggio non decifrabile]' };
              }
            } else if (msg?.e2e?.ciphertext && msg?.e2e?.nonce) {
              msg = { ...msg, text: '[Messaggio non decifrabile]' };
            }
            dispatch(
              receiveSocketMessage({
                conversationId: payload.conversationId,
                message: msg,
              }),
            );
            showNotificationIfBackground({
              title: 'Nuovo messaggio',
              body: msg?.text || 'Hai ricevuto un nuovo messaggio',
              icon: '/pwa-192x192.png',
              url: '/messages',
            });
          };
          run();
        });

        socket.on('notificationRead', (payload) => {
          if (typeof payload?.count === 'number') {
            dispatch(setNotificationCount(payload.count));
          } else {
            dispatch(setNotificationCount(0));
          }
        });

        socket.on('connect_error', (err) => {
          if (isDev) {
            console.error('Socket connection error:', err);
          }
          if (
            err.message &&
            (err.message.includes('Authentication error') || err.message.includes('Token missing'))
          ) {
            if (isDev) {
              console.warn('Socket authentication failed. Logging out...');
            }
            dispatch(logoutUser());
          }
        });

        socket.on('disconnect', () => {
          if (isDev) {
            console.log('Socket disconnected');
          }
        });
      } catch (_err) {
        void _err;
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [currentUser, dispatch, addToast, cryptoApi, showNotificationIfBackground]);

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, onlineUsers }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  return useContext(SocketContext);
};

export default useSocket;

SocketProvider.propTypes = {
  children: PropTypes.node,
};
