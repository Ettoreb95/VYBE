import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { logoutUser, setCurrentUser } from '../redux/userSlice';
import useCurrentUser from '../hooks/useCurrentUser';
import { useLanguage } from '../contexts/LanguageContext';

const Navbar = () => {
  const { currentUser } = useCurrentUser();
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);

  const isActive = (path) => location.pathname === path;

  const handleLogout = async () => {
    try {
      await dispatch(logoutUser()).unwrap();
    } catch (_err) {
      void _err;
    } finally {
      dispatch(setCurrentUser(null));
      navigate('/login', { replace: true });
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchTerm)}`);
      setSearchTerm('');
      setSearchOpen(false);
    }
  };

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  return (
    <nav className="bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] mb-6 sticky top-0 z-50 border-b border-[var(--border-subtle)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <Link to="/" className="text-xl font-bold text-[var(--accent)] tracking-tight">
                VYBE
              </Link>
            </div>
            <div className="hidden sm:ml-6 sm:flex sm:space-x-8">
              <Link
                to="/"
                className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition-colors ${
                  isActive('/')
                    ? 'border-[var(--accent)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t('navbar.home')}
              </Link>
              {currentUser && (
                <Link
                  to="/profile"
                  className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition-colors ${
                    isActive('/profile')
                      ? 'border-[var(--accent)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t('navbar.profile')}
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-4">
            {currentUser && (
              <div className="relative flex items-center">
                {/* Mobile Search Toggle */}
                <button
                  className={`md:hidden p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] ${searchOpen ? 'hidden' : 'block'}`}
                  onClick={() => setSearchOpen(true)}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.35-4.35" />
                  </svg>
                </button>

                {/* Search Form */}
                <form
                  onSubmit={handleSearch}
                  className={`${searchOpen ? 'flex' : 'hidden'} md:flex relative items-center transition-all`}
                >
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder={t('common.search') + '...'}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onBlur={() => !searchTerm && setSearchOpen(false)} // Close on blur if empty (mobile UX)
                    className="w-full md:w-48 pl-3 pr-8 py-1 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] focus:border-[var(--accent)] transition-all"
                  />
                  <button
                    type="submit"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="14"
                      height="14"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <circle cx="11" cy="11" r="8" />
                      <path d="m21 21-4.35-4.35" />
                    </svg>
                  </button>
                </form>
              </div>
            )}

            {currentUser ? (
              <div
                className={`flex items-center space-x-4 ${searchOpen ? 'hidden md:flex' : 'flex'}`}
              >
                <span className="text-sm text-[var(--text-secondary)] hidden sm:block">
                  {t('auth.welcomeBack').replace('!', '')},{' '}
                  <span className="text-[var(--text-primary)] font-medium">
                    {currentUser.username}
                  </span>
                </span>

                <Link to="/profile" className="group">
                  <div className="h-8 w-8 rounded-full bg-[var(--bg-base)] overflow-hidden cursor-pointer border border-[var(--border-subtle)] group-hover:ring-2 group-hover:ring-[var(--accent)] transition-all">
                    {currentUser.profileImage ? (
                      <img
                        src={currentUser.profileImage}
                        alt={currentUser.username}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full w-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] text-xs font-bold uppercase">
                        {currentUser.username?.[0] || 'U'}
                      </div>
                    )}
                  </div>
                </Link>

                <button
                  onClick={handleLogout}
                  className="ml-4 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {t('navbar.logout')}
                </button>
              </div>
            ) : // Guest items if needed, though usually covered by login redirect
            null}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
