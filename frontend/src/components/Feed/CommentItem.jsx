import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteComment, editComment, likeComment } from '../../api/commentApi';

const CommentItem = ({ comment, currentUser, onDelete, onUpdate }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editContent, setEditContent] = useState(comment.content);
    const [likes, setLikes] = useState(comment.likes || []);
    const [isLiked, setIsLiked] = useState(currentUser && comment.likes?.includes(currentUser._id));
    const [likesCount, setLikesCount] = useState(comment.likes?.length || 0);
    const [isSubmitting, setIsSubmitting] = useState(false);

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
            setLikes(data.likes);
            setLikesCount(data.likesCount);
            setIsLiked(data.likes.includes(currentUser._id));
        } catch (error) {
            setIsLiked(previouslyLiked);
            setLikesCount(previousCount);
            console.error("Failed to like comment", error);
        }
    };

    const handleDelete = async () => {
        if (window.confirm("Sei sicuro di voler eliminare questo commento?")) {
            try {
                await deleteComment(comment._id);
                onDelete(comment._id);
            } catch (error) {
                console.error("Failed to delete comment", error);
                alert("Errore durante l'eliminazione del commento");
            }
        }
    };

    const handleEditSubmit = async () => {
        if (!editContent.trim()) return;
        
        setIsSubmitting(true);
        try {
            const data = await editComment(comment._id, editContent);
            onUpdate(data.comment);
            setIsEditing(false);
        } catch (error) {
            console.error("Failed to edit comment", error);
            alert("Errore durante la modifica del commento");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 group hover:border-primary/20 transition-colors">
            <div className="flex gap-3">
                <Link to={`/profile/${comment.author?.username}`} className="flex-shrink-0">
                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary-light to-primary p-[1.5px]">
                        <div className="h-full w-full rounded-full bg-white overflow-hidden">
                            {comment.author?.profileImage ? (
                                <img src={comment.author.profileImage} alt={comment.author.username} className="h-full w-full object-cover" />
                            ) : (
                                <div className="flex items-center justify-center h-full w-full text-[10px] font-bold text-gray-500 bg-gray-50">
                                    {comment.author?.username?.[0]?.toUpperCase() || 'U'}
                                </div>
                            )}
                        </div>
                    </div>
                </Link>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                            <Link to={`/profile/${comment.author?.username}`} className="font-bold text-gray-900 text-sm hover:text-primary transition-colors">
                                {comment.author?.username || 'Utente Sconosciuto'}
                            </Link>
                            <span className="text-xs text-gray-400">•</span>
                            <span className="text-xs text-gray-400">{formatDate(comment.createdAt)}</span>
                            {comment.editedAt && (
                                <span className="text-[10px] text-gray-400 italic">(modificato)</span>
                            )}
                        </div>
                        
                        {isAuthor && !isEditing && (
                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                    onClick={() => setIsEditing(true)}
                                    className="text-xs text-gray-400 hover:text-primary font-medium"
                                >
                                    Modifica
                                </button>
                                <button 
                                    onClick={handleDelete}
                                    className="text-xs text-gray-400 hover:text-red-500 font-medium"
                                >
                                    Elimina
                                </button>
                            </div>
                        )}
                    </div>

                    {comment.category && (
                        <div className="inline-block px-2 py-0.5 rounded-full bg-primary/5 text-primary text-[10px] font-bold uppercase tracking-wider mb-2">
                            {comment.category}
                        </div>
                    )}

                    {isEditing ? (
                        <div className="mt-2">
                            <textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="w-full text-sm border-gray-200 rounded-lg focus:ring-primary/20 focus:border-primary p-3 min-h-[80px] resize-none bg-gray-50 focus:bg-white transition-colors"
                            />
                            <div className="flex justify-end gap-2 mt-2">
                                <button 
                                    onClick={() => setIsEditing(false)}
                                    className="px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
                                    disabled={isSubmitting}
                                >
                                    Annulla
                                </button>
                                <button 
                                    onClick={handleEditSubmit}
                                    className="px-3 py-1.5 text-xs font-bold bg-primary text-white rounded-full hover:bg-primary-hover shadow-sm transition-all"
                                    disabled={isSubmitting || !editContent.trim()}
                                >
                                    {isSubmitting ? 'Salvataggio...' : 'Salva'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{comment.content}</p>
                    )}

                    <div className="mt-3 flex items-center">
                        <button 
                            onClick={handleLike}
                            className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${
                                isLiked 
                                    ? 'text-red-500' 
                                    : 'text-gray-400 hover:text-red-500'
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
