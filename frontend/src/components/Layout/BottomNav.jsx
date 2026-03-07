import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Compass, MessageCircle, User, Menu, Bookmark, Hash } from 'lucide-react';
import useCurrentUser from '../../hooks/useCurrentUser';
import { useLanguage } from '../../contexts/LanguageContext';

const BottomNav = () => {
    const { currentUser } = useCurrentUser();
    const { t } = useLanguage();
    const location = useLocation();

    const isActive = (path) => location.pathname === path;

    if (!currentUser) return null;

    const navItems = [
        { label: t('navbar.home'), path: '/', icon: Home },
        { label: t('navbar.explore'), path: '/explore', icon: Compass },
        { label: t('navbar.messages'), path: '/messages', icon: MessageCircle },
        { label: t('navbar.favorites'), path: '/favorites', icon: Bookmark },
        { label: t('navbar.topics'), path: '/topics', icon: Hash },
        { label: t('navbar.profile'), path: `/profile/${currentUser.username}`, icon: User },
        // Menu item could open a drawer or navigate to a menu page. For now let's link to settings or just show the icon.
        // In a real app, this might open a sheet. I'll link to Settings for now.
        { label: t('navbar.menu'), path: '/settings', icon: Menu },
    ];

    return (
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] px-6 py-2 z-50 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] pb-safe">
            <nav className="flex justify-between items-center max-w-md mx-auto">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.path);
                    return (
                        <Link
                            key={item.label}
                            to={item.path}
                            className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-all duration-200 ${
                                active 
                                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-sm' 
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                        >
                            <Icon 
                                size={24} 
                                strokeWidth={active ? 2.5 : 2}
                                className={`transition-transform duration-200 ${active ? 'scale-110' : ''}`}
                            />
                            <span className="text-[10px] font-medium tracking-tight">
                                {item.label}
                            </span>
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
};

export default BottomNav;
