import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import useCurrentUser from '../../hooks/useCurrentUser';

const LeftSidebar = () => {
    const { currentUser } = useCurrentUser();
    const location = useLocation();

    const isActive = (path) => location.pathname === path;

    const navItems = [
        { label: 'Home', path: '/', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
        )},
        { label: 'Cerca', path: '/search', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
        )},
        { label: 'Profilo', path: currentUser ? `/profile/${currentUser.username}` : '/login', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
        )},
        { label: 'Impostazioni', path: '/settings', icon: (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
        )},
    ];

    // Layout alternativo per utenti non loggati (Guest)
    if (!currentUser) {
        return (
            <div className="h-full flex flex-col justify-between">
                <div className="px-2 xl:px-4 mb-8 flex justify-center xl:justify-start">
                    <Link to="/" className="text-3xl font-bold text-blue-600">
                        <span className="hidden xl:inline">VYBE</span>
                        <span className="xl:hidden">V</span>
                    </Link>
                </div>

                <nav className="space-y-2 flex-1">
                    <Link to="/" className={`flex items-center justify-center xl:justify-start space-x-0 xl:space-x-4 px-3 py-3 rounded-full transition-colors ${isActive('/') ? 'bg-blue-50 text-blue-600 font-bold' : 'text-gray-700 hover:bg-gray-100'}`}>
                        <div className="flex-shrink-0">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                            </svg>
                        </div>
                        <span className="hidden xl:block text-xl">Esplora</span>
                    </Link>
                    <Link to="/login" className="flex items-center justify-center xl:justify-start space-x-0 xl:space-x-4 px-3 py-3 rounded-full text-gray-700 hover:bg-gray-100 hover:text-gray-900 transition-colors">
                        <div className="flex-shrink-0">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                            </svg>
                        </div>
                        <span className="hidden xl:block text-xl">Accedi</span>
                    </Link>
                </nav>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col justify-between">
            <div className="px-2 xl:px-4 mb-8 flex justify-center xl:justify-start">
                <Link to="/" className="text-3xl font-bold text-blue-600">
                    <span className="hidden xl:inline">VYBE</span>
                    <span className="xl:hidden">V</span>
                </Link>
            </div>

            <nav className="space-y-2 flex-1">
                {navItems.map((item) => (
                    <Link
                        key={item.path}
                        to={item.path}
                        className={`flex items-center justify-center xl:justify-start space-x-0 xl:space-x-4 px-3 py-3 rounded-full transition-colors ${
                            isActive(item.path)
                                ? 'bg-blue-50 text-blue-600 font-bold'
                                : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                        }`}
                    >
                        <div className="flex-shrink-0">
                            {item.icon}
                        </div>
                        <span className="hidden xl:block text-xl">{item.label}</span>
                    </Link>
                ))}
            </nav>

            <div className="mt-auto pt-6 border-t border-gray-100">
                <div className="flex items-center justify-center xl:justify-start space-x-0 xl:space-x-3 px-2 xl:px-4 py-3 hover:bg-gray-50 rounded-full cursor-pointer transition">
                    <div className="h-10 w-10 rounded-full bg-gray-200 overflow-hidden flex-shrink-0">
                        {currentUser.profileImage ? (
                            <img src={currentUser.profileImage} alt={currentUser.username} className="h-full w-full object-cover" />
                        ) : (
                            <div className="h-full w-full flex items-center justify-center bg-gray-300 text-gray-500 font-bold uppercase">
                                {currentUser.username?.[0]}
                            </div>
                        )}
                    </div>
                    <div className="hidden xl:block overflow-hidden">
                        <p className="text-sm font-bold text-gray-900 truncate">{currentUser.name || currentUser.username}</p>
                        <p className="text-xs text-gray-500 truncate">@{currentUser.username}</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LeftSidebar;