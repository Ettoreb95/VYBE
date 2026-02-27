import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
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
    <nav className="bg-white shadow-sm mb-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <Link to="/" className="text-xl font-bold text-blue-600">VYBE</Link>
            </div>
            <div className="hidden sm:ml-6 sm:flex sm:space-x-8">
              <Link 
                to="/" 
                className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${isActive('/') ? 'border-blue-500 text-gray-900' : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'}`}
              >
                Home
              </Link>
              {currentUser && (
                <Link 
                    to="/profile" 
                    className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${isActive('/profile') ? 'border-blue-500 text-gray-900' : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'}`}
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
                        className="w-48 pl-3 pr-3 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </form>
            )}
            {currentUser ? (
              <div className="flex items-center space-x-4">
                <span className="text-sm text-gray-700 hidden sm:block">Welcome, {currentUser.username}</span>
                <Link to="/profile">
                    <div className="h-8 w-8 rounded-full bg-gray-200 overflow-hidden cursor-pointer hover:ring-2 hover:ring-blue-500 transition">
                    {currentUser.profileImage ? (
                        <img src={currentUser.profileImage} alt={currentUser.username} className="h-full w-full object-cover" />
                    ) : (
                        <span className="flex items-center justify-center h-full w-full text-xs text-gray-500 font-bold uppercase">{currentUser.username?.[0] || 'U'}</span>
                    )}
                    </div>
                </Link>
                <button 
                    onClick={handleLogout}
                    className="ml-4 text-sm font-medium text-gray-500 hover:text-gray-900"
                >
                    Logout
                </button>
              </div>
            ) : (
              <Link to="/login" className="text-sm font-medium text-blue-600 hover:text-blue-500">Log in</Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
