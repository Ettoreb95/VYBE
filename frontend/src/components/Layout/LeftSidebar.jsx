import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { X, ChevronDown, ChevronUp, Bell } from 'lucide-react';
import useCurrentUser from '../../hooks/useCurrentUser';

const LeftSidebar = () => {
    const { currentUser } = useCurrentUser();
    const location = useLocation();
    const navigate = useNavigate();
    const notificationCount = useSelector(state => state.user.notificationCount);
    
    // Local state for notifications management
    const [isNotificationsOpen, setIsNotificationsOpen] = useState(true);
    const [notifications, setNotifications] = useState([
        { id: 1, user: 'Marco', text: 'ha commentato il tuo post.', time: '2 min fa', type: 'info' },
        { id: 2, user: 'Giulia', text: 'ti ha menzionato.', time: '1 ora fa', type: 'success' }
    ]);
    const [isDeleting, setIsDeleting] = useState(null); // id of notification being deleted

    const isActive = (path) => location.pathname === path;

    const handleNavigation = (e, path) => {
        if (path === '/notifications' && location.pathname === '/notifications') {
            e.preventDefault();
            navigate('/');
        }
    };

    const toggleNotifications = () => {
        setIsNotificationsOpen(!isNotificationsOpen);
    };

    const deleteNotification = (e, id) => {
        e.stopPropagation();
        
        try {
            setIsDeleting(id);
            // Simulate API delay/interaction
            setTimeout(() => {
                setNotifications(prev => prev.filter(n => n.id !== id));
                setIsDeleting(null);
            }, 300); // Wait for animation
        } catch (error) {
            console.error("Failed to delete notification:", error);
            setIsDeleting(null);
        }
    };

    const navItems = [
        { label: 'Home', path: '/', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
        )},
        { label: 'Esplora', path: '/explore', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
        )},
        { label: 'Messaggi', path: '/messages', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
        )},
        { label: 'Preferiti', path: '/bookmarks', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
        )},
        { label: 'Liste', path: '/lists', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
        )},

        { label: 'Impostazioni', path: '/settings', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
        )},
    ];

    if (!currentUser) {
        return (
            <div className="flex flex-col gap-4">
                <nav className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-2 flex flex-col gap-1 border border-[var(--border-subtle)]">
                    <Link to="/" className={`flex items-center gap-3 px-4 py-3 rounded-[var(--radius-md)] transition-all ${isActive('/') ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'}`}>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                        </svg>
                        <span className="font-medium hidden lg:block">Home</span>
                    </Link>
                    <Link to="/login" className="flex items-center gap-3 px-4 py-3 rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-all">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                        </svg>
                        <span className="font-medium hidden lg:block">Accedi</span>
                    </Link>
                </nav>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <nav className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-2 flex flex-col gap-1 border border-[var(--border-subtle)]">
                {navItems.map((item) => (
                    <Link
                        key={item.path}
                        to={item.path}
                        onClick={(e) => handleNavigation(e, item.path)}
                        className={`flex items-center gap-3 px-4 py-3 rounded-[var(--radius-md)] transition-all ${
                            isActive(item.path)
                                ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)]'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                    >
                        <div className={`flex-shrink-0 ${isActive(item.path) ? 'text-[var(--text-on-accent)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'}`}>
                            {React.isValidElement(item.icon) && item.icon.type === 'div' 
                                ? item.icon 
                                : React.cloneElement(item.icon, { className: 'w-5 h-5' })
                            }
                        </div>
                        <span className="font-medium hidden lg:block">{item.label}</span>
                    </Link>
                ))}
            </nav>




        </div>
    );
};

export default LeftSidebar;
