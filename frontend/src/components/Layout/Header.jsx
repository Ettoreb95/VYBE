import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useCurrentUser from '../../hooks/useCurrentUser';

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
        <header className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100 h-[72px] shadow-sm transition-all duration-300">
            <div className="max-w-[1440px] mx-auto px-4 h-full flex items-center justify-between gap-4">
                {/* Logo Section */}
                <div className="flex-shrink-0">
                    <Link to="/" className="flex items-center gap-2 group">
                        <div className="relative h-10 w-10 overflow-hidden rounded-xl bg-primary flex items-center justify-center text-white font-bold text-2xl group-hover:scale-105 transition-transform duration-300">
                            V
                        </div>
                        <span className="text-2xl font-bold text-primary tracking-tight hidden sm:block font-serif group-hover:text-primary-hover transition-colors">
                            VYBE
                        </span>
                    </Link>
                </div>

                {/* Search Section */}
                <div className="flex-1 max-w-xl mx-4 hidden md:block">
                    <form onSubmit={handleSearch} className="relative group">
                        <label htmlFor="header-search" className="sr-only">Cerca in VYBE</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <svg className="h-5 w-5 text-gray-400 group-focus-within:text-primary transition-colors" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="11" cy="11" r="8"></circle>
                                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                                </svg>
                            </div>
                            <input
                                id="header-search"
                                type="search"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-full leading-5 bg-gray-50 text-gray-900 placeholder-gray-500 focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200 sm:text-sm shadow-inner"
                                placeholder="Cerca persone, post, argomenti..."
                            />
                        </div>
                    </form>
                </div>

                {/* Right Actions Section */}
                <div className="flex items-center gap-3">
                    {currentUser ? (
                        <>
                            <Link to="/notifications" className="p-2 text-gray-500 hover:text-primary hover:bg-primary/5 rounded-full transition-all relative">
                                <span className="sr-only">Notifiche</span>
                                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                </svg>
                                {/* Notification Badge */}
                                <span className="absolute top-1.5 right-1.5 block h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white"></span>
                            </Link>

                            <Link to={`/profile/${currentUser.username}`} className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-full hover:bg-gray-50 transition-colors border border-transparent hover:border-gray-100">
                                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary-light to-primary p-[2px]">
                                    <div className="h-full w-full rounded-full bg-white overflow-hidden">
                                        {currentUser.profileImage ? (
                                            <img src={currentUser.profileImage} alt={currentUser.username} className="h-full w-full object-cover" />
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center bg-gray-100 text-xs font-bold text-gray-500">
                                                {currentUser.username?.[0]?.toUpperCase() || 'U'}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </Link>
                        </>
                    ) : (
                        <div className="flex items-center gap-2">
                            <Link to="/login" className="text-sm font-medium text-gray-700 hover:text-primary px-3 py-2 transition-colors">
                                Accedi
                            </Link>
                            <Link to="/signup" className="text-sm font-medium bg-primary text-white px-4 py-2 rounded-full hover:bg-primary-hover shadow-sm hover:shadow-md transition-all">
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
