import React from 'react';
import useCurrentUser from '../../hooks/useCurrentUser';

const RightSidebar = ({ onlineUsers = [] }) => {
    const { currentUser } = useCurrentUser();

    if (!currentUser) {
        return (
            <div className="space-y-6">
                <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-4 border border-[var(--border-subtle)]">
                    <h3 className="font-bold text-xl text-[var(--text-primary)] mb-2">Novità su VYBE?</h3>
                    <p className="text-sm text-[var(--text-secondary)] mb-4">Iscriviti ora per ottenere la tua timeline personalizzata!</p>
                    <div className="space-y-3">
                        <a href="/signup" className="block w-full text-center py-2 px-4 rounded-[var(--radius-full)] bg-[var(--accent)] text-[var(--text-on-accent)] font-bold hover:bg-[var(--accent-hover)] transition shadow-[var(--shadow-sm)]">
                            Iscriviti
                        </a>
                        <a href="/login" className="block w-full text-center py-2 px-4 rounded-[var(--radius-full)] border border-[var(--border-medium)] text-[var(--accent)] font-bold hover:bg-[var(--bg-hover)] transition">
                            Accedi
                        </a>
                    </div>
                </div>
                
                <div className="text-xs text-[var(--text-muted)] px-2">
                    <p>© 2024 VYBE Inc.</p>
                    <div className="flex space-x-2 mt-1">
                        <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">Privacy</span>
                        <span>·</span>
                        <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">Termini</span>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Search Placeholder (if not in navbar) or Trending */}
            {onlineUsers.length > 0 && (
                <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-4 border border-[var(--border-subtle)]">
                    <h3 className="font-bold text-[var(--text-primary)] mb-4 flex items-center">
                        <span className="w-2 h-2 bg-[var(--success)] rounded-full mr-2 animate-pulse shadow-[0_0_8px_var(--success-glow)]"></span>
                        Online ora
                    </h3>
                    <div className="space-y-3">
                        {onlineUsers.map((user) => (
                            <div key={user._id} className="flex items-center space-x-3 cursor-pointer hover:bg-[var(--bg-hover)] -mx-2 px-2 py-2 rounded-[var(--radius-md)] transition-colors group">
                                <div className="relative">
                                    <div className="h-10 w-10 rounded-[var(--radius-full)] bg-[var(--bg-base)] overflow-hidden border border-[var(--border-subtle)]">
                                        {user.profilePicture ? (
                                            <img src={user.profilePicture} alt={user.username} className="h-full w-full object-cover" />
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center text-[var(--text-muted)] font-bold bg-[var(--bg-base)]">
                                                {user.username?.[0]?.toUpperCase()}
                                            </div>
                                        )}
                                    </div>
                                    <span className="absolute bottom-0 right-0 block h-3 w-3 rounded-full bg-[var(--success)] ring-2 ring-[var(--bg-surface)]"></span>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
                                        {user.username}
                                    </p>
                                    <p className="text-xs text-[var(--text-secondary)] truncate">
                                        {user.bio || "Disponibile"}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-4 border border-[var(--border-subtle)]">
                <h3 className="font-bold text-[var(--text-primary)] mb-4">Tendenze per te</h3>
                <div className="space-y-4">
                    <div className="cursor-pointer hover:bg-[var(--bg-hover)] -mx-4 px-4 py-2 transition">
                        <p className="text-xs text-[var(--text-muted)]">Tecnologia · Trending</p>
                        <p className="font-semibold text-[var(--text-primary)]">#ReactJS</p>
                        <p className="text-xs text-[var(--text-secondary)]">12.5K post</p>
                    </div>
                    <div className="cursor-pointer hover:bg-[var(--bg-hover)] -mx-4 px-4 py-2 transition">
                        <p className="text-xs text-[var(--text-muted)]">Design · Trending</p>
                        <p className="font-semibold text-[var(--text-primary)]">#UIUX</p>
                        <p className="text-xs text-[var(--text-secondary)]">8.2K post</p>
                    </div>
                    <div className="cursor-pointer hover:bg-[var(--bg-hover)] -mx-4 px-4 py-2 transition">
                        <p className="text-xs text-[var(--text-muted)]">Sviluppo · Trending</p>
                        <p className="font-semibold text-[var(--text-primary)]">#WebDev</p>
                        <p className="text-xs text-[var(--text-secondary)]">5.1K post</p>
                    </div>
                </div>
            </div>

            <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-4 border border-[var(--border-subtle)]">
                <h3 className="font-bold text-[var(--text-primary)] mb-4">Chi seguire</h3>
                {/* Placeholder for suggestions */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <div className="h-8 w-8 rounded-[var(--radius-full)] bg-[var(--bg-base)]"></div>
                            <div>
                                <p className="text-sm font-semibold text-[var(--text-primary)]">Mario Rossi</p>
                                <p className="text-xs text-[var(--text-muted)]">@mariorossi</p>
                            </div>
                        </div>
                        <button className="text-xs font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline">Segui</button>
                    </div>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <div className="h-8 w-8 rounded-[var(--radius-full)] bg-[var(--bg-base)]"></div>
                            <div>
                                <p className="text-sm font-semibold text-[var(--text-primary)]">Luca Bianchi</p>
                                <p className="text-xs text-[var(--text-muted)]">@lucab</p>
                            </div>
                        </div>
                        <button className="text-xs font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline">Segui</button>
                    </div>
                </div>
            </div>
            
            <div className="text-xs text-[var(--text-muted)] px-2">
                <p>© 2024 VYBE Inc.</p>
                <div className="flex space-x-2 mt-1">
                    <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">Privacy</span>
                    <span>·</span>
                    <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">Termini</span>
                    <span>·</span>
                    <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">Cookie</span>
                </div>
            </div>
        </div>
    );
};

export default RightSidebar;
