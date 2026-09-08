import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { SearchIcon, SettingsIcon } from './icons/VybeIcons';
import { searchAll } from '../api/searchApi';
import { useLanguage } from '../contexts/LanguageContext';

const NAVIGATION_COMMANDS = [
  {
    keywords: ['profilo', 'profile', 'utente', 'user', 'account'],
    path: '/settings?tab=profile',
    labelKey: 'navbar.profile',
  },
  {
    keywords: ['privacy', 'sicurezza', 'security', 'dati'],
    path: '/settings?tab=privacy',
    labelKey: 'privacy.title',
  },
  {
    keywords: ['notifiche', 'notifications', 'avvisi', 'alert'],
    path: '/settings?tab=notifications',
    labelKey: 'notifications.title',
  },
  {
    keywords: ['preferenze', 'impostazioni', 'settings', 'config', 'tema'],
    path: '/settings?tab=preferences',
    labelKey: 'uiPreferences.title',
  },
  {
    keywords: ['lingua', 'language', 'traduzione', 'italiano', 'english'],
    path: '/settings?tab=language',
    labelKey: 'settings.language',
  },
  {
    keywords: ['password', 'protezione', 'accesso'],
    path: '/settings?tab=account',
    labelKey: 'settings.accountSecurity',
  },
];
function renderHighlightedText(input) {
  const safe = String(input || '')
    .replace(/<mark\b[^>]*>/gi, '<mark>')
    .replace(/<\/mark>/gi, '</mark>')
    .replace(/<(?!\/?mark>)[^>]*>/gi, '');

  const parts = safe.split(/(<mark>.*?<\/mark>)/g).filter(Boolean);
  return parts.map((part, index) => {
    const match = part.match(/^<mark>(.*?)<\/mark>$/);
    if (match) {
      return <mark key={`mark-${index}`}>{match[1]}</mark>;
    }
    return <React.Fragment key={`text-${index}`}>{part}</React.Fragment>;
  });
}

const buildPostLabel = (post) => {
  const title = post?._highlight?.title || post?.title || '';
  const topic = post?._highlight?.topic || post?.topic || '';
  const content = post?._highlight?.content || post?.content || '';
  const t = String(title || '').trim();
  const tp = String(topic || '').trim();
  const c = String(content || '').trim();
  if (t && tp) return `${t} · ${tp}`;
  if (t) return t;
  if (tp && c) return `${tp} · ${c}`;
  return c || 'Post';
};

const buildUserLabel = (user) => {
  const username = user?._highlight?.username || user?.username || '';
  const name = user?._highlight?.name || user?.name || '';
  const u = String(username || '').trim();
  const n = String(name || '').trim();
  if (u && n) return `@${u} · ${n}`;
  if (u) return `@${u}`;
  if (n) return n;
  return 'Utente';
};

