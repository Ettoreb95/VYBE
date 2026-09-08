import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Compass, MessageCircle, Bookmark, Hash, User, Menu } from 'lucide-react';
import { useSelector } from 'react-redux';
import useCurrentUser from '../../hooks/useCurrentUser';
import { useLanguage } from '../../contexts/LanguageContext';

const LeftSidebar = () => {
  const { currentUser } = useCurrentUser();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const unreadTotalFromStore = useSelector((s) => s.messages?.unreadTotal || 0);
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
  const demoSidebarConversation =
    isDemoMode ||
    (import.meta.env.DEV && new URLSearchParams(location.search).get('demoSidebarConv') === '1');
  const demoSidebarConversationPreview = demoSidebarConversation
    ? 'Mario Rossi: Questo è un messaggio di anteprima per vedere come appare una conversazione dentro al link.'
    : '';
  const [favoritesCount, setFavoritesCount] = useState(0);
  const hasFavorites = favoritesCount > 0;
  const hasUnreadMessages = unreadTotal > 0;

  const isActive = (matcher) => matcher(location.pathname);

  const handleNavigation = (e, path) => {
    if (path === '/notifications' && location.pathname === '/notifications') {
      e.preventDefault();
      navigate('/');
    }
  };

  const recomputeFavoritesCount = useCallback(() => {
    if (!currentUser?._id) {
      setFavoritesCount(0);
      return;
    }
    let count = 0;
    try {
      const raw = localStorage.getItem(`vybe_topic_favs:${currentUser._id}`);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) count += parsed.length;
    } catch (_err) {
      void _err;
    }
    try {
      const raw = localStorage.getItem(`vybe_post_favs:${currentUser._id}`);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) count += parsed.length;
    } catch (_err) {
      void _err;
    }
    try {
      const raw = localStorage.getItem(`vybe_post_favs_preview:${currentUser._id}`);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) count += parsed.length;
    } catch (_err) {
      void _err;
    }
    setFavoritesCount(count);
  }, [currentUser?._id]);

  useEffect(() => {
    recomputeFavoritesCount();
  }, [recomputeFavoritesCount]);

  useEffect(() => {
    const onStorage = () => recomputeFavoritesCount();
    const onCustom = () => recomputeFavoritesCount();
    window.addEventListener('storage', onStorage);
    window.addEventListener('vybe:favoritesChanged', onCustom);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('vybe:favoritesChanged', onCustom);
    };
  }, [recomputeFavoritesCount]);

  const navItems = currentUser
    ? [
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
          icon: Menu,
          match: (path) => path.startsWith('/settings'),
        },
      ]
    : [];

  const wrapperClass =
    'glass-shell flex flex-col gap-1.5 rounded-[var(--panel-radius)] border border-[var(--glass-border)] p-2.5 shadow-[var(--shadow-card)]';
  const itemClass = (active) =>
    `group flex gap-3 rounded-[calc(var(--card-radius)-6px)] border px-3 py-3 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-soft)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] ${
      active
        ? 'border-[var(--glass-border)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
        : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)]/75 hover:text-[var(--text-primary)]'
    }`;
  const iconWrapClass = (active) =>
    `relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${
      active
        ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]'
        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-current group-hover:border-[var(--glass-border)]'
    }`;

  if (!currentUser) {
    return (
      <nav className={wrapperClass}>
        <div className="px-2 pb-1 text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--text-muted)]">
          Navigazione
        </div>
        <Link
          to="/"
          className={itemClass(isActive((path) => path === '/' || path.startsWith('/feed')))}
        >
          <span
            className={iconWrapClass(isActive((path) => path === '/' || path.startsWith('/feed')))}
          >
            <Home size={18} strokeWidth={2.2} />
          </span>
          <span className="hidden min-w-0 flex-1 md:flex md:flex-col">
            <span className="font-medium leading-tight text-[var(--text-primary)]">
              {t('navbar.home')}
            </span>
            <span className="text-xs text-[var(--text-muted)]">Inizia da qui</span>
          </span>
        </Link>
      </nav>
    );
  }

  return (
    <nav className={wrapperClass}>
      <div className="px-2 pb-1 text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--text-muted)]">
        Navigazione
      </div>
      {navItems.map((item) => (
        <Link
          key={item.path}
          to={item.path}
          onClick={(e) => handleNavigation(e, item.path)}
          aria-label={
            item.path === '/messages' && hasUnreadMessages
              ? `${item.label} (${unreadTotal})`
              : item.label
          }
          className={itemClass(isActive(item.match))}
        >
          {(() => {
            const Icon = item.icon;
            const active = isActive(item.match);
            const isMessages = item.path === '/messages';
            const isFavorites = item.path === '/favorites';

            return (
              <span className={iconWrapClass(active)}>
                <Icon
                  size={18}
                  strokeWidth={active ? 2.35 : 2.1}
                  fill={
                    isMessages && hasUnreadMessages
                      ? 'currentColor'
                      : isFavorites && hasFavorites
                        ? 'currentColor'
                        : 'none'
                  }
                />
                {isMessages && (
                  <span
                    aria-hidden={!hasUnreadMessages}
                    className={`absolute -right-1 -top-1 min-w-5 h-5 px-1 rounded-full text-[10px] font-bold flex items-center justify-center bg-[var(--accent)] text-[var(--text-on-accent)] transition-transform transition-opacity duration-200 ease-out origin-center pointer-events-none ${
                      hasUnreadMessages ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                    }`}
                  >
                    {unreadTotal > 99 ? '99+' : unreadTotal}
                  </span>
                )}
              </span>
            );
          })()}
          {item.path === '/messages' ? (
            <span className="hidden min-w-0 flex-1 md:flex md:flex-col">
              <span className="font-medium leading-tight text-[var(--text-primary)]">
                {item.label}
              </span>
              <span className="line-clamp-2 max-w-[220px] text-xs leading-tight text-[var(--text-muted)]">
                {demoSidebarConversation ? demoSidebarConversationPreview : 'Resta sincronizzato'}
              </span>
            </span>
          ) : (
            <span className="hidden min-w-0 flex-1 md:flex md:flex-col">
              <span className="font-medium leading-tight text-[var(--text-primary)]">
                {item.label}
              </span>
              <span className="line-clamp-2 max-w-[220px] text-xs leading-tight text-[var(--text-muted)]">
                {item.path === '/favorites'
                  ? 'Salvati e curati'
                  : item.path === '/topics'
                    ? 'Esplora conversazioni'
                    : item.path.startsWith('/profile')
                      ? 'La tua presenza pubblica'
                      : item.path === '/settings'
                        ? 'Preferenze e strumenti'
                        : item.path === '/explore'
                          ? 'Scopri cosa conta'
                          : 'La tua timeline live'}
              </span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
};

export default LeftSidebar;
