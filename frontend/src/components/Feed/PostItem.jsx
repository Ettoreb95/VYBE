import { useState, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { createComment } from '../../api/commentApi';
import PropTypes from 'prop-types';
import { votePoll, exportPollToCSV } from '../../api/postApi'; // Import new API functions
import { useSelector, useDispatch } from 'react-redux';
import { toggleLike } from '../../redux/postSlice';
import { addPostToFavorites, removePostFromFavorites } from '../../redux/userSlice';
import CommentItem from './CommentItem';
import MediaDisplay from './MediaDisplay'; // Import MediaDisplay
import PollDisplay from './PollDisplay'; // Import PollDisplay
import { useLanguage } from '../../contexts/LanguageContext';

const PostItem = ({ post }) => {
    const { author, content, mediaUrl, mediaType, createdAt, likes, topic, _id, title, likesCount, commentsCount, interactionScore, engagementScore, isLikedByMe, poll, link } = post;
    const { currentUser } = useSelector((state) => state.user);
    const { t, language } = useLanguage();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    
    const [showComments, setShowComments] = useState(false);
    const [comments, setComments] = useState(post.comments || []);
    const [commentContent, setCommentContent] = useState('');
    const [commentCategory, setCommentCategory] = useState('integrazione');
    const [loadingComments] = useState(false);
    const [submitError, setSubmitError] = useState(null);
    const [pollData, setPollData] = useState(poll);

    // Check if post is favorited
    const isFavorited = useMemo(() => {
        if (!currentUser || !currentUser.favorites) return false;
        return currentUser.favorites.some(fav => {
            const favPostId = typeof fav.post === 'object' ? fav.post?._id : fav.post;
            return favPostId === _id;
        });
    }, [currentUser, _id]);

    const handleToggleFavorite = async (e) => {
        e.stopPropagation();
        if (!currentUser) return;

        try {
            if (isFavorited) {
                await dispatch(removePostFromFavorites(_id)).unwrap();
            } else {
                await dispatch(addPostToFavorites(_id)).unwrap();
            }
        } catch (error) {
            console.error("Failed to toggle favorite", error);
        }
    };

    // Robust like check supporting both full post objects and optimized feed objects
    const isLiked = isLikedByMe !== undefined 
        ? isLikedByMe 
        : (currentUser && likes?.some(user => user._id === currentUser._id || user === currentUser._id));

    // Display counts
    const displayLikesCount = likesCount ?? likes?.length ?? 0;
    const displayCommentsCount = commentsCount ?? comments?.length ?? 0;
    
    // Determine score to display (support both legacy interactionScore and new engagementScore)
    const displayScore = interactionScore !== undefined ? interactionScore : (typeof engagementScore === 'number' ? parseFloat(engagementScore.toFixed(1)) : null);

    const categories = [
        { id: 'integrazione', label: t('feed.categories.integrazione') },
        { id: 'visione', label: t('feed.categories.visione') },
        { id: 'domanda', label: t('feed.categories.domanda') },
        { id: 'fonte', label: t('feed.categories.fonte') },
    ];
    
    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return new Intl.DateTimeFormat(language === 'it' ? 'it-IT' : language, { 
            day: 'numeric', 
            month: 'short', 
            hour: '2-digit', 
            minute: '2-digit' 
        }).format(date);
    };

    const handleNavigateToThread = () => {
        // Prevent navigation if selecting text
        if (window.getSelection().toString().length > 0) return;
        
        // Handle Preview Mode
        if (location.pathname.startsWith('/preview-')) {
            navigate(`/preview-thread/${_id}`);
        } else {
            navigate(`/thread/${_id}`);
        }
    };

    const handleLike = (e) => {
        e.stopPropagation();
        if (currentUser) {
            dispatch(toggleLike(_id));
        }
    };

    const handleCommentClick = (e) => {
        e.stopPropagation();
        handleNavigateToThread();
    };

    const handleProfileClick = (e) => {
        e.stopPropagation();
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
            setSubmitError(error.response?.data?.message || t('feed.errors.commentError'));
        }
    };

    const handleDeleteComment = (commentId) => {
        setComments(comments.filter(c => c._id !== commentId));
    };

    const handleUpdateComment = (updatedComment) => {
        setComments(comments.map(c => c._id === updatedComment._id ? updatedComment : c));
    };

    // New Handlers for Polls
    const handleVote = async (optionId) => {
        try {
            // Optimistic update
            setPollData(prev => ({
                ...prev,
                options: prev.options.map(opt => 
                    opt._id === optionId 
                        ? { ...opt, votes: [...(opt.votes || []), { user: currentUser._id }] } 
                        : opt
                )
            }));

            await votePoll(_id, optionId);
            console.log("Voted successfully");
        } catch (error) {
            console.error("Failed to vote", error);
            // Revert optimistic update if needed or just alert
            alert(t('feed.errors.voteError'));
            // Ideally revert state here, but for simplicity:
            setPollData(poll); // Revert to original prop
        }
    };

    const handleExportCSV = async () => {
        try {
            const blob = await exportPollToCSV(_id);
            const url = window.URL.createObjectURL(new Blob([blob]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `${t('feed.pollResultsFilename') || 'sondaggio'}_results_${_id}.csv`);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
        } catch (error) {
            console.error("Failed to export CSV", error);
            alert(t('feed.errors.exportError'));
        }
    };

    // Determine Topic Label
    const displayTopic = topic === 'general' ? t('feed.topics.insight') : topic;

    // Minimal Card Style Implementation
    return (
        <article 
            onClick={handleNavigateToThread}
            className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)] flex flex-col h-full overflow-hidden transition-shadow duration-300 hover:shadow-[var(--shadow-hover)] group cursor-pointer"
        >
            
            {/* Header (Author) moved to top for better flow with title/content */}
            <div className="px-4 pt-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <Link 
                        to={`/profile/${author.username}`} 
                        onClick={handleProfileClick}
                        className="flex-shrink-0 relative group/avatar focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] rounded-full"
                    >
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
                        <Link 
                            to={`/profile/${author.username}`} 
                            onClick={handleProfileClick}
                            className="text-sm font-bold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors focus:outline-none focus:underline"
                        >
                            {author.username}
                        </Link>
                        <span className="text-xs text-[var(--text-muted)]">
                            {formatDate(createdAt)}
                        </span>
                    </div>
                </div>
                {/* Interaction Score Indicator */}
                <div className="flex items-center gap-2">
                    {displayTopic && (
                        <span className="bg-[var(--bg-elevated)] px-2.5 py-1 rounded-[var(--radius-full)] text-xs font-medium text-[var(--text-secondary)] border border-[var(--border-subtle)] capitalize">
                            {displayTopic}
                        </span>
                    )}
                    {displayScore !== null && (
                        <div className="flex items-center gap-1 bg-[var(--accent-soft)]/50 px-2 py-1 rounded-[var(--radius-md)] border border-[var(--accent-soft)]" title={t('feed.interactionScore')}>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-[var(--accent)]" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                            <span className="text-xs font-bold text-[var(--accent)]">{displayScore}</span>
                        </div>
                    )}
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

                {/* Poll Section */}
                {pollData && (
                    <div onClick={(e) => e.stopPropagation()}>
                        <PollDisplay 
                            poll={pollData} 
                            postId={_id} 
                            currentUser={currentUser} 
                            onVote={handleVote} 
                            onExport={handleExportCSV}
                            isAuthor={currentUser?._id === author._id}
                        />
                    </div>
                )}

                {/* Media Section */}
                {(mediaUrl || link) && (
                    <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                        <MediaDisplay 
                            mediaUrl={mediaUrl} 
                            mediaType={mediaType} 
                            link={link}
                            title={title}
                        />
                    </div>
                )}
            </div>

            {/* Actions Footer */}
            <div className="mt-auto px-4 py-3 flex items-center justify-between border-t border-[var(--border-subtle)]">
                <div className="flex gap-2">
                    <button 
                        onClick={handleLike}
                        aria-label={isLiked ? t('feed.unlike') : t('feed.like')}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-full)] text-xs font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] ${
                            isLiked 
                                ? 'bg-[var(--accent-soft)] text-[var(--accent)]' 
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isLiked ? 'fill-current' : 'fill-none'}`} viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                        </svg>
                        <span>{displayLikesCount}</span>
                    </button>
                    
                    <button 
                        onClick={handleCommentClick}
                        aria-label={t('feed.openDiscussion')}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-full)] text-xs font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <span>{displayCommentsCount}</span>
                    </button>

                    <button 
                        onClick={handleToggleFavorite}
                        aria-label={isFavorited ? t('feed.removeFromFavorites') : t('feed.addToFavorites')}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-full)] text-xs font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] ${
                            isFavorited 
                                ? 'bg-[var(--accent-soft)] text-[var(--accent)]' 
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${isFavorited ? 'fill-current' : 'fill-none'}`} viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                        </svg>
                    </button>
                </div>

                <button 
                    onClick={(e) => { e.stopPropagation(); /* Options logic */ }}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1.5 rounded-full hover:bg-[var(--bg-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
                    aria-label={t('feed.postOptions')}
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
                                            aria-label={t('feed.commentCategory')}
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
                                        placeholder={t('feed.commentPlaceholder')}
                                        className="flex-1 text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-muted)] rounded-[var(--radius-full)] px-4 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent-soft)] transition-all"
                                    />
                                    <button 
                                        type="submit" 
                                        disabled={!commentContent.trim()}
                                        aria-label={t('feed.sendComment')}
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
                                <p className="text-xs text-[var(--text-muted)] text-center py-4">{t('feed.noCommentsYet')}</p>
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

PostItem.propTypes = {
  post: PropTypes.object,
};
