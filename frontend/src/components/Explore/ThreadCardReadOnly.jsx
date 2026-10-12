import React from 'react';
import PropTypes from 'prop-types';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Eye, MessageCircle } from 'lucide-react';

const ThreadCardReadOnly = ({ thread, className = '' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id, author, title, excerpt, tags, metrics, timestamp } = thread;
  const avatarSizeStyle = { width: '2.25rem', height: '2.25rem' };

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
      className={`${className} glass-surface group relative w-full cursor-pointer overflow-hidden p-4 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[var(--shadow-hover)] sm:p-5`}
    >
      <div className="pointer-events-none z-10 inline-flex self-start rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)] shadow-[var(--shadow-sm)] sm:absolute sm:right-4 sm:top-4">
        Solo visualizzazione
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-3 sm:pr-32">
          <Link
            to={`/profile/${author.username}`}
            onClick={(e) => e.stopPropagation()}
            className="h-9 w-9 flex-shrink-0 overflow-hidden rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-sm)] sm:h-10 sm:w-10"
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
              <div className="flex h-full w-full items-center justify-center text-[13px] font-semibold text-[var(--text-secondary)]">
                {author.username[0]?.toUpperCase() || '?'}
              </div>
            )}
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                to={`/profile/${author.username}`}
                onClick={(e) => e.stopPropagation()}
                className="line-clamp-2 text-sm font-semibold leading-tight text-[var(--text-primary)] hover:underline"
              >
                {author.username}
              </Link>
              <span className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {timestamp}
              </span>
            </div>
            <div className="mt-1 text-xs text-[var(--text-secondary)]">Thread in sola lettura</div>
          </div>
        </div>

        <h3 className="line-clamp-2 text-[17px] font-semibold leading-tight text-[var(--text-primary)] sm:text-[18px]">
          {title}
        </h3>

        <p className="line-clamp-3 text-[15px] leading-7 text-[var(--text-primary)]/88">
          {excerpt}
        </p>

        <div className="mt-1 flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {tags &&
              tags.slice(0, 3).map((tag, index) => (
                <span
                  key={index}
                  className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--accent)]"
                >
                  #{tag}
                </span>
              ))}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2 text-[13px] text-[var(--text-secondary)]">
            <div
              className="flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1.5 transition-all group-hover:border-[var(--glass-border)] group-hover:bg-[var(--bg-elevated)]"
              title={`${metrics.views} visualizzazioni`}
            >
              <Eye size={16} />
              <span>{metrics.views}</span>
            </div>
            <div
              className="flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1.5 transition-all group-hover:border-[var(--glass-border)] group-hover:bg-[var(--bg-elevated)]"
              title={`${metrics.replies} risposte`}
            >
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
