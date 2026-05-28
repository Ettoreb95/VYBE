import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation } from 'react-router-dom';
import { setNotificationCount } from '../redux/userSlice';
import { useLanguage } from '../contexts/LanguageContext';
import { useSocket } from '../hooks/useSocket';
import { useFormatters } from '../hooks/useFormatters';
import { deleteNotification as deleteNotificationApi } from '../api/notificationsApi';
import {
  fetchNotifications,
  markAsRead,
  markAllRead,
  addNotification,
  selectNotifications,
  selectUnreadCount,
} from '../redux/notificationsSlice';

const Notifications = () => {
  const { t } = useLanguage();
  const formatters = useFormatters();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { socket } = useSocket() || {};
  const storeNotifications = useSelector(selectNotifications);
  const storeUnreadCount = useSelector(selectUnreadCount);
  const [localNotifications, setLocalNotifications] = useState([]);
  const [isDeleting, setIsDeleting] = useState(null);
  const searchParams = new URLSearchParams(location.search);
  const isDemoNotifications =
    import.meta.env.VITE_DEMO === '1' ||
    (import.meta.env.DEV &&
      import.meta.env.MODE !== 'test' &&
      searchParams.get('demoNotifications') === '1');

  const notifications = isDemoNotifications ? localNotifications : storeNotifications;
  const unreadCount = isDemoNotifications
    ? localNotifications.filter((n) => !n.read).length
    : storeUnreadCount;

  // Fetch notifications and reset badge on mount
  React.useEffect(() => {
    let mounted = true;
    if (isDemoNotifications) {
      const now = Date.now();
      const list = [
        {
          _id: 'demo-notif-1',
          typeKey: 'mention',
          read: false,
          user: 'Mario Rossi',
          createdAt: new Date(now - 1000 * 60 * 3).toISOString(),
          targetType: 'post',
          targetId: 'demo-thread-1',
        },
        {
          _id: 'demo-notif-2',
          typeKey: 'like',
          read: true,
          user: 'Giulia Bianchi',
          createdAt: new Date(now - 1000 * 60 * 42).toISOString(),
          targetType: 'post',
          targetId: 'demo-thread-2',
        },
      ];
      if (mounted) setLocalNotifications(list);
    } else {
      dispatch(fetchNotifications());
      dispatch(setNotificationCount(0));
      if (socket) {
        socket.emit('notificationRead', { all: true });
      }
    }
    return () => {
      mounted = false;
    };
  }, [dispatch, socket, isDemoNotifications]);

  React.useEffect(() => {
    if (isDemoNotifications) return;
    setLocalNotifications(storeNotifications);
  }, [storeNotifications, isDemoNotifications]);

  // Live updates via Socket.IO
  React.useEffect(() => {
    if (!socket) return;
    const handler = (notif) => {
      if (isDemoNotifications) return;
      dispatch(addNotification(notif));
    };
    socket.on('newNotification', handler);
    return () => {
      socket.off('newNotification', handler);
    };
  }, [socket, dispatch, isDemoNotifications]);

  const deleteNotification = async (e, id) => {
    e.stopPropagation();
    try {
      setIsDeleting(id);
      if (!isDemoNotifications) {
        await deleteNotificationApi(id);
      }
      setTimeout(() => {
        setLocalNotifications((prev) => prev.filter((n) => (n._id || n.id) !== id));
        setIsDeleting(null);
      }, 300);
      if (!isDemoNotifications) {
        dispatch(fetchNotifications());
      }
    } catch (error) {
      console.error('Failed to delete notification:', error);
      setIsDeleting(null);
    }
  };

  const handleNavigate = async (notification) => {
    if (isDemoNotifications) {
      setLocalNotifications((prev) =>
        prev.map((n) =>
          (n._id || n.id) === (notification._id || notification.id) ? { ...n, read: true } : n,
        ),
      );
      return;
    }
    // Mark as read if unread
    try {
      if (notification && !notification.read && (notification._id || notification.id)) {
        dispatch(markAsRead(notification._id || notification.id));
      }
    } catch (_err) {
      void _err;
    }

    const targetType = notification?.target?.type || notification?.targetType;
    const targetId = notification?.target?.id || notification?.targetId;
    if (targetType === 'post' && targetId) {
      if (location.pathname.startsWith('/preview-')) {
        navigate(`/preview-thread/${targetId}`);
      } else {
        navigate(`/thread/${targetId}`);
      }
    } else if (targetType === 'user' && (notification.user || targetId)) {
      navigate(`/profile/${notification.user || targetId}`);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-6 px-4 md:px-0">
        {t('notifications.title')}
      </h1>
      {unreadCount > 0 && (
        <button
          onClick={() => dispatch(markAllRead())}
          className="text-sm text-[var(--accent-primary)] hover:underline mt-1 px-4 md:px-0"
        >
          {t('notifications.markAllRead', 'Segna tutto come letto')}
        </button>
      )}

      <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] overflow-hidden border border-[var(--border-subtle)] mx-4 md:mx-0">
        {notifications.length === 0 ? (
          <div className="p-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--bg-base)] mb-4">
              <svg
                className="w-8 h-8 text-[var(--text-muted)]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
            </div>
            <p className="text-[var(--text-secondary)]">{t('notifications.empty')}</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {notifications.map((notification) => {
              const id = notification._id || notification.id;
              const typeKey = notification.typeKey || notification.type || 'info';
              const isInfo =
                notification.type === 'info' ||
                ['comment', 'mention', 'like', 'info'].includes(typeKey);
              const time =
                notification.time || formatters.relative(notification.createdAt || Date.now());
              const userLabel =
                notification.user || notification.sender?.username || t('common.user');
              return (
                <div
                  key={id}
                  onClick={() => handleNavigate(notification)}
                  className={`relative flex gap-4 p-4 hover:bg-[var(--bg-hover)] transition-all duration-300 cursor-pointer ${!notification.read ? 'bg-[var(--bg-base)]' : ''} ${isDeleting === id ? 'opacity-0 -translate-x-full' : 'opacity-100 translate-x-0'}`}
                >
                  <div
                    className={`h-10 w-10 rounded-full ${isInfo ? 'bg-[var(--info-soft)] text-[var(--info)]' : 'bg-[var(--success-soft)] text-[var(--success)]'} flex items-center justify-center flex-shrink-0 border border-[var(--border-subtle)]`}
                  >
                    {isInfo ? (
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                        />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 pr-8">
                    <p className="text-sm text-[var(--text-primary)]">
                      <span className="font-semibold hover:underline cursor-pointer">
                        {userLabel}
                      </span>{' '}
                      {t(`notifications.types.${typeKey}`)}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">{time}</p>
                  </div>
                  {!notification.read && (
                    <span className="absolute top-6 right-10 w-2 h-2 rounded-full bg-[var(--accent)]" />
                  )}

                  <button
                    onClick={(e) => deleteNotification(e, id)}
                    className="absolute top-4 right-4 p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--error)] hover:bg-[var(--bg-base)] transition-colors"
                    title={t('common.delete')}
                  >
                    <X size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Notifications;
