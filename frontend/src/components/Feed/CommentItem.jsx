import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteComment as deleteCommentApi, editComment as editCommentApi, likeComment } from '../../api/commentApi';
import PropTypes from 'prop-types';

const CommentItem = ({ comment, currentUser, onDelete, onUpdate }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editContent, setEditContent] = useState(comment.content);
    const [isLiked, setIsLiked] = useState(currentUser && comment.likes?.includes(currentUser._id));
    const [likesCount, setLikesCount] = useState(comment.likes?.length || 0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showConfirmDelete, setShowConfirmDelete] = useState(false);

    const isAuthor = currentUser && (comment.author._id === currentUser._id || comment.author === currentUser._id);

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return new Intl.DateTimeFormat('it-IT', { 
            day: 'numeric', 
            month: 'short', 
            hour: '2-digit', 
            minute: '2-digit' 
        }).format(date);
    };

    const handleLike = async () => {
        if (!currentUser) return;

        // Optimistic update
        const previouslyLiked = isLiked;
        const previousCount = likesCount;

        setIsLiked(!previouslyLiked);
        setLikesCount(previouslyLiked ? previousCount - 1 : previousCount + 1);

        try {
            const data = await likeComment(comment._id);
            setLikesCount(data.likesCount);
            setIsLiked(data.likes.includes(currentUser._id));
        } catch (error) {
            setIsLiked(previouslyLiked);
            setLikesCount(previousCount);
            console.error("Failed to like comment", error);
        }
    };

    const handleDelete = async () => {
        try {
            await deleteCommentApi(comment._id);
            onDelete(comment._id);
        } catch (error) {
            console.error("Failed to delete comment", error);
            // Fallback minimale per errore, ideale sarebbe un toast
        }
    };

    const handleEditSubmit = async () => {
        if (!editContent.trim()) return;
        
        setIsSubmitting(true);
        try {
            const data = await editCommentApi(comment._id, editContent);
            onUpdate(data.comment);
            setIsEditing(false);
        } catch (error) {
            console.error("Failed to edit comment", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="bg-[var(--bg-surface)] p-4 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)] group hover:border-[var(--accent-soft)] transition-colors">
            <div className="flex gap-3">
                <Link to={`/profile/${comment.author?.username}`} className="flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] rounded-full">
                    <div className="h-8 w-8 rounded-full border border-[var(--border-medium)] bg-[var(--bg-elevated)] p-[1px] overflow-hidden">
                        {comment.author?.profileImage ? (
                            <img src={comment.author.profileImage} alt={comment.author.username} className="h-full w-full rounded-full object-cover" />
                        ) : (
                            <div className="flex items-center justify-center h-full w-full text-[10px] font-bold text-[var(--text-secondary)] bg-[var(--bg-elevated)]">
                                {comment.author?.username?.[0]?.toUpperCase() || 'U'}
                            </div>
                        )}
                    </div>
                </Link>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                            <Link to={`/profile/${comment.author?.username}`} className="font-bold text-[var(--text-primary)] text-sm hover:text-[var(--accent)] transition-colors focus:outline-none focus:underline">
                                {comment.author?.username || 'Utente Sconosciuto'}
                            </Link>
                            <span className="text-xs text-[var(--text-muted)]">•</span>
                            <span className="text-xs text-[var(--text-muted)]">{formatDate(comment.createdAt)}</span>
                            {comment.editedAt && (
                                <span className="text-[10px] text-[var(--text-muted)] italic">(modificato)</span>
                            )}
                        </div>
                        
                        {isAuthor && !isEditing && !showConfirmDelete && (
                            <div className="flex gap-3 opacity-0 group-hover:opacity-100 transition-opacity focus-within:opacity-100">
                                <button 
                                    onClick={() => setIsEditing(true)}
                                    className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] font-medium transition-colors focus:outline-none focus:text-[var(--accent)]"
                                    aria-label="Modifica commento"
                                >
                                    Modifica
                                </button>
                                <button 
                                    onClick={() => setShowConfirmDelete(true)}
                                    className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] font-medium transition-colors focus:outline-none focus:text-[var(--accent)]"
                                    aria-label="Elimina commento"
                                >
                                    Elimina
                                </button>
                            </div>
                        )}
                    </div>

                    {comment.category && (
                        <div className="inline-block px-2 py-0.5 rounded-[var(--radius-full)] bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-bold uppercase tracking-wider mb-2 border border-[var(--accent-soft)]">
                            {comment.category}
                        </div>
                    )}

                    {isEditing ? (
                        <div className="mt-2">
                            <textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="w-full text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent-soft)] p-3 min-h-[80px] resize-none transition-all"
                            />
                            <div className="flex justify-end gap-2 mt-2">
                                <button 
                                    onClick={() => setIsEditing(false)}
                                    className="px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-[var(--radius-full)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
                                    disabled={isSubmitting}
                                >
                                    Annulla
                                </button>
                                <button 
                                    onClick={handleEditSubmit}
                                    className="px-3 py-1.5 text-xs font-bold bg-[var(--accent)] text-white rounded-[var(--radius-full)] hover:bg-[var(--accent-hover)] shadow-[var(--shadow-sm)] transition-all focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:ring-offset-2 focus:ring-offset-[var(--bg-surface)] disabled:opacity-50"
                                    disabled={isSubmitting || !editContent.trim()}
                                >
                                    {isSubmitting ? 'Salvataggio...' : 'Salva'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">{comment.content}</p>
                    )}

                    {/* Inline Delete Confirmation */}
                    {showConfirmDelete && (
                        <div className="mt-2 p-2 bg-[var(--bg-elevated)] rounded-[var(--radius-md)] border border-[var(--border-subtle)] flex items-center justify-between animate-fadeIn">
                            <span className="text-xs text-[var(--text-primary)] font-medium">Eliminare questo commento?</span>
                            <div className="flex gap-2">
                                <button 
                                    onClick={() => setShowConfirmDelete(false)}
                                    className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 py-1 rounded-[var(--radius-sm)] hover:bg-[var(--bg-hover)] transition-colors"
                                >
                                    Annulla
                                </button>
                                <button 
                                    onClick={handleDelete}
                                    className="text-xs text-[var(--accent)] hover:text-[var(--accent-hover)] px-2 py-1 rounded-[var(--radius-sm)] hover:bg-[var(--accent-soft)] font-bold transition-colors"
                                >
                                    Conferma
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="mt-3 flex items-center">
                        <button 
                            onClick={handleLike}
                            aria-label={isLiked ? "Rimuovi mi piace" : "Metti mi piace"}
                            className={`flex items-center gap-1.5 text-xs font-medium transition-colors focus:outline-none focus:text-[var(--accent)] ${
                                isLiked 
                                    ? 'text-[var(--accent)]' 
                                    : 'text-[var(--text-muted)] hover:text-[var(--accent)]'
                            }`}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isLiked ? 'fill-current' : 'fill-none'}`} viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                            </svg>
                            <span>{likesCount > 0 ? likesCount : ''}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CommentItem;

CommentItem.propTypes = {
  comment: PropTypes.object,
  currentUser: PropTypes.any,
  onDelete: PropTypes.func,
  onUpdate: PropTypes.func,
};
