import React from 'react';
import { Link } from 'react-router-dom';

const UserListModal = ({ isOpen, onClose, title, users, loading }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[80vh]">
                <div className="flex justify-between items-center p-4 border-b">
                    <h2 className="text-lg font-bold text-gray-900">{title}</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                
                <div className="overflow-y-auto p-4 flex-1">
                    {loading ? (
                        <div className="flex justify-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                        </div>
                    ) : users.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                            <p>Nessun utente trovato.</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {users.map(user => (
                                <div key={user._id} className="flex items-center justify-between hover:bg-gray-50 p-2 rounded-lg transition-colors -mx-2">
                                    <Link to={`/profile/${user.username}`} onClick={onClose} className="flex items-center space-x-3 flex-1 group">
                                        <div className="h-10 w-10 rounded-full bg-gray-200 overflow-hidden border border-gray-200 flex-shrink-0">
                                            {user.profileImage ? (
                                                <img src={user.profileImage} alt={user.username} className="h-full w-full object-cover" />
                                            ) : (
                                                <div className="h-full w-full flex items-center justify-center bg-gray-200 text-gray-500 text-xs font-bold uppercase">
                                                    {user.username?.[0] || 'U'}
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                                                {user.username}
                                            </p>
                                            {user.name && (
                                                <p className="text-xs text-gray-500">{user.name}</p>
                                            )}
                                        </div>
                                    </Link>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UserListModal;