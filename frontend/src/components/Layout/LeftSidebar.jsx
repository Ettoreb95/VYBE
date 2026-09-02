import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MessageCircle, Bookmark, Hash } from 'lucide-react';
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

  const isActive = (path) => location.pathname === path;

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

  const navItems = [
    {
      label: t('navbar.home'),
      path: '/',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
          />
        </svg>
      ),
    },
    {
      label: t('navbar.explore'),
      path: '/explore',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      ),
    },
    { label: t('navbar.messages'), path: '/messages', icon: <MessageCircle /> },
    {
      label: t('navbar.favorites'),
      path: '/favorites',
      icon: <Bookmark fill={hasFavorites ? 'currentColor' : 'none'} />,
    },
    { label: t('navbar.topics'), path: '/topics', icon: <Hash /> },

    {
      label: t('navbar.settings'),
      path: '/settings',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      ),
    },
  ];

  if (!currentUser) {
    return (
      <nav className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-2 flex flex-col gap-1 border border-[var(--border-subtle)]">
        <Link
          to="/"
          className={`flex items-center gap-3 px-4 py-3 rounded-[var(--radius-md)] transition-all ${isActive('/') ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'}`}
        >
          <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
            />
          </svg>
          <span className="font-medium hidden lg:block">{t('navbar.home')}</span>
        </Link>
        <Link
          to="/login"
          className="flex items-center gap-3 px-4 py-3 rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-all"
        >
          <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
            />
          </svg>
          <span className="font-medium hidden lg:block">{t('auth.login')}</span>
        </Link>
      </nav>
    );
  }

  return (
    <nav className="flex flex-col gap-1 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-card)]">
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
          className={`flex ${item.path === '/messages' && demoSidebarConversation ? 'items-start' : 'items-center'} gap-3 rounded-[var(--radius-md)] px-3 py-3 transition-all md:px-3.5 ${
            isActive(item.path)
              ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          {item.path === '/messages' ? (
            <span className="relative w-5 h-5 shrink-0">
              {React.isValidElement(item.icon) &&
                React.cloneElement(item.icon, {
                  className: 'w-5 h-5',
                  fill: hasUnreadMessages ? 'currentColor' : 'none',
                })}
              <span
                aria-hidden={!hasUnreadMessages}
                className={`absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full text-[10px] font-bold flex items-center justify-center bg-[var(--accent)] text-white transition-transform transition-opacity duration-200 ease-out origin-center pointer-events-none ${
                  hasUnreadMessages ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                }`}
              >
                {unreadTotal > 99 ? '99+' : unreadTotal}
              </span>
            </span>
          ) : (
            React.isValidElement(item.icon) &&
            React.cloneElement(item.icon, {
              className: 'w-5 h-5 shrink-0',
            })
          )}
          {item.path === '/messages' && demoSidebarConversation ? (
            <span className="hidden min-w-0 flex-col md:flex">
              <span className="font-medium leading-tight">{item.label}</span>
              <span className="text-xs text-[var(--text-muted)] truncate max-w-[220px] leading-tight">
                {demoSidebarConversationPreview}
              </span>
            </span>
          ) : (
            <span className="hidden font-medium leading-tight md:block">{item.label}</span>
          )}
        </Link>
      ))}
    </nav>
  );
};

export default LeftSidebar;
