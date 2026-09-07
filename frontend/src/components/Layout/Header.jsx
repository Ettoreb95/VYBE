import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import useCurrentUser from '../../hooks/useCurrentUser';
import { useLanguage } from '../../contexts/LanguageContext';

const Header = () => {
  const location = useLocation();
  const { currentUser } = useCurrentUser();
  const { t } = useLanguage();

  const sectionLabel = useMemo(() => {
    const pathname = location.pathname || '/';
    const sections = [
      {
        match: (path) => path === '/' || path.startsWith('/feed'),
        label: t('navbar.home', 'Home'),
      },
      { match: (path) => path.startsWith('/explore'), label: t('navbar.explore', 'Esplora') },
      { match: (path) => path.startsWith('/messages'), label: t('navbar.messages', 'Messaggi') },
      { match: (path) => path.startsWith('/favorites'), label: t('navbar.favorites', 'Preferiti') },
      { match: (path) => path.startsWith('/topics'), label: t('navbar.topics', 'Argomenti') },
      { match: (path) => path.startsWith('/profile'), label: t('navbar.profile', 'Profilo') },
      { match: (path) => path.startsWith('/settings'), label: t('navbar.menu', 'Menu') },
      { match: (path) => path.startsWith('/notifications'), label: 'Notifiche' },
      { match: (path) => path.startsWith('/thread'), label: 'Thread' },
      { match: (path) => path.startsWith('/search'), label: 'Ricerca' },
      { match: (path) => path.startsWith('/admin'), label: 'Admin' },
    ];

    return sections.find((section) => section.match(pathname))?.label || 'VYBE';
  }, [location.pathname, t]);

  const profilePath = currentUser?.username ? `/profile/${currentUser.username}` : '/';
  const userInitial = currentUser?.username?.[0]?.toUpperCase() || 'V';

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50">
      <div className="mx-auto flex h-[var(--header-height)] w-full max-w-[1240px] items-start px-3 sm:px-4 md:px-5 lg:px-6">
        <div className="glass-shell pointer-events-auto mt-3 grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 px-3 py-2 sm:px-4">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-medium)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-soft)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
            aria-label="Vai alla home"
          >
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]"></span>
            <span className="hidden sm:inline">VYBE</span>
          </Link>

          <div className="min-w-0 text-center">
            <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--text-muted)]">
              Control Layer
            </div>
            <div className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-[15px]">
              {sectionLabel}
            </div>
          </div>

          <Link
            to={profilePath}
            className="flex min-w-0 items-center justify-self-end gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--border-medium)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-soft)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]"
            aria-label="Apri il profilo"
          >
            <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)]">
              {userInitial}
            </span>
            <span className="hidden max-w-[96px] truncate sm:block">
              {currentUser?.username || 'Guest'}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
};

export default Header;
