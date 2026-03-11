import React from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { markRead, hideThread } from '../../redux/threadSlice';
import PropTypes from 'prop-types';

const formatTimeAgo = (date) => {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " anni fa";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " mesi fa";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " giorni fa";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " ore fa";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " min fa";
    return Math.floor(seconds) + " sec fa";
};

const ThreadItem = ({ thread, type }) => {
    const dispatch = useDispatch();
    const navigate = useNavigate();

    // Thread object structure depends on backend response
    // Subscribed: { _id, post: { ... }, lastReadAt, isUnread }? 
    // Wait, backend returns:
    // Subscribed: { _id (UserThreadStatusId), post: { title, content, author, ... }, lastReadAt }
    // Friends: { _id (PostId), content, author, updatedAt }
    
    // I need to normalize this data or handle both.
    // Let's look at backend response shape.
    // Subscribed: 
    //   { _id: statusId, post: { _id, content, author, updatedAt, commentsCount }, lastReadAt }
    //   And I added `isUnread` logic in controller? 
    //   Controller: `const isUnread = status.lastReadAt < status.post.updatedAt;`
    //   So thread object has `isUnread`.
    
    // Friends:
    //   Just Post objects.
    //   So `thread` IS the Post.
    
    const isSubscribedType = type === 'subscribed';
    const post = isSubscribedType ? thread.post : thread;
    const isUnread = isSubscribedType ? thread.isUnread : false; // Friends threads don't have read status tracked yet?
    // Prompt said: "con indicazione dell'autore e del timestamp dell'ultimo post".
    // For friends threads, we just show them.
    
    const handleClick = () => {
        if (isSubscribedType && isUnread) {
            dispatch(markRead(post._id));
        }
        navigate(`/posts/${post._id}`);
    };

    const handleHide = (e) => {
        e.stopPropagation();
        if (window.confirm("Vuoi nascondere questa discussione?")) {
            dispatch(hideThread(post._id));
        }
    };

    if (!post) return null;

    return (
        <div 
            onClick={handleClick}
            className={`
                group flex items-start gap-3 p-4 border-b border-[var(--border-subtle)] 
                hover:bg-[var(--bg-surface-hover)] cursor-pointer transition-colors
                ${isUnread ? 'bg-[var(--bg-surface-highlight)]' : ''}
            `}
        >
            {/* Avatar */}
            <div className="flex-shrink-0">
                <img 
                    src={post.author?.profileImage || `https://ui-avatars.com/api/?name=${post.author?.username}&background=random`} 
                    alt={post.author?.username} 
                    className="w-10 h-10 rounded-full object-cover"
                />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {post.author?.username}
                    </h3>
                    <span 
                        className="text-xs text-[var(--text-secondary)] whitespace-nowrap ml-2 cursor-help"
                        title={new Date(post.updatedAt).toLocaleString()}
                    >
                        {formatTimeAgo(new Date(post.updatedAt))}
                    </span>
                </div>
                
                <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mt-1">
                    {post.content}
                </p>

                {/* Last Comment Snippet (if available in post object) */}
                {/* My backend might not return last comment populated unless I asked for it.
                    The 'thread_updated' event sends 'lastComment'.
                    But initial fetch?
                    'getSubscribedThreads' populates 'post'. Post usually has 'comments' array of IDs.
                    I didn't populate comments content in 'getSubscribedThreads'.
                    I should update backend to populate last comment?
                    Or just show post content + "Active X min ago".
                    The prompt said "ordinati per data di ultima attività".
                */}
                
                <div className="flex items-center gap-4 mt-2 text-xs text-[var(--text-tertiary)]">
                    {/* Indicators */}
                    {isUnread && (
                        <span className="flex items-center text-[var(--accent)] font-medium">
                            <span className="w-2 h-2 rounded-full bg-[var(--accent)] mr-1"></span>
                            Nuovi messaggi
                        </span>
                    )}
                </div>
            </div>

            {/* Actions */}
            <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                    onClick={handleHide}
                    className="p-1.5 rounded-full hover:bg-[var(--bg-surface-hover)] text-[var(--text-tertiary)] hover:text-[var(--status-error)] transition-colors"
                    title="Nascondi discussione"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                        <line x1="1" y1="1" x2="23" y2="23"></line>
                    </svg>
                </button>
            </div>
        </div>
    );
};

export default ThreadItem;

ThreadItem.propTypes = {
  thread: PropTypes.object,
  type: PropTypes.any,
};
