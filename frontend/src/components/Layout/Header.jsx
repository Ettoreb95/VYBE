import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useCurrentUser from '../../hooks/useCurrentUser';
import { SearchIcon, NotificationsIcon } from '../icons/VybeIcons';
import ThemeToggle from './ThemeToggle';

const Header = () => {
    const { currentUser } = useCurrentUser();
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState('');

    const handleSearch = (e) => {
        e.preventDefault();
        if (searchTerm.trim()) {
            navigate(`/search?q=${encodeURIComponent(searchTerm)}`);
            setSearchTerm('');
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
                                className="p-2.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-full transition-all relative group"
                                aria-label="Notifiche"
                            >
                                <NotificationsIcon size={22} />
                                {/* Unread Badge - Minimal Dot */}
                                <span className="absolute top-2.5 right-2.5 block h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--bg-surface)]"></span>
                            </Link>

                            {/* User Avatar */}
                            <Link 
                                to={`/profile/${currentUser.username}`} 
                                className="flex items-center gap-2 pl-1 pr-1 py-1 rounded-full hover:bg-[var(--bg-hover)] transition-colors"
                            >
                                <div className="h-9 w-9 rounded-full ring-1 ring-[var(--border-medium)] p-[1px] overflow-hidden bg-[var(--bg-elevated)]">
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
                            </Link>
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
