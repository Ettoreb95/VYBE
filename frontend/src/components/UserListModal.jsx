import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';

const UserListModal = ({ isOpen, onClose, title, users, loading }) => {
    // Lock body scroll when modal is open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            ></div>

            {/* Modal Panel */}
            <div className="relative bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] shadow-[var(--shadow-modal)] w-full max-w-md overflow-hidden flex flex-col max-h-[80vh] border border-[var(--border-subtle)] animate-scaleIn">
                {/* Header */}
                <div className="flex justify-between items-center p-4 border-b border-[var(--border-subtle)]">
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">{title}</h2>
                    <button 
                        onClick={onClose} 
                        className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-full transition-colors"
                        aria-label="Chiudi modale"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                
                {/* Content */}
                <div className="overflow-y-auto p-2 flex-1 custom-scrollbar">
                    {loading ? (
                        <div className="flex justify-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-2 border-[var(--border-subtle)] border-t-[var(--accent)]"></div>
                        </div>
                    ) : !users || users.length === 0 ? (
                        <div className="text-center py-8 text-[var(--text-muted)]">
                            <p>Nessun utente trovato.</p>
                        </div>
                    ) : (
                        <div className="space-y-1">
                            {users.map(user => (
                                <Link 
                                    key={user._id} 
                                    to={`/profile/${user.username}`} 
                                    onClick={onClose} 
                                    className="flex items-center gap-3 p-3 rounded-[var(--radius-md)] hover:bg-[var(--bg-hover)] transition-colors group"
                                >
                                    <div className="h-10 w-10 rounded-full border border-[var(--border-medium)] bg-[var(--bg-base)] p-[1px] overflow-hidden flex-shrink-0">
                                        {user.profileImage ? (
                                            <img src={user.profileImage} alt={user.username} className="h-full w-full rounded-full object-cover" />
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center bg-[var(--bg-base)] text-[var(--text-secondary)] text-xs font-bold uppercase">
                                                {user.username?.[0] || 'U'}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors truncate">
                                            {user.username}
                                        </p>
                                        {user.name && (
                                            <p className="text-xs text-[var(--text-secondary)] truncate">{user.name}</p>
                                        )}
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UserListModal;

UserListModal.propTypes = {
  isOpen: PropTypes.bool,
  loading: PropTypes.bool,
  onClose: PropTypes.func,
  title: PropTypes.string,
  users: PropTypes.array,
};