const SearchBar = ({ className = 'relative group', inputId = 'header-search' }) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const containerRef = useRef(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('q') || '';
    if (location.pathname === '/search' && q) {
      setSearchTerm(q);
      return;
    }
    if (location.pathname !== '/search') {
      setSearchTerm('');
    }
  }, [location.pathname, location.search]);

  const navSuggestions = useMemo(() => {
    const lowerTerm = searchTerm.toLowerCase().trim();
    if (lowerTerm.length < 2) return [];
    return NAVIGATION_COMMANDS.filter((cmd) => cmd.keywords.some((k) => k.includes(lowerTerm))).map(
      (cmd) => ({
        type: 'navigation',
        label: t(cmd.labelKey),
        value: t(cmd.labelKey),
        path: cmd.path,
        icon: SettingsIcon,
      }),
    );
  }, [searchTerm, t]);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      const q = searchTerm.trim();
      if (q.length < 2) {
        setSuggestions([]);
        setShowSuggestions(false);
        setActiveSuggestion(-1);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setActiveSuggestion(-1);

      let apiSuggestions = [];
      try {
        const data = await searchAll(q, 'all', 1, 5);
        const users = Array.isArray(data?.users) ? data.users : [];
        const posts = Array.isArray(data?.posts)
          ? data.posts
          : Array.isArray(data?.threads)
            ? data.threads
            : [];

        apiSuggestions = [
          ...users.slice(0, 5).map((u) => ({
            type: 'user',
            label: buildUserLabel(u),
            path: `/profile/${u.username}`,
            icon: SearchIcon,
          })),
          ...posts.slice(0, 5).map((p) => ({
            type: 'post',
            label: buildPostLabel(p),
            path: `/thread/${p._id}`,
            icon: SearchIcon,
          })),
        ];
      } catch (_err) {
        apiSuggestions = [];
      }

      const all = [...navSuggestions, ...apiSuggestions];
      const unique = Array.from(
        new Map(all.map((item) => [item.path || item.label, item])).values(),
      ).slice(0, 5);

      if (!alive) return;
      setSuggestions(unique);
      setShowSuggestions(unique.length > 0);
      setIsLoading(false);
    }, 300);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [searchTerm, navSuggestions]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navigateFromTerm = (term) => {
    const trimmed = String(term || '').trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    const navCommand = NAVIGATION_COMMANDS.find((cmd) => cmd.keywords.some((k) => k === lower));
    if (navCommand) {
      navigate(navCommand.path);
      return;
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!searchTerm.trim()) return;
    navigateFromTerm(searchTerm);
    setShowSuggestions(false);
    document.getElementById(inputId)?.blur();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestion((prev) => (prev < suggestions.length - 1 ? prev + 1 : prev));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestion((prev) => (prev > 0 ? prev - 1 : -1));
      return;
    }
    if (e.key === 'Enter') {
      if (activeSuggestion >= 0 && suggestions[activeSuggestion]) {
        e.preventDefault();
        const suggestion = suggestions[activeSuggestion];
        setShowSuggestions(false);
        if (suggestion.type === 'navigation') {
          navigate(suggestion.path);
          return;
        }
        navigate(suggestion.path || `/search?q=${encodeURIComponent(searchTerm)}`);
        return;
      }
      return;
    }
    if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setShowSuggestions(false);
    if (suggestion.type === 'navigation') {
      navigate(suggestion.path);
      return;
    }
    navigate(suggestion.path || `/search?q=${encodeURIComponent(searchTerm)}`);
  };

  return (
    <form onSubmit={handleSubmit} className={className} ref={containerRef}>
      <label htmlFor={inputId} className="sr-only">
        {t('common.search')}
      </label>
      <div className="relative group">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
          <SearchIcon
            size={18}
            className="text-[var(--text-muted)] group-focus-within:text-[var(--accent)] transition-colors duration-200"
          />
        </div>
        <input
          id={inputId}
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          className="block w-full pl-10 pr-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent-soft)] transition-all duration-200"
          placeholder={t('common.search') + '...'}
          onFocus={() => {
            if (suggestions.length > 0) setShowSuggestions(true);
          }}
        />
      </div>

      {isLoading && searchTerm.trim().length >= 2 && (
        <ul className="absolute top-full left-0 right-0 z-50 mt-2 max-h-[min(20rem,60vh)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-dropdown)]">
          {Array.from({ length: 5 }).map((_, idx) => (
            <li key={idx} className="px-4 py-2.5">
              <div className="h-4 bg-[var(--bg-elevated)] rounded animate-pulse" />
            </li>
          ))}
        </ul>
      )}

      {!isLoading && showSuggestions && suggestions.length > 0 && (
        <ul className="absolute top-full left-0 right-0 z-50 mt-2 max-h-[min(20rem,60vh)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-dropdown)] animate-in fade-in zoom-in-95 duration-200">
          {suggestions.map((suggestion, index) => (
            <li key={suggestion.path || suggestion.label}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSuggestionClick(suggestion);
                }}
                className={`flex w-full items-start gap-2 px-4 py-2.5 text-left text-sm transition-colors ${
                  index === activeSuggestion
                    ? 'bg-[var(--bg-hover)] text-[var(--accent)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {suggestion.icon ? (
                  <suggestion.icon
                    size={14}
                    className={
                      suggestion.type === 'navigation' ? 'text-[var(--accent)]' : 'opacity-50'
                    }
                  />
                ) : (
                  <SearchIcon size={14} className="opacity-50" />
                )}
                <span className="min-w-0 line-clamp-2 leading-5">
                  {renderHighlightedText(suggestion.label)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
};

SearchBar.propTypes = {
  className: PropTypes.string,
  inputId: PropTypes.string,
};

export default SearchBar;
