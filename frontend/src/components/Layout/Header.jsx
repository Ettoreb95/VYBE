import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import useCurrentUser from '../../hooks/useCurrentUser';
import { incrementNotificationCount, logoutUser } from '../../redux/userSlice';
import { SearchIcon, NotificationsIcon, LogoutIcon, ProfileIcon, SettingsIcon } from '../icons/VybeIcons';
import ThemeToggle from './ThemeToggle';

const Header = () => {
    const { currentUser } = useCurrentUser();
    const navigate = useNavigate();
    const location = useLocation();
    const dispatch = useDispatch();
    const notificationCount = useSelector(state => state.user.notificationCount);
    const [searchTerm, setSearchTerm] = useState('');
    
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

    const handleSearch = (e) => {
        e.preventDefault();
        if (searchTerm.trim()) {
            navigate(`/search?q=${encodeURIComponent(searchTerm)}`);
            setSearchTerm('');
        }
    };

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
                    <form onSubmit={handleSearch} className="relative group">
                        <label htmlFor="header-search" className="sr-only">Cerca in VYBE</label>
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
                                className="block w-full pl-10 pr-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent-soft)] transition-all duration-200"
                                placeholder="Cerca..."
                            />
                        </div>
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
                                aria-label={`Notifiche ${notificationCount > 0 ? `(${notificationCount} non lette)` : ''}`}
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
                                    aria-label={`Menu utente - Stato: ${userStatus}`}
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
                                            title={`Stato: ${userStatus}`}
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
                                            <span>Profilo</span>
                                        </Link>
                                        <Link 
                                            to="/settings"
                                            className="flex items-center gap-3 px-4 py-2.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                                            onClick={() => setIsDropdownOpen(false)}
                                        >
                                            <SettingsIcon size={18} />
                                            <span>Impostazioni</span>
                                        </Link>
                                        <div className="h-px bg-[var(--border-subtle)] my-1"></div>
                                        <button
                                            onClick={handleLogout}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[var(--error)] hover:bg-[var(--bg-hover)] transition-colors text-left"
                                        >
                                            <LogoutIcon size={18} />
                                            <span>Esci</span>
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
                                Accedi
                            </Link>
                            <Link 
                                to="/signup" 
                                className="text-sm font-medium bg-[var(--text-primary)] text-[var(--bg-base)] px-4 py-2 rounded-full hover:opacity-90 shadow-[var(--shadow-hover)] transition-all"
                            >
                                Iscriviti
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;
