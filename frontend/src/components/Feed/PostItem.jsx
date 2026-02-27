import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { createComment, getComments } from '../../api/commentApi';
import { useSelector, useDispatch } from 'react-redux';
import { toggleLike } from '../../redux/postSlice';

const PostItem = ({ post }) => {
    const { author, content, mediaUrl, mediaType, createdAt, likes, topic, _id } = post;
    const { currentUser } = useSelector((state) => state.user);
    const dispatch = useDispatch();
    
    const [showComments, setShowComments] = useState(false);
    const [comments, setComments] = useState(post.comments || []);
    const [commentContent, setCommentContent] = useState('');
    const [commentCategory, setCommentCategory] = useState('integrazione');
    const [loadingComments, setLoadingComments] = useState(false);
    const [submitError, setSubmitError] = useState(null);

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
        if (!showComments && comments.length === 0 && (post.comments && post.comments.length === 0)) {
            // No comments to fetch if empty
        } else if (!showComments && (!post.comments || post.comments.length < 3)) { 
             // If we have few comments, maybe fetch all? 
             // For now, let's just toggle visibility and fetch if we want to see more than initial 3
             // Or if we want fresh data.
             setLoadingComments(true);
             try {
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

    return (
        <div className="bg-white rounded-lg shadow p-4">
            <div className="flex space-x-3">
                <div className="flex-shrink-0">
                    <Link to={`/profile/${author.username}`}>
                        <div className="h-10 w-10 rounded-full bg-gray-200 overflow-hidden">
                            {author.profileImage ? (
                                <img src={author.profileImage} alt={author.username} className="h-full w-full object-cover" />
                            ) : (
                                <span className="flex items-center justify-center h-full w-full text-xs text-gray-500 font-bold uppercase">{author.username?.[0] || 'U'}</span>
                            )}
                        </div>
                    </Link>
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex justify-between">
                        <p className="text-sm font-medium text-gray-900">
                            <Link to={`/profile/${author.username}`} className="hover:underline">
                                {author.username}
                            </Link>
                        </p>
                        <span className="text-sm text-gray-500">
                            {formatDate(createdAt)}
                        </span>
                    </div>
                    {topic && topic !== 'general' && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 mt-1">
                            {topic}
                        </span>
                    )}
                </div>
            </div>
            
            <div className="mt-3 text-sm text-gray-700 whitespace-pre-wrap">
                <p>{content}</p>
            </div>

            {mediaUrl && (
                <div className="mt-3 rounded-lg overflow-hidden border border-gray-200">
                    {mediaType === 'video' ? (
                        <video controls className="w-full max-h-96 object-contain bg-black">
                            <source src={mediaUrl} type="video/mp4" />
                            Your browser does not support the video tag.
                        </video>
                    ) : (
                        <img src={mediaUrl} alt="Post media" className="w-full max-h-96 object-contain bg-gray-50" />
                    )}
                </div>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                <div className="flex space-x-4 text-gray-500">
                    <button 
                        onClick={handleLike}
                        className={`flex items-center space-x-1 transition ${isLiked ? 'text-blue-600' : 'hover:text-blue-600'}`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className={`h-5 w-5 ${isLiked ? 'fill-current' : 'fill-none'}`} viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                        </svg>
                        <span className="text-sm">{likes?.length || 0}</span>
                    </button>
                    
                    <button 
                        onClick={handleToggleComments}
                        className="flex items-center space-x-1 hover:text-blue-600 transition"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <span className="text-sm">Contribuisci {comments.length > 0 && `(${comments.length})`}</span>
                    </button>
                </div>
                
                <button className="text-gray-400 hover:text-gray-600">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                </button>
            </div>

            {/* Comments Section */}
            {showComments && (
                <div className="mt-4 pt-4 border-t border-gray-100 bg-gray-50 -mx-4 -mb-4 px-4 pb-4 rounded-b-lg">
                    {/* Comment Form */}
                    {currentUser && (
                        <form onSubmit={handleSubmitComment} className="mb-6">
                            <div className="mb-2">
                                <select 
                                    value={commentCategory}
                                    onChange={(e) => setCommentCategory(e.target.value)}
                                    className="text-xs border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500"
                                >
                                    {categories.map(c => (
                                        <option key={c.id} value={c.id}>{c.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex gap-2">
                                <textarea
                                    value={commentContent}
                                    onChange={(e) => setCommentContent(e.target.value)}
                                    placeholder="Scrivi un contributo costruttivo..."
                                    className="flex-1 text-sm border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 p-2 h-20 resize-none"
                                />
                            </div>
                            <div className="flex justify-between items-center mt-2">
                                <span className={`text-xs ${commentContent.length > 500 ? 'text-red-500' : 'text-gray-500'}`}>
                                    {commentContent.length}/500
                                </span>
                                <button 
                                    type="submit" 
                                    disabled={!commentContent.trim()}
                                    className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50"
                                >
                                    Invia Contributo
                                </button>
                            </div>
                            {submitError && <p className="text-xs text-red-500 mt-1">{submitError}</p>}
                        </form>
                    )}

                    {/* Comments List */}
                    {loadingComments ? (
                        <div className="text-center py-4 text-gray-500">Caricamento contributi...</div>
                    ) : (
                        <div className="space-y-3">
                            {comments.length === 0 ? (
                                <p className="text-sm text-gray-500 italic">Nessun contributo ancora.</p>
                            ) : (
                                comments.map(comment => (
                                    <div key={comment._id} className="bg-white p-3 rounded shadow-sm border-l-4 border-blue-400">
                                        <div className="flex justify-between items-start mb-1">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-gray-200 overflow-hidden">
                                                    {comment.author?.profileImage ? (
                                                        <img src={comment.author.profileImage} alt={comment.author.username} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <span className="flex items-center justify-center w-full h-full text-xs text-gray-600 font-bold">
                                                            {comment.author?.username?.[0] || 'U'}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="font-bold text-gray-700 text-sm">{comment.author?.username || 'Utente Sconosciuto'}</span>
                                            </div>
                                            <span className="text-xs text-gray-400">{formatDate(comment.createdAt)}</span>
                                        </div>
                                        <div className="text-xs font-semibold text-blue-700 mb-1 bg-blue-50 inline-block px-2 py-0.5 rounded">
                                            {categories.find(c => c.id === comment.category)?.label || comment.category}
                                        </div>
                                        <p className="text-sm text-gray-800 mt-1 whitespace-pre-wrap">{comment.content}</p>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default PostItem;
