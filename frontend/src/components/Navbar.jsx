import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { logoutUser } from '../redux/userSlice';
import useCurrentUser from '../hooks/useCurrentUser';

const Navbar = () => {
  const { currentUser } = useCurrentUser();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState('');

  const isActive = (path) => location.pathname === path;

  const handleLogout = () => {
    dispatch(logoutUser()).then(() => {
        navigate('/login');
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchTerm)}`);
      setSearchTerm('');
    }
  };

  return (
    <nav className="bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] mb-6 sticky top-0 z-50 border-b border-[var(--border-subtle)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <Link to="/" className="text-xl font-bold text-[var(--accent)] tracking-tight">VYBE</Link>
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
                Home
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
                    Profile
                </Link>
              )}
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            {currentUser && (
                <form onSubmit={handleSearch} className="relative hidden md:block">
                    <input 
                        type="text" 
                        placeholder="Cerca utenti..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-48 pl-3 pr-3 py-1 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] focus:border-[var(--accent)] transition-all"
                    />
                </form>
            )}
            
            {currentUser ? (
              <div className="flex items-center space-x-4">
                <span className="text-sm text-[var(--text-secondary)] hidden sm:block">
                  Welcome, <span className="text-[var(--text-primary)] font-medium">{currentUser.username}</span>
                </span>
                
                <Link to="/profile" className="group">
                    <div className="h-8 w-8 rounded-full bg-[var(--bg-base)] overflow-hidden cursor-pointer border border-[var(--border-subtle)] group-hover:ring-2 group-hover:ring-[var(--accent)] transition-all">
                    {currentUser.profileImage ? (
                        <img src={currentUser.profileImage} alt={currentUser.username} className="h-full w-full object-cover" />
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
                    Logout
                </button>
              </div>
            ) : (
              <div className="flex space-x-4">
                <Link 
                  to="/login" 
                  className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Log in
                </Link>
                <Link 
                  to="/signup" 
                  className="text-sm font-medium text-[var(--accent)] hover:text-[var(--accent)]/80 transition-colors"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
