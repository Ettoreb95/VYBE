import React from 'react';
import PropTypes from 'prop-types';
import { useNavigate, useLocation } from 'react-router-dom';
import { Eye, MessageCircle } from 'lucide-react';

const ThreadCardReadOnly = ({ thread, className = '' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id, author, title, excerpt, tags, metrics, timestamp } = thread;
  const avatarSizeStyle = { width: '2rem', height: '2rem' };

  const handleClick = () => {
    // If we are in a preview route, navigate to preview thread detail
    if (location.pathname.startsWith('/preview-')) {
      navigate(`/preview-thread/${id}`);
    } else {
      navigate(`/thread/${id}`);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`${className} group relative w-full cursor-pointer rounded-xl border border-[rgba(0,0,0,0.06)] bg-white p-4 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(0,0,0,0.08)] dark:border-[var(--border-subtle)] dark:bg-[var(--bg-surface)] sm:p-5`}
    >
      {/* Badge - Position Absolute */}
      <div className="absolute top-3 right-3 bg-[rgba(0,0,0,0.05)] dark:bg-[rgba(255,255,255,0.1)] px-2 py-1 rounded text-[10px] font-medium text-[var(--text-secondary)] z-10 pointer-events-none">
        Solo visualizzazione
      </div>

      <div className="flex flex-col gap-3">
        {/* Header: Author + Timestamp */}
        {/* Added padding-right to avoid overlap with the absolute badge */}
        <div className="flex items-center gap-3 pr-24 sm:pr-28">
          <div
            className="rounded-full overflow-hidden bg-[var(--bg-elevated)] flex-shrink-0 border border-[var(--border-subtle)]"
            style={avatarSizeStyle}
          >
            {author.avatar ? (
              <img
                src={author.avatar}
                alt={author.username}
                className="w-full h-full object-cover"
                style={{ width: '100%', height: '100%' }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[var(--text-secondary)]">
                {author.username[0]?.toUpperCase() || '?'}
              </div>
            )}
          </div>
          <span className="font-medium text-sm text-[var(--text-primary)] truncate">
            {author.username}
          </span>
          <span className="text-xs text-[var(--text-secondary)] ml-auto whitespace-nowrap">
            {timestamp}
          </span>
        </div>

        {/* Title */}
        <h3 className="mt-1 line-clamp-2 text-[17px] font-semibold leading-tight text-[var(--text-primary)] sm:text-[18px]">
          {title}
        </h3>

        {/* Excerpt */}
        <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed line-clamp-3">
          {excerpt}
        </p>

        {/* Footer: Tags + Metrics */}
        <div className="mt-1 flex flex-col gap-3 border-t border-transparent pt-2 sm:mt-2 sm:flex-row sm:items-center sm:justify-between">
          {/* Tags */}
          <div className="flex items-center gap-2 flex-wrap">
            {tags &&
              tags.slice(0, 3).map((tag, index) => (
                <span
                  key={index}
                  className="px-3 py-1 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] text-[12px] font-medium"
                >
                  #{tag}
                </span>
              ))}
          </div>

          {/* Metrics */}
          <div className="ml-auto flex items-center gap-4 text-[13px] text-[var(--text-secondary)]">
            <div className="flex items-center gap-1.5" title={`${metrics.views} visualizzazioni`}>
              <Eye size={16} />
              <span>{metrics.views}</span>
            </div>
            <div className="flex items-center gap-1.5" title={`${metrics.replies} risposte`}>
              <MessageCircle size={16} />
              <span>{metrics.replies}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

ThreadCardReadOnly.propTypes = {
  thread: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    author: PropTypes.shape({
      avatar: PropTypes.string,
      username: PropTypes.string.isRequired,
    }).isRequired,
    title: PropTypes.string.isRequired,
    excerpt: PropTypes.string.isRequired,
    tags: PropTypes.arrayOf(PropTypes.string),
    metrics: PropTypes.shape({
      views: PropTypes.number,
      replies: PropTypes.number,
    }).isRequired,
    timestamp: PropTypes.string.isRequired,
  }).isRequired,
  className: PropTypes.string,
};

export default ThreadCardReadOnly;
