import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Compass,
  MessageCircle,
  User,
  Settings,
  Bookmark,
  Hash,
  Bell,
  LogOut,
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import useCurrentUser from '../../hooks/useCurrentUser';
import { useLanguage } from '../../contexts/LanguageContext';
import { fetchUnreadCount, selectUnreadCount } from '../../redux/notificationsSlice';
import { logoutUser, setCurrentUser } from '../../redux/userSlice';

const BottomNav = () => {
  const { currentUser } = useCurrentUser();
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const unreadTotalFromStore = useSelector((s) => s.messages?.unreadTotal || 0);
  const unreadNotifications = useSelector(selectUnreadCount);
  const isDemoMode = import.meta.env.VITE_DEMO === '1';
  const demoUnreadRaw =
    import.meta.env.DEV || isDemoMode
      ? new URLSearchParams(location.search).get('demoUnread')
      : null;
  const demoUnread = demoUnreadRaw != null ? Number(demoUnreadRaw) : null;
  const unreadTotal = Number.isFinite(demoUnread)
    ? Math.max(0, Math.min(999, Math.trunc(demoUnread)))
    : isDemoMode
      ? 7
      : unreadTotalFromStore;
  const favoritesTotalFromStore = useSelector((s) => {
    const topicCount = Array.isArray(s.favorites?.topics) ? s.favorites.topics.length : 0;
    const bookmarkCount = Array.isArray(s.bookmarks?.items) ? s.bookmarks.items.length : 0;
    return topicCount + bookmarkCount;
  });

  // Conta anche i thread salvati in localStorage (demo / offline)
  const [localFavoritesCount, setLocalFavoritesCount] = useState(0);
  useEffect(() => {
    const updateLocalCount = () => {
      if (!currentUser?._id) {
        setLocalFavoritesCount(0);
        return;
      }
      try {
        const postFavsRaw = localStorage.getItem(`vybe_post_favs:${currentUser._id}`);
        const previewFavsRaw = localStorage.getItem(`vybe_post_favs_preview:${currentUser._id}`);
        const postFavs = postFavsRaw ? JSON.parse(postFavsRaw) : [];
        const previewFavs = previewFavsRaw ? JSON.parse(previewFavsRaw) : [];
        const merged = new Set([
          ...(Array.isArray(postFavs) ? postFavs : []),
          ...(Array.isArray(previewFavs) ? previewFavs : []),
        ]);
        setLocalFavoritesCount(merged.size);
      } catch (_err) {
        void _err;
        setLocalFavoritesCount(0);
      }
    };
    updateLocalCount();
    window.addEventListener('vybe:favoritesChanged', updateLocalCount);
    window.addEventListener('storage', updateLocalCount);
    return () => {
      window.removeEventListener('vybe:favoritesChanged', updateLocalCount);
      window.removeEventListener('storage', updateLocalCount);
    };
  }, [currentUser?._id]);

  // Allinea il badge notifiche al conteggio reale lato server (unica fonte di verità).
  useEffect(() => {
    if (!currentUser?._id || isDemoMode) return;
    dispatch(fetchUnreadCount());
  }, [currentUser?._id, isDemoMode, dispatch]);

  const hasUnreadMessages = unreadTotal > 0;
  const hasUnreadNotifications = unreadNotifications > 0;
  const hasFavorites = favoritesTotalFromStore > 0 || localFavoritesCount > 0;

  const isActive = (matcher) => matcher(location.pathname);

  const handleLogout = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      await dispatch(logoutUser()).unwrap();
    } catch (_err) {
      void _err;
    } finally {
      dispatch(setCurrentUser(null));
      navigate('/login', { replace: true });
    }
  };

  if (!currentUser) return null;

  const navItems = [
    {
      label: t('navbar.home'),
      path: '/',
      icon: Home,
      match: (path) => path === '/' || path.startsWith('/feed'),
    },
    {
      label: t('navbar.explore'),
      path: '/explore',
      icon: Compass,
      match: (path) => path.startsWith('/explore'),
    },
    {
      label: t('navbar.notifications'),
      path: '/notifications',
      icon: Bell,
      match: (path) => path.startsWith('/notifications'),
    },
    {
      label: t('navbar.messages'),
      path: '/messages',
      icon: MessageCircle,
      match: (path) => path.startsWith('/messages'),
    },
    {
      label: t('navbar.favorites'),
      path: '/favorites',
      icon: Bookmark,
      match: (path) => path.startsWith('/favorites'),
    },
    {
      label: t('navbar.topics'),
      path: '/topics',
      icon: Hash,
      match: (path) => path.startsWith('/topics'),
    },
    {
      label: t('navbar.profile'),
      path: `/profile/${currentUser.username}`,
      icon: User,
      match: (path) => path.startsWith('/profile'),
    },
    {
      label: t('navbar.menu'),
      path: '/settings',
      icon: Settings,
      match: (path) => path.startsWith('/settings'),
    },
  ];

  return (
    <nav
      className="fixed left-1/2 z-40 w-[calc(100%-1rem)] max-w-[760px] -translate-x-1/2 sm:w-[calc(100%-1.5rem)]"
      style={{
        bottom: 'max(0.25rem, env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="glass-shell pb-safe px-2.5 py-2">
        <ul className="mx-auto flex w-full items-stretch justify-between gap-1 max-[430px]:gap-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.match);
            const isMessages = item.path === '/messages';
            const isNotifications = item.path === '/notifications';
            const isBookmark = item.path === '/favorites';
            const isProfile = item.path.startsWith('/profile/');
            // Icona piena quando c'è attività da leggere (messaggi/notifiche) o preferiti salvati.
            const highlight = isMessages
              ? hasUnreadMessages
              : isNotifications
                ? hasUnreadNotifications
                : isBookmark && hasFavorites;
            const badgeCount = isMessages ? unreadTotal : isNotifications ? unreadNotifications : 0;
            return (
              <li key={item.label} className="relative flex min-w-0 flex-1">
                <Link
                  to={item.path}
                  className={`group flex min-h-[92px] w-full min-w-0 flex-col items-center justify-center gap-3 rounded-[calc(var(--card-radius)-6px)] border px-2 py-4 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-soft)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] ${
                    active
                      ? 'border-[var(--glass-border)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)]/75 hover:text-[var(--text-primary)]'
                  }`}
                  aria-label={badgeCount > 0 ? `${item.label} (${badgeCount})` : item.label}
                >
                  <span
                    className={`relative flex h-12 w-12 items-center justify-center rounded-full border transition-all duration-200 max-[430px]:h-10 max-[430px]:w-10 ${
                      active
                        ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] group-hover:border-[var(--glass-border)]'
                    }`}
                  >
                    <Icon
                      size={20}
                      strokeWidth={active ? 2.35 : 2.1}
                      fill={highlight ? 'var(--accent)' : 'none'}
                      color={highlight ? 'var(--accent)' : undefined}
                      className={`transition-transform duration-200 ${active ? 'scale-105' : ''}`}
                    />
                    {badgeCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-bold text-[var(--text-on-accent)] transition-transform transition-opacity duration-200 ease-out origin-center pointer-events-none scale-100 opacity-100">
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
                  </span>
                  <span className="max-w-full truncate px-1 text-[11px] font-medium leading-tight tracking-tight max-[430px]:hidden">
                    {item.label}
                  </span>
                </Link>
                {isProfile && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label={t('navbar.logout')}
                    title={t('navbar.logout')}
                    data-testid="bottom-nav-logout"
                    className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-[var(--shadow-sm)] transition-colors duration-200 hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-soft)] max-[430px]:h-6 max-[430px]:w-6"
                  >
                    <LogOut size={14} strokeWidth={2.2} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
};

export default BottomNav;
