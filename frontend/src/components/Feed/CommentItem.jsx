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
            // Sync with server response if needed, but usually optimistic is enough
            setLikes(data.likes);
            setLikesCount(data.likesCount);
            setIsLiked(data.likes.includes(currentUser._id));
        } catch (error) {
            // Revert on error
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
        <div className="bg-white p-3 rounded shadow-sm border-l-4 border-blue-400">
            <div className="flex justify-between items-start mb-1">
                <div className="flex items-center gap-2">
                    <Link to={`/profile/${comment.author?.username}`}>
                        <div className="w-6 h-6 rounded-full bg-gray-200 overflow-hidden">
                            {comment.author?.profileImage ? (
                                <img src={comment.author.profileImage} alt={comment.author.username} className="w-full h-full object-cover" />
                            ) : (
                                <span className="flex items-center justify-center w-full h-full text-xs text-gray-600 font-bold">
                                    {comment.author?.username?.[0] || 'U'}
                                </span>
                            )}
                        </div>
                    </Link>
                    <Link to={`/profile/${comment.author?.username}`} className="font-bold text-gray-700 text-sm hover:underline">
                        {comment.author?.username || 'Utente Sconosciuto'}
                    </Link>
                </div>
                <div className="flex items-center gap-2">
                    {comment.editedAt && (
                        <span className="text-xs text-gray-400 italic">(modificato)</span>
                    )}
                    <span className="text-xs text-gray-400">{formatDate(comment.createdAt)}</span>
                    
                    {isAuthor && !isEditing && (
                        <div className="flex space-x-1 ml-2">
                            <button 
                                onClick={() => setIsEditing(true)}
                                className="text-xs text-blue-500 hover:text-blue-700"
                            >
                                Modifica
                            </button>
                            <button 
                                onClick={handleDelete}
                                className="text-xs text-red-500 hover:text-red-700"
                            >
                                Elimina
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <div className="text-xs font-semibold text-blue-700 mb-1 bg-blue-50 inline-block px-2 py-0.5 rounded">
                {comment.category}
            </div>

            {isEditing ? (
                <div className="mt-2">
                    <textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full text-sm border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 p-2 h-20 resize-none"
                    />
                    <div className="flex justify-end gap-2 mt-2">
                        <button 
                            onClick={() => setIsEditing(false)}
                            className="px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded"
                            disabled={isSubmitting}
                        >
                            Annulla
                        </button>
                        <button 
                            onClick={handleEditSubmit}
                            className="px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700"
                            disabled={isSubmitting || !editContent.trim()}
                        >
                            {isSubmitting ? 'Salvataggio...' : 'Salva'}
                        </button>
                    </div>
                </div>
            ) : (
                <p className="text-sm text-gray-800 mt-1 whitespace-pre-wrap">{comment.content}</p>
            )}

            <div className="mt-2 flex items-center">
                <button 
                    onClick={handleLike}
                    className={`flex items-center space-x-1 text-xs transition ${isLiked ? 'text-red-500' : 'text-gray-400 hover:text-red-500'}`}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isLiked ? 'fill-current' : 'fill-none'}`} viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                    <span>{likesCount}</span>
                </button>
            </div>
        </div>
    );
};

export default CommentItem;
