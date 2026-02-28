import React from 'react';
import useCurrentUser from '../../hooks/useCurrentUser';

const RightSidebar = ({ onlineUsers = [] }) => {
    const { currentUser } = useCurrentUser();

    if (!currentUser) {
        return (
            <div className="space-y-6">
                <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100">
                    <h3 className="font-bold text-xl text-gray-900 mb-2">Novità su VYBE?</h3>
                    <p className="text-sm text-gray-500 mb-4">Iscriviti ora per ottenere la tua timeline personalizzata!</p>
                    <div className="space-y-3">
                        <a href="/signup" className="block w-full text-center py-2 px-4 rounded-full bg-blue-600 text-white font-bold hover:bg-blue-700 transition">
                            Iscriviti
                        </a>
                        <a href="/login" className="block w-full text-center py-2 px-4 rounded-full border border-gray-300 text-blue-600 font-bold hover:bg-gray-50 transition">
                            Accedi
                        </a>
                    </div>
                </div>
                
                <div className="text-xs text-gray-400 px-2">
                    <p>© 2024 VYBE Inc.</p>
                    <div className="flex space-x-2 mt-1">
                        <span className="hover:underline cursor-pointer">Privacy</span>
                        <span>·</span>
                        <span className="hover:underline cursor-pointer">Termini</span>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Search Placeholder (if not in navbar) or Trending */}
            {onlineUsers.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100">
                    <h3 className="font-bold text-gray-900 mb-4 flex items-center">
                        <span className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></span>
                        Online ora
                    </h3>
                    <div className="space-y-3">
                        {onlineUsers.map((user) => (
                            <div key={user._id} className="flex items-center space-x-3 cursor-pointer hover:bg-gray-50 -mx-2 px-2 py-2 rounded-lg transition-colors group">
                                <div className="relative">
                                    <div className="h-10 w-10 rounded-full bg-gray-200 overflow-hidden border border-gray-100">
                                        {user.profilePicture ? (
                                            <img src={user.profilePicture} alt={user.username} className="h-full w-full object-cover" />
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center text-gray-400 font-bold bg-gray-100">
                                                {user.username?.[0]?.toUpperCase()}
                                            </div>
                                        )}
                                    </div>
                                    <span className="absolute bottom-0 right-0 block h-3 w-3 rounded-full bg-green-500 ring-2 ring-white"></span>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                                        {user.username}
                                    </p>
                                    <p className="text-xs text-gray-500 truncate">
                                        {user.bio || "Disponibile"}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="bg-white rounded-xl shadow-sm p-4">
                <h3 className="font-bold text-gray-900 mb-4">Tendenze per te</h3>
                <div className="space-y-4">
                    <div className="cursor-pointer hover:bg-gray-50 -mx-4 px-4 py-2 transition">
                        <p className="text-xs text-gray-500">Tecnologia · Trending</p>
                        <p className="font-semibold text-gray-900">#ReactJS</p>
                        <p className="text-xs text-gray-500">12.5K post</p>
                    </div>
                    <div className="cursor-pointer hover:bg-gray-50 -mx-4 px-4 py-2 transition">
                        <p className="text-xs text-gray-500">Design · Trending</p>
                        <p className="font-semibold text-gray-900">#UIUX</p>
                        <p className="text-xs text-gray-500">8.2K post</p>
                    </div>
                    <div className="cursor-pointer hover:bg-gray-50 -mx-4 px-4 py-2 transition">
                        <p className="text-xs text-gray-500">Sviluppo · Trending</p>
                        <p className="font-semibold text-gray-900">#WebDev</p>
                        <p className="text-xs text-gray-500">5.1K post</p>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-4">
                <h3 className="font-bold text-gray-900 mb-4">Chi seguire</h3>
                {/* Placeholder for suggestions */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <div className="h-8 w-8 rounded-full bg-gray-200"></div>
                            <div>
                                <p className="text-sm font-semibold">Mario Rossi</p>
                                <p className="text-xs text-gray-500">@mariorossi</p>
                            </div>
                        </div>
                        <button className="text-xs font-semibold text-blue-600 hover:text-blue-700">Segui</button>
                    </div>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <div className="h-8 w-8 rounded-full bg-gray-200"></div>
                            <div>
                                <p className="text-sm font-semibold">Luca Bianchi</p>
                                <p className="text-xs text-gray-500">@lucab</p>
                            </div>
                        </div>
                        <button className="text-xs font-semibold text-blue-600 hover:text-blue-700">Segui</button>
                    </div>
                </div>
            </div>
            
            <div className="text-xs text-gray-400 px-2">
                <p>© 2024 VYBE Inc.</p>
                <div className="flex space-x-2 mt-1">
                    <span className="hover:underline cursor-pointer">Privacy</span>
                    <span>·</span>
                    <span className="hover:underline cursor-pointer">Termini</span>
                    <span>·</span>
                    <span className="hover:underline cursor-pointer">Cookie</span>
                </div>
            </div>
        </div>
    );
};

export default RightSidebar;