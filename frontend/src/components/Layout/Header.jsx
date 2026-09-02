import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import useCurrentUser from '../../hooks/useCurrentUser';
import { incrementNotificationCount, logoutUser, setCurrentUser } from '../../redux/userSlice';
import { NotificationsIcon, LogoutIcon, ProfileIcon, SettingsIcon } from '../icons/VybeIcons';
import ThemeToggle from './ThemeToggle';
import { useLanguage } from '../../contexts/LanguageContext';
import SearchBar from '../SearchBar';

const Header = () => {
  const { currentUser } = useCurrentUser();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const shouldSimulateUi = import.meta.env.DEV || import.meta.env.VITE_DEMO === '1';
  const notificationCountFromStore = useSelector((state) => state.user?.notificationCount ?? 0);
  const demoNotifRaw = import.meta.env.DEV
    ? new URLSearchParams(location.search).get('demoNotifCount')
    : null;
  const demoNotif = demoNotifRaw != null ? Number(demoNotifRaw) : null;
  const notificationCount = Number.isFinite(demoNotif)
    ? Math.max(0, Math.min(99, Math.trunc(demoNotif)))
    : import.meta.env.VITE_DEMO === '1'
      ? 2
      : notificationCountFromStore;

  // Stati per il dropdown menu
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Chiudi dropdown quando si clicca fuori
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleLogout = async () => {
    setIsDropdownOpen(false);
    try {
      await dispatch(logoutUser()).unwrap();
    } catch (_err) {
      void _err;
    } finally {
      dispatch(setCurrentUser(null));
      navigate('/login', { replace: true });
    }
  };

  // Stati per la simulazione real-time
  const [userStatus, setUserStatus] = useState('online'); // 'online', 'away', 'offline'

  // Simulazione aggiornamenti real-time
  useEffect(() => {
    if (!shouldSimulateUi) return undefined;

    // Simula il cambio stato utente ogni 10 secondi
    const statusInterval = setInterval(() => {
      setUserStatus((prev) => {
        if (prev === 'online') return 'away';
        if (prev === 'away') return 'offline';
        return 'online';
      });
    }, 10000);

    // Simula notifiche in arrivo ogni 5 secondi
    const notificationInterval = setInterval(() => {
      dispatch(incrementNotificationCount());
    }, 5000);

    return () => {
      clearInterval(statusInterval);
      clearInterval(notificationInterval);
    };
  }, [dispatch, shouldSimulateUi]);

  // Mappa colori stato per classi Tailwind
  const getStatusColor = (status) => {
    switch (status) {
      case 'online':
        return 'bg-green-500';
      case 'away':
        return 'bg-yellow-500';
      case 'offline':
        return 'bg-gray-500';
      default:
        return 'bg-gray-300';
    }
  };

  return (
    <header className="fixed left-0 right-0 top-0 z-50 h-[var(--header-height)] border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 shadow-[var(--shadow-card)] backdrop-blur-md transition-all duration-300">
      <div className="mx-auto grid h-full max-w-[1440px] grid-cols-[auto_1fr_auto] items-center gap-2 px-3 sm:gap-4 sm:px-5 lg:px-6">
        {/* Logo Section - Minimal & Typographic */}
        <div className="min-w-0 flex-shrink-0">
          <Link to="/" className="flex items-center gap-0.5 group">
            <span className="truncate text-xl font-bold text-[var(--text-primary)] tracking-tight transition-opacity group-hover:opacity-90 sm:text-2xl">
              VYBE
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] mt-1.5 ml-0.5"></span>
          </Link>
        </div>

        {/* Search Section - Integrated & Subtle */}
        <div className="mx-2 hidden min-w-0 md:block lg:mx-6">
          <div className="mx-auto w-full max-w-xl">
            <SearchBar className="relative" inputId="header-search" />
          </div>
        </div>

        {/* Right Actions Section */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          {/* Theme Toggle */}
          <ThemeToggle />

          {currentUser ? (
            <>
              {/* Notifications */}
              <Link
                to="/notifications"
                onClick={(e) => {
                  if (location.pathname.startsWith('/notifications')) {
                    e.preventDefault();
                    navigate('/');
                  }
                }}
                className="relative rounded-full p-2 text-[var(--text-secondary)] transition-all hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] sm:p-2.5"
                aria-label={
                  t('notifications.title') +
                  (notificationCount > 0
                    ? ' ' + t('notifications.unread', { count: notificationCount })
                    : '')
                }
              >
                <NotificationsIcon size={22} />
                {/* Unread Badge - Dynamic & Animated */}
                <span
                  className={`absolute right-0 top-0 flex h-[17px] min-w-[17px] translate-x-[10%] translate-y-[-5%] items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white ring-2 ring-[var(--bg-surface)] transition-all duration-300 transform ${notificationCount > 0 ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`}
                  aria-hidden={notificationCount === 0}
                >
                  {notificationCount > 9 ? '9+' : notificationCount}
                </span>
              </Link>

              {/* User Avatar with Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="flex items-center gap-2 rounded-full px-0.5 py-0.5 transition-colors hover:bg-[var(--bg-hover)] focus:outline-none sm:px-1 sm:py-1"
                  aria-label={`${t('navbar.userMenu')} - ${t('navbar.status')}: ${userStatus}`}
                  aria-expanded={isDropdownOpen}
                >
                  <div className="relative shrink-0" style={{ width: '2rem', height: '2rem' }}>
                    <div
                      className="h-full w-full rounded-full ring-1 ring-[var(--border-medium)] p-[1px] overflow-hidden bg-[var(--bg-elevated)]"
                      style={{ width: '100%', height: '100%' }}
                    >
                      {currentUser.profileImage ? (
                        <img
                          src={currentUser.profileImage}
                          alt={currentUser.username}
                          className="h-full w-full rounded-full object-cover"
                          style={{ width: '100%', height: '100%' }}
                        />
                      ) : (
                        <div className="h-full w-full rounded-full flex items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-secondary)] text-sm font-semibold">
                          {currentUser.username?.[0]?.toUpperCase() || 'U'}
                        </div>
                      )}
                    </div>
                    {/* Status Indicator */}
                    <span
                      className={`absolute right-0 top-0 block rounded-full border-2 border-[var(--bg-surface)] transition-colors duration-300 ${getStatusColor(userStatus)}`}
                      style={{ width: '0.7rem', height: '0.7rem' }}
                      title={`${t('navbar.status')}: ${userStatus}`}
                    ></span>
                  </div>
                </button>

                {/* Dropdown Menu */}
                {isDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-[var(--bg-surface)] rounded-[var(--radius-md)] shadow-[var(--shadow-dropdown)] border border-[var(--border-subtle)] py-1 z-50 animate-in fade-in zoom-in-95 duration-200 origin-top-right">
                    <div className="px-4 py-2 border-b border-[var(--border-subtle)] mb-1">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {currentUser.username}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {currentUser.email}
                      </p>
                    </div>

                    <Link
                      to={`/profile/${currentUser.username}`}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                      onClick={() => setIsDropdownOpen(false)}
                    >
                      <ProfileIcon size={18} />
                      <span>{t('navbar.profile')}</span>
                    </Link>
                    <Link
                      to="/settings"
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                      onClick={() => setIsDropdownOpen(false)}
                    >
                      <SettingsIcon size={18} />
                      <span>{t('navbar.settings')}</span>
                    </Link>
                    <div className="h-px bg-[var(--border-subtle)] my-1"></div>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[var(--error)] hover:bg-[var(--bg-hover)] transition-colors text-left"
                    >
                      <LogoutIcon size={18} />
                      <span>{t('navbar.logout')}</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 transition-colors"
              >
                {t('auth.login')}
              </Link>
              <Link
                to="/signup"
                className="text-sm font-medium bg-[var(--text-primary)] text-[var(--bg-base)] px-4 py-2 rounded-full hover:opacity-90 shadow-[var(--shadow-hover)] transition-all"
              >
                {t('auth.signup')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
