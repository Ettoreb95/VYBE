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

    // Legacy Card Style Implementation
    return (
        <article className="bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-1 hover:bg-[#FAF0E6] flex flex-col h-full overflow-hidden border border-gray-100 group relative">
            {/* Media Section (Top) */}
            {mediaUrl && (
                <div className="relative h-48 overflow-hidden bg-gray-100">
                    {mediaType === 'video' ? (
                        <video controls className="w-full h-full object-cover">
                            <source src={mediaUrl} type="video/mp4" />
                            Your browser does not support the video tag.
                        </video>
                    ) : (
                        <img 
                            src={mediaUrl} 
                            alt="Post media" 
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                        />
                    )}
                    {topic && topic !== 'general' && (
                        <span className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm px-2.5 py-1 rounded-full text-xs font-semibold text-primary shadow-sm tracking-wide">
                            {topic}
                        </span>
                    )}
                </div>
            )}

            {/* Header (Author) */}
            <div className="px-4 pt-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <Link to={`/profile/${author.username}`} className="flex-shrink-0 relative group/avatar">
                        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary-light to-primary p-[2px] shadow-sm group-hover/avatar:shadow-md transition-all">
                            <div className="h-full w-full rounded-full bg-white overflow-hidden">
                                {author.profileImage ? (
                                    <img src={author.profileImage} alt={author.username} className="h-full w-full object-cover" />
                                ) : (
                                    <div className="flex items-center justify-center h-full w-full text-xs font-bold text-gray-500 bg-gray-50">
                                        {author.username?.[0]?.toUpperCase() || 'U'}
                                    </div>
                                )}
                            </div>
                        </div>
                    </Link>
                    <div className="flex flex-col leading-tight">
                        <Link to={`/profile/${author.username}`} className="text-sm font-bold text-gray-900 hover:text-primary transition-colors">
                            {author.username}
                        </Link>
                        <span className="text-[11px] font-medium text-gray-400">
                            {formatDate(createdAt)}
                        </span>
                    </div>
                </div>
            </div>

            {/* Content Body */}
            <div className="px-4 py-3 flex-1">
                {title && (
                    <h3 className="font-bold text-lg text-gray-900 mb-2 leading-tight line-clamp-2 font-display">
                        {title}
                    </h3>
                )}
                <p className={`text-sm text-gray-600 leading-relaxed ${mediaUrl ? 'line-clamp-3' : 'line-clamp-6'}`}>
                    {content}
                </p>
            </div>

            {/* Actions Footer */}
            <div className="mt-auto px-4 py-3 flex items-center justify-between border-t border-gray-100 bg-white/50 group-hover:bg-transparent transition-colors">
                <div className="flex gap-2">
                    <button 
                        onClick={handleLike}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${
                            isLiked 
                                ? 'bg-red-50 text-red-500 shadow-sm' 
                                : 'bg-gray-50 text-gray-500 hover:bg-primary/10 hover:text-primary'
                        }`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isLiked ? 'fill-current' : 'fill-none'}`} viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                        </svg>
                        <span>{likes?.length || 0}</span>
                    </button>
                    
                    <button 
                        onClick={handleToggleComments}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-50 text-gray-500 text-xs font-semibold hover:bg-primary/10 hover:text-primary transition-all duration-200"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <span>{comments.length}</span>
                    </button>
                </div>

                <button className="text-gray-300 hover:text-primary transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                </button>
            </div>

            {/* Comments Section */}
            {showComments && (
                <div className="border-t border-gray-100 bg-gray-50 p-4">
                    {/* Comment Form */}
                    {currentUser && (
                        <form onSubmit={handleSubmitComment} className="mb-4">
                            <div className="flex flex-col gap-2">
                                <div className="flex gap-2 items-center mb-1">
                                    <select 
                                        value={commentCategory}
                                        onChange={(e) => setCommentCategory(e.target.value)}
                                        className="text-xs border-gray-200 rounded-md py-1 pl-2 pr-6 bg-white focus:ring-primary focus:border-primary"
                                    >
                                        {categories.map(c => (
                                            <option key={c.id} value={c.id}>{c.label}</option>
                                        ))}
                                    </select>
                                    <span className="text-[10px] text-gray-400 ml-auto">
                                        {commentContent.length}/500
                                    </span>
                                </div>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={commentContent}
                                        onChange={(e) => setCommentContent(e.target.value)}
                                        placeholder="Scrivi un commento..."
                                        className="flex-1 text-sm border-gray-200 rounded-full px-4 py-2 focus:ring-primary focus:border-primary bg-white shadow-sm"
                                    />
                                    <button 
                                        type="submit" 
                                        disabled={!commentContent.trim()}
                                        className="p-2 bg-primary text-white rounded-full hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-colors"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                            {submitError && <p className="text-xs text-red-500 mt-1 ml-1">{submitError}</p>}
                        </form>
                    )}

                    {/* Comments List */}
                    {loadingComments ? (
                        <div className="flex justify-center py-2">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                        </div>
                    ) : (
                        <div className="space-y-3 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
                            {comments.length === 0 ? (
                                <p className="text-xs text-gray-500 text-center py-2">Nessun commento ancora.</p>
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
