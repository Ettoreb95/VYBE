import React from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { markRead, hideThread } from '../../redux/threadSlice';
import PropTypes from 'prop-types';
import { useLanguage } from '../../contexts/LanguageContext';
import { useFormatters } from '../../hooks/useFormatters';

const ThreadItem = ({ thread, type }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const formatters = useFormatters();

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
    if (window.confirm(t('threads.hideConfirm'))) {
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
          src={
            post.author?.profileImage ||
            `https://ui-avatars.com/api/?name=${post.author?.username}&background=random`
          }
          alt={post.author?.username}
          className="w-10 h-10 rounded-full object-cover"
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          <h3 className="min-w-0 flex-1 line-clamp-2 text-sm font-semibold leading-tight text-[var(--text-primary)]">
            {post.author?.username}
          </h3>
          <span
            className="ml-auto shrink-0 cursor-help whitespace-nowrap text-xs text-[var(--text-secondary)]"
            title={formatters.date(post.updatedAt, { dateStyle: 'short', timeStyle: 'short' })}
          >
            {formatters.relative(post.updatedAt)}
          </span>
        </div>

        <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-[var(--text-secondary)]">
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
              {t('threads.newMessages')}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          onClick={handleHide}
          className="p-1.5 rounded-full hover:bg-[var(--bg-surface-hover)] text-[var(--text-tertiary)] hover:text-[var(--status-error)] transition-colors"
          title={t('threads.hideThread')}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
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
