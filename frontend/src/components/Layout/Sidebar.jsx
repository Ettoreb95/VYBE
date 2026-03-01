import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logoutUser } from '../../redux/userSlice';
import styles from './Sidebar.module.css';
import { 
  HomeIcon, 
  PostIcon, 
  SearchIcon, 
  ProfileIcon, 
  NetIcon, 
  CommunityIcon, 
  BookmarksIcon, 
  TopicsIcon, 
  SettingsIcon 
} from '../icons/VybeIcons';
import logo from '../../assets/vybe_logo_512.png';

const Sidebar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentUser, onlineUsers } = useSelector((state) => state.user);

  const navItems = [
    { name: 'Home', path: '/', icon: HomeIcon },
    { name: 'Feed', path: '/feed', icon: PostIcon },
    { name: 'Cerca', path: '/search', icon: SearchIcon },
    { name: 'Profilo', path: currentUser ? `/profile/${currentUser.username}` : '/login', icon: ProfileIcon },
    { name: 'Net', path: '/net', icon: NetIcon },
    { name: 'Community', path: '/community', icon: CommunityIcon },
    { name: 'Bookmarks', path: '/bookmarks', icon: BookmarksIcon },
    { name: 'Topics', path: '/topics', icon: TopicsIcon },
    { name: 'Settings', path: '/settings', icon: SettingsIcon },
  ];

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/login');
  };

  return (
    <aside className={`${styles.sidebar} sticky top-[90px] z-30 self-start overflow-y-auto w-[60px] lg:w-[240px] transition-all duration-300`}>
      <nav className="p-3 flex flex-col gap-1 bg-[var(--bg-surface)] rounded-lg shadow-card h-full">
        {/* Logo - visible on mobile mostly or top of nav */}
        <div className="flex items-center justify-center lg:justify-start lg:px-3 mb-4">
            <img src={logo} alt="Vybe Logo" className="w-8 h-8 object-contain" />
            <span className="hidden lg:block ml-2 font-bold text-[var(--text-primary)] text-lg">VYBE</span>
        </div>

        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) => `
              group flex items-center gap-3 px-3 py-2.5 rounded-lg 
              text-[var(--text-secondary)] text-[14px] font-medium 
              transition-all duration-200 ease-out
              hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] hover:translate-x-0.5
              ${isActive ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold' : ''}
              justify-center lg:justify-start
            `}
          >
            <item.icon 
              size={20} 
              className="opacity-80 transition-opacity duration-200 group-hover:opacity-100 group-[.active]:opacity-100 shrink-0" 
            />
            <span className="hidden lg:block whitespace-nowrap">{item.name}</span>
          </NavLink>
        ))}

        {/* Online Users Section */}
        {onlineUsers && onlineUsers.length > 0 && (
          <div className="mt-6 border-t border-[var(--border-subtle)] pt-4 hidden lg:block">
            <h3 className="px-3 text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">
              Online Users
            </h3>
            <div className="flex flex-col gap-1">
              {onlineUsers.map((user) => (
                <div key={user.id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer">
                  <div className="relative">
                    <img 
                      src={user.profileImage || `https://ui-avatars.com/api/?name=${user.username}&background=random`} 
                      alt={user.username}
                      className="w-6 h-6 rounded-full object-cover" 
                    />
                    <span className="absolute bottom-0 right-0 w-2 h-2 bg-green-500 border border-[var(--bg-surface)] rounded-full"></span>
                  </div>
                  <span className="text-[13px] text-[var(--text-secondary)] truncate">{user.username}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Logout Button */}
        <div className="mt-auto pt-4 border-t border-[var(--border-subtle)]">
           <button 
             onClick={handleLogout}
             className="w-full group flex items-center gap-3 px-3 py-2.5 rounded-lg 
              text-[var(--text-secondary)] text-[14px] font-medium 
              transition-all duration-200 ease-out
              hover:bg-red-500/10 hover:text-red-500 hover:translate-x-0.5
              justify-center lg:justify-start"
           >
             {/* Using a simple logout icon logic or repurposing one, but creating SVG inline for logout to be safe if not in VybeIcons */}
             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 opacity-80 transition-opacity duration-200 group-hover:opacity-100 shrink-0">
               <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
               <polyline points="16 17 21 12 16 7" />
               <line x1="21" y1="12" x2="9" y2="12" />
             </svg>
             <span className="hidden lg:block">Logout</span>
           </button>
        </div>
      </nav>
    </aside>
  );
};

export default Sidebar;
