import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { createComment, getComments } from '../../api/commentApi';
import { useSelector, useDispatch } from 'react-redux';
import { toggleLike } from '../../redux/postSlice';
import CommentItem from './CommentItem';

const PostItem = ({ post }) => {
    const { author, content, mediaUrl, mediaType, createdAt, likes, topic, _id, title } = post; // Added title
    const { currentUser } = useSelector((state) => state.user);
    const dispatch = useDispatch();
    
    const [showComments, setShowComments] = useState(false);
    const [comments, setComments] = useState(post.comments || []);
    const [commentContent, setCommentContent] = useState('');
    const [commentCategory, setCommentCategory] = useState('integrazione');
    const [loadingComments, setLoadingComments] = useState(false);
    const [submitError, setSubmitError] = useState(null);

    // Initial simple likes check for post
    const isLiked = currentUser && likes.some(user => user._id === currentUser._id || user === currentUser._id);

    const categories = [
        { id: 'integrazione', label: '🔍 Integrazione' },
        { id: 'visione', label: '⚖️ Visione' },
        { id: 'domanda', label: '❓ Domanda' },
        { id: 'fonte', label: '📎 Fonte' },
    ];
    
    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return new Intl.DateTimeFormat('it-IT', { 
            day: 'numeric', 
            month: 'short', 
            hour: '2-digit', 
            minute: '2-digit' 
        }).format(date);
    };

    const handleLike = () => {
        if (currentUser) {
            dispatch(toggleLike(_id));
        }
    };

    const handleToggleComments = async () => {
        if (!showComments) {
            setLoadingComments(true);
            try {
                // Fetch comments with default pagination (limit 10)
                const data = await getComments(_id);
                setComments(data.comments);
            } catch (error) {
                console.error("Failed to fetch comments", error);
            } finally {
                setLoadingComments(false);
            }
        }
        setShowComments(!showComments);
    };

    const handleSubmitComment = async (e) => {
        e.preventDefault();
        if (!commentContent.trim()) return;

        setSubmitError(null);
        try {
            const data = await createComment({
                content: commentContent,
                postId: _id,
                category: commentCategory
            });
            
            setComments([data.comment, ...comments]);
            setCommentContent('');
            setCommentCategory('integrazione');
            setShowComments(true); // Ensure comments are shown
        } catch (error) {
            setSubmitError(error.response?.data?.message || "Errore nell'invio del commento");
        }
    };

    const handleDeleteComment = (commentId) => {
        setComments(comments.filter(c => c._id !== commentId));
    };

    const handleUpdateComment = (updatedComment) => {
        setComments(comments.map(c => c._id === updatedComment._id ? updatedComment : c));
    };

    // Minimal Card Style Implementation
    return (
        <article className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)] flex flex-col h-full overflow-hidden transition-shadow duration-300 hover:shadow-md group">
            {/* Media Section (Top) */}
            {mediaUrl && (
                <div className="relative overflow-hidden bg-[var(--bg-base)] border-b border-[var(--border-subtle)]">
                    {mediaType === 'video' ? (
                        <video controls className="w-full max-h-[500px] object-contain bg-black">
                            <source src={mediaUrl} type="video/mp4" />
                            Your browser does not support the video tag.
                        </video>
                    ) : (
                        <img 
                            src={mediaUrl} 
                            alt="Post media" 
                            className="w-full h-auto max-h-[500px] object-cover" 
                        />
                    )}
                    {topic && topic !== 'general' && (
                        <span className="absolute top-3 right-3 bg-[var(--bg-elevated)]/90 backdrop-blur-sm px-2.5 py-1 rounded-[var(--radius-full)] text-xs font-medium text-[var(--text-secondary)] shadow-sm border border-[var(--border-subtle)]">
                            {topic}
                        </span>
                    )}
                </div>
            )}

            {/* Header (Author) */}
            <div className="px-4 pt-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <Link to={`/profile/${author.username}`} className="flex-shrink-0 relative group/avatar focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] rounded-full">
                        <div className="h-10 w-10 rounded-full border border-[var(--border-medium)] bg-[var(--bg-elevated)] overflow-hidden">
                            {author.profileImage ? (
                                <img src={author.profileImage} alt={author.username} className="h-full w-full object-cover" />
                            ) : (
                                <div className="flex items-center justify-center h-full w-full text-xs font-bold text-[var(--text-secondary)]">
                                    {author.username?.[0]?.toUpperCase() || 'U'}
                                </div>
                            )}
                        </div>
                    </Link>
                    <div className="flex flex-col leading-tight">
                        <Link to={`/profile/${author.username}`} className="text-sm font-bold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors focus:outline-none focus:underline">
                            {author.username}
                        </Link>
                        <span className="text-xs text-[var(--text-muted)]">
                            {formatDate(createdAt)}
                        </span>
                    </div>
                </div>
            </div>

            {/* Content Body */}
            <div className="px-4 py-3 flex-1">
                {title && (
                    <h3 className="font-bold text-[var(--text-lg)] text-[var(--text-primary)] mb-2 leading-snug line-clamp-2">
                        {title}
                    </h3>
                )}
                <p className={`text-[var(--text-base)] text-[var(--text-secondary)] leading-relaxed ${mediaUrl ? 'line-clamp-3' : 'line-clamp-6'}`}>
                    {content}
                </p>
            </div>

            {/* Actions Footer */}
            <div className="mt-auto px-4 py-3 flex items-center justify-between border-t border-[var(--border-subtle)]">
                <div className="flex gap-2">
                    <button 
                        onClick={handleLike}
                        aria-label={isLiked ? "Rimuovi mi piace" : "Metti mi piace"}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-full)] text-xs font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] ${
                            isLiked 
                                ? 'bg-[var(--accent-soft)] text-[var(--accent)]' 
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isLiked ? 'fill-current' : 'fill-none'}`} viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                        </svg>
                        <span>{likes?.length || 0}</span>
                    </button>
                    
                    <button 
                        onClick={handleToggleComments}
                        aria-label={showComments ? "Nascondi commenti" : "Mostra commenti"}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-full)] text-xs font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] ${
                            showComments
                                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <span>{comments.length}</span>
                    </button>
                </div>

                <button 
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1.5 rounded-full hover:bg-[var(--bg-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
                    aria-label="Opzioni post"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                </button>
            </div>

            {/* Comments Section */}
            {showComments && (
                <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/50 p-4">
                    {/* Comment Form */}
                    {currentUser && (
                        <form onSubmit={handleSubmitComment} className="mb-4">
                            <div className="flex flex-col gap-3">
                                <div className="flex gap-2 items-center">
                                    <div className="relative">
                                        <select 
                                            value={commentCategory}
                                            onChange={(e) => setCommentCategory(e.target.value)}
                                            aria-label="Categoria commento"
                                            className="appearance-none text-xs bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] py-1.5 pl-2.5 pr-8 focus:outline-none focus:border-[var(--accent-soft)] focus:ring-1 focus:ring-[var(--accent-soft)] cursor-pointer"
                                        >
                                            {categories.map(c => (
                                                <option key={c.id} value={c.id}>{c.label}</option>
                                            ))}
                                        </select>
                                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[var(--text-muted)]">
                                            <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </div>
                                    </div>
                                    <span className="text-[10px] text-[var(--text-muted)] ml-auto">
                                        {commentContent.length}/500
                                    </span>
                                </div>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={commentContent}
                                        onChange={(e) => setCommentContent(e.target.value)}
                                        placeholder="Scrivi un commento..."
                                        className="flex-1 text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-muted)] rounded-[var(--radius-full)] px-4 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent-soft)] transition-all"
                                    />
                                    <button 
                                        type="submit" 
                                        disabled={!commentContent.trim()}
                                        aria-label="Invia commento"
                                        className="p-2 bg-[var(--accent)] text-white rounded-full hover:bg-[var(--accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed shadow-[var(--shadow-sm)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:ring-offset-2 focus:ring-offset-[var(--bg-base)]"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                            {submitError && (
                                <p className="text-xs text-[var(--accent)] mt-2 ml-1 flex items-center gap-1">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                    </svg>
                                    {submitError}
                                </p>
                            )}
                        </form>
                    )}

                    {/* Comments List */}
                    {loadingComments ? (
                        <div className="flex justify-center py-4">
                            <div className="animate-spin rounded-full h-5 w-5 border-2 border-[var(--border-subtle)] border-t-[var(--accent)]"></div>
                        </div>
                    ) : (
                        <div className="space-y-3 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
                            {comments.length === 0 ? (
                                <p className="text-xs text-[var(--text-muted)] text-center py-4">Nessun commento ancora.</p>
                            ) : (
                                comments.map(comment => (
                                    <CommentItem 
                                        key={comment._id} 
                                        comment={comment} 
                                        currentUser={currentUser}
                                        onDelete={handleDeleteComment}
                                        onUpdate={handleUpdateComment}
                                    />
                                ))
                            )}
                        </div>
                    )}
                </div>
            )}
        </article>
    );
};

export default PostItem;
