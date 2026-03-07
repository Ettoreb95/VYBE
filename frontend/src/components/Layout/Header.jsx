import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import useCurrentUser from '../../hooks/useCurrentUser';
import { incrementNotificationCount, logoutUser } from '../../redux/userSlice';
import { SearchIcon, NotificationsIcon, LogoutIcon, ProfileIcon, SettingsIcon } from '../icons/VybeIcons';
import ThemeToggle from './ThemeToggle';
import { MOCK_TOPICS } from '../../data/mockTopics';
import { useLanguage } from '../../contexts/LanguageContext';

const Header = () => {
    const { currentUser } = useCurrentUser();
    const { t } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const dispatch = useDispatch();
    const notificationCount = useSelector(state => state.user.notificationCount);
    const posts = useSelector(state => state.posts.posts); // Access posts from Redux
    const [searchTerm, setSearchTerm] = useState('');
    
    const NAVIGATION_COMMANDS = useMemo(() => [
        { keywords: ['profilo', 'profile', 'utente', 'user', 'account'], path: '/settings?tab=profile', label: t('navbar.profile') },
        { keywords: ['privacy', 'sicurezza', 'security', 'dati'], path: '/settings?tab=privacy', label: t('privacy.title') },
        { keywords: ['notifiche', 'notifications', 'avvisi', 'alert'], path: '/settings?tab=notifications', label: t('notifications.title') },
        { keywords: ['preferenze', 'impostazioni', 'settings', 'config', 'tema'], path: '/settings?tab=preferences', label: t('uiPreferences.title') },
        { keywords: ['lingua', 'language', 'traduzione', 'italiano', 'english'], path: '/settings?tab=language', label: t('settings.language') },
        { keywords: ['password', 'protezione', 'accesso'], path: '/settings?tab=account', label: t('settings.accountSecurity', 'Sicurezza Account') }
    ], [t]);

    // Autocomplete State
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [activeSuggestion, setActiveSuggestion] = useState(-1);
    const [pageWords, setPageWords] = useState([]);
    const searchContainerRef = useRef(null);

    // Extract unique words from page content
    const extractPageWords = () => {
        try {
            // Use innerText to get only visible text
            const text = document.body.innerText;
            // Match words with 4+ characters, allowing Italian letters
            const words = text.match(/[a-zA-ZÀ-ÿ]{4,}/g) || [];
            // Create unique set, lowercase
            const uniqueWords = [...new Set(words.map(w => w.toLowerCase()))];
            setPageWords(uniqueWords);
        } catch (err) {
            console.error('Error analyzing page content:', err);
        }
    };

    // Filter suggestions with debounce
    useEffect(() => {
        const timer = setTimeout(() => {
            if (searchTerm.trim().length >= 2) {
                const lowerTerm = searchTerm.toLowerCase();
                const searchWords = lowerTerm.split(/\s+/).filter(Boolean);

                // Helper for multi-word matching
                const matchesAllWords = (text) => {
                    if (!text) return false;
                    const lowerText = text.toLowerCase();
                    return searchWords.every(word => lowerText.includes(word));
                };
                
                // 0. Navigation Commands
                const navSuggestions = NAVIGATION_COMMANDS
                    .filter(cmd => cmd.keywords.some(k => k.includes(lowerTerm)))
                    .map(cmd => ({
                        type: 'navigation',
                        label: cmd.label,
                        value: cmd.label,
                        path: cmd.path,
                        icon: SettingsIcon
                    }));

                // 1. Topics from Mock Data
                const topicSuggestions = MOCK_TOPICS
                    .map(t => t.name)
                    .filter(name => matchesAllWords(name))
                    .map(name => ({ type: 'search', label: name, value: name, icon: SearchIcon }));

                // 2. Authors and Titles from Redux Posts
                const postSuggestions = posts.flatMap(post => {
                    const candidates = [];
                    // Add Author
                    if (post.author?.username) candidates.push(post.author.username);
                    // Add Title (if exists)
                    if (post.title) candidates.push(post.title);
                    // Add Content excerpt
                    if (post.content && post.content.length < 80) candidates.push(post.content);
                    
                    return candidates;
                }).filter(item => matchesAllWords(item))
                  .map(item => ({ type: 'search', label: item, value: item, icon: SearchIcon }));

                // 3. Words from current page
                const pageSuggestions = pageWords
                    .filter(word => word.includes(lowerTerm))
                    .map(word => ({ type: 'search', label: word, value: word, icon: SearchIcon }));

                // Combine and Deduplicate
                const allRaw = [...navSuggestions, ...topicSuggestions, ...postSuggestions, ...pageSuggestions];
                const uniqueSuggestions = Array.from(new Map(allRaw.map(item => [item.label, item])).values())
                    .slice(0, 8); // Limit to 8 suggestions

                setSuggestions(uniqueSuggestions);
                setShowSuggestions(uniqueSuggestions.length > 0);
            } else {
                setSuggestions([]);
                setShowSuggestions(false);
            }
        }, 300); // 300ms debounce

        return () => clearTimeout(timer);
    }, [searchTerm, pageWords, posts]);

    // Handle outside click for search suggestions
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Sync search term with URL
    useEffect(() => {
        if (location.pathname === '/' || location.pathname === '/search' || location.pathname.startsWith('/topics') || location.pathname === '/favorites' || location.pathname === '/messages' || location.pathname === '/explore') {
            const params = new URLSearchParams(location.search);
            const q = params.get('q');
            if (q) {
                setSearchTerm(q);
            }
        } else {
            // Don't clear search term if we are navigating to settings from search
            // But usually we want to clear it if we leave search pages
            if (!location.pathname.startsWith('/settings')) {
                setSearchTerm('');
            }
        }
    }, [location.pathname, location.search]);

    // Update URL when search term changes
    useEffect(() => {
        if (location.pathname === '/' || location.pathname.startsWith('/topics') || location.pathname === '/favorites' || location.pathname === '/messages' || location.pathname === '/explore') {
            const timer = setTimeout(() => {
                const params = new URLSearchParams(location.search);
                const currentQ = params.get('q') || '';
                if (searchTerm !== currentQ) {
                    if (searchTerm) {
                        navigate(`${location.pathname}?q=${encodeURIComponent(searchTerm)}`, { replace: true });
                    } else {
                        navigate(location.pathname, { replace: true });
                    }
                }
            }, 300);
            return () => clearTimeout(timer);
        }
    }, [searchTerm, location.pathname, navigate]);

    const handleSearch = (e) => {
        if (e) e.preventDefault();
        if (searchTerm.trim()) {
            // Check for direct navigation match
            const lowerTerm = searchTerm.toLowerCase();
            const navCommand = NAVIGATION_COMMANDS.find(cmd => 
                cmd.keywords.some(k => k === lowerTerm)
            );

            if (navCommand) {
                navigate(navCommand.path);
            } else {
                navigate(`/search?q=${encodeURIComponent(searchTerm)}`);
            }
            setShowSuggestions(false);
            document.getElementById('header-search')?.blur();
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveSuggestion(prev => (prev < suggestions.length - 1 ? prev + 1 : prev));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveSuggestion(prev => (prev > 0 ? prev - 1 : -1));
        } else if (e.key === 'Enter') {
            if (activeSuggestion >= 0 && suggestions[activeSuggestion]) {
                e.preventDefault();
                const suggestion = suggestions[activeSuggestion];
                setSearchTerm(suggestion.value);
                setShowSuggestions(false);
                
                if (suggestion.type === 'navigation') {
                    navigate(suggestion.path);
                } else {
                    navigate(`/search?q=${encodeURIComponent(suggestion.value)}`);
                }
            }
        } else if (e.key === 'Escape') {
            setShowSuggestions(false);
        }
    };

    const handleSuggestionClick = (suggestion) => {
        setSearchTerm(suggestion.value);
        setShowSuggestions(false);
        
        if (suggestion.type === 'navigation') {
            navigate(suggestion.path);
        } else {
            navigate(`/search?q=${encodeURIComponent(suggestion.value)}`);
        }
    };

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
        await dispatch(logoutUser());
        navigate('/login');
    };
    
    // Stati per la simulazione real-time
    const [userStatus, setUserStatus] = useState('online'); // 'online', 'away', 'offline'
    
    // Simulazione aggiornamenti real-time
    useEffect(() => {
        // Simula il cambio stato utente ogni 10 secondi
        const statusInterval = setInterval(() => {
            setUserStatus(prev => {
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
    }, [dispatch]);

    // Mappa colori stato per classi Tailwind
    const getStatusColor = (status) => {
        switch(status) {
            case 'online': return 'bg-green-500';
            case 'away': return 'bg-yellow-500';
            case 'offline': return 'bg-gray-500';
            default: return 'bg-gray-300';
        }
    };

    return (
        <header className="fixed top-0 left-0 right-0 z-50 bg-[var(--bg-surface)]/80 backdrop-blur-md border-b border-[var(--border-subtle)] h-[72px] shadow-[var(--shadow-card)] transition-all duration-300">
            <div className="max-w-[1440px] mx-auto px-4 h-full flex items-center justify-between gap-4">
                {/* Logo Section - Minimal & Typographic */}
                <div className="flex-shrink-0">
                    <Link to="/" className="flex items-center gap-0.5 group">
                        <span className="text-2xl font-bold text-[var(--text-primary)] tracking-tight group-hover:opacity-90 transition-opacity">
                            VYBE
                        </span>
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] mt-1.5 ml-0.5"></span>
                    </Link>
                </div>

                {/* Search Section - Integrated & Subtle */}
                <div className="flex-1 max-w-md mx-4 hidden md:block">
                    <form onSubmit={handleSearch} className="relative group" ref={searchContainerRef}>
                        <label htmlFor="header-search" className="sr-only">{t('common.search')}</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                <SearchIcon 
                                    size={18} 
                                    className="text-[var(--text-muted)] group-focus-within:text-[var(--accent)] transition-colors duration-200" 
                                />
                            </div>
                            <input
                                id="header-search"
                                type="search"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onFocus={extractPageWords}
                                onKeyDown={handleKeyDown}
                                autoComplete="off"
                                className="block w-full pl-10 pr-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent-soft)] transition-all duration-200"
                                placeholder={t('common.search') + "..."}
                            />
                        </div>

                        {/* Autocomplete Dropdown */}
                        {showSuggestions && suggestions.length > 0 && (
                            <ul className="absolute top-full left-0 right-0 mt-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-[var(--shadow-dropdown)] overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-200">
                                {suggestions.map((suggestion, index) => (
                                    <li key={index}>
                                        <button
                                            type="button"
                                            onMouseDown={(e) => {
                                                e.preventDefault(); // Prevent focus loss on input
                                                handleSuggestionClick(suggestion);
                                            }}
                                            className={`w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center gap-2 ${
                                                index === activeSuggestion 
                                                    ? 'bg-[var(--bg-hover)] text-[var(--accent)]' 
                                                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                                            }`}
                                        >
                                            {suggestion.icon ? (
                                                <suggestion.icon size={14} className={suggestion.type === 'navigation' ? "text-[var(--accent)]" : "opacity-50"} />
                                            ) : (
                                                <SearchIcon size={14} className="opacity-50" />
                                            )}
                                            {suggestion.label}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </form>
                </div>

                {/* Right Actions Section */}
                <div className="flex items-center gap-2 sm:gap-4">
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
                                className="p-2.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-full transition-all relative group"
                                aria-label={t('notifications.title') + (notificationCount > 0 ? ' ' + t('notifications.unread', { count: notificationCount }) : '')}
                            >
                                <NotificationsIcon size={22} />
                                {/* Unread Badge - Dynamic & Animated */}
                                <span 
                                    className={`absolute top-0 right-0 flex items-center justify-center min-w-[18px] h-[18px] text-[10px] font-bold text-white bg-red-500 rounded-full ring-2 ring-[var(--bg-surface)] transition-all duration-300 transform ${notificationCount > 0 ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`}
                                    aria-hidden={notificationCount === 0}
                                >
                                    {notificationCount > 9 ? '9+' : notificationCount}
                                </span>
                            </Link>

                            {/* User Avatar with Dropdown */}
                            <div className="relative" ref={dropdownRef}>
                                <button 
                                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                    className="flex items-center gap-2 pl-1 pr-1 py-1 rounded-full hover:bg-[var(--bg-hover)] transition-colors focus:outline-none"
                                    aria-label={`${t('navbar.userMenu')} - ${t('navbar.status')}: ${userStatus}`}
                                    aria-expanded={isDropdownOpen}
                                >
                                    <div className="relative h-9 w-9">
                                        <div className="h-full w-full rounded-full ring-1 ring-[var(--border-medium)] p-[1px] overflow-hidden bg-[var(--bg-elevated)]">
                                            {currentUser.profileImage ? (
                                                <img 
                                                    src={currentUser.profileImage} 
                                                    alt={currentUser.username} 
                                                    className="h-full w-full rounded-full object-cover" 
                                                />
                                            ) : (
                                                <div className="h-full w-full rounded-full flex items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-secondary)] text-sm font-semibold">
                                                    {currentUser.username?.[0]?.toUpperCase() || 'U'}
                                                </div>
                                            )}
                                        </div>
                                        {/* Status Indicator */}
                                        <span 
                                            className={`absolute top-0 right-0 block h-3 w-3 rounded-full border-2 border-[var(--bg-surface)] transition-colors duration-300 ${getStatusColor(userStatus)}`}
                                            title={`${t('navbar.status')}: ${userStatus}`}
                                        ></span>
                                    </div>
                                </button>

                                {/* Dropdown Menu */}
                                {isDropdownOpen && (
                                    <div className="absolute right-0 mt-2 w-48 bg-[var(--bg-surface)] rounded-[var(--radius-md)] shadow-[var(--shadow-dropdown)] border border-[var(--border-subtle)] py-1 z-50 animate-in fade-in zoom-in-95 duration-200 origin-top-right">
                                        <div className="px-4 py-2 border-b border-[var(--border-subtle)] mb-1">
                                            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{currentUser.username}</p>
                                            <p className="text-xs text-[var(--text-muted)] truncate">{currentUser.email}</p>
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
