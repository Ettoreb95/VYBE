import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { searchAll } from '../api/searchApi';
import { useFormatters } from '../hooks/useFormatters';

function renderHighlightedText(input) {
  const safe = String(input || '')
    .replace(/<mark\b[^>]*>/gi, '<mark>')
    .replace(/<\/mark>/gi, '</mark>')
    .replace(/<(?!\/?mark>)[^>]*>/gi, '');

  const parts = safe.split(/(<mark>.*?<\/mark>)/g).filter(Boolean);
  return parts.map((part, index) => {
    const match = part.match(/^<mark>(.*?)<\/mark>$/);
    if (match) {
      return <mark key={`mark-${index}`}>{match[1]}</mark>;
    }
    return <React.Fragment key={`text-${index}`}>{part}</React.Fragment>;
  });
}

const SearchIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
    />
  </svg>
);

const UserIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path
      fillRule="evenodd"
      d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z"
      clipRule="evenodd"
    />
  </svg>
);

const SkeletonLoader = () => (
  <div className="space-y-4 animate-pulse">
    <div className="h-20 bg-[var(--bg-elevated)] rounded-[var(--radius-md)]" />
    <div className="h-20 bg-[var(--bg-elevated)] rounded-[var(--radius-md)]" />
    <div className="h-20 bg-[var(--bg-elevated)] rounded-[var(--radius-md)]" />
  </div>
);

const EmptyState = () => (
  <div className="flex flex-col items-center justify-center py-20 text-[var(--text-muted)]">
    <div className="p-4 bg-[var(--bg-elevated)] rounded-full mb-4">
      <SearchIcon className="w-8 h-8" />
    </div>
    <h3 className="text-lg font-medium text-[var(--text-primary)]">Inizia a cercare...</h3>
    <p className="text-sm mt-1">Trova persone e post su VYBE</p>
  </div>
);

const ErrorState = ({ message }) => (
  <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-[var(--radius-md)] text-red-500 text-sm text-center">
    {message}
  </div>
);

const UserCard = ({ user }) => (
  <Link
    to={`/profile/${user.username}`}
    className="flex items-center gap-4 p-4 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] transition-colors group"
  >
    <div className="w-12 h-12 rounded-full bg-[var(--bg-elevated)] overflow-hidden flex-shrink-0 border border-[var(--border-subtle)]">
      {user.profileImage ? (
        <img src={user.profileImage} alt={user.username} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
          <UserIcon className="w-6 h-6" />
        </div>
      )}
    </div>
    <div className="flex-1 min-w-0">
      <h4 className="line-clamp-2 font-bold leading-tight text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
        <span>{renderHighlightedText(user?._highlight?.username || user.username || '')}</span>
      </h4>
      {(user?._highlight?.name || user.name) && (
        <p className="line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          {renderHighlightedText(user?._highlight?.name || user.name || '')}
        </p>
      )}
      {(user?._highlight?.profession || user.profession) && (
        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
          {renderHighlightedText(user?._highlight?.profession || user.profession || '')}
        </p>
      )}
    </div>
  </Link>
);

const PostCard = ({ post }) => {
  const formatters = useFormatters();
  const title = post?._highlight?.title || post?.title || '';
  const content = post?._highlight?.content || post?.content || '';
  const topic = post?._highlight?.topic || post?.topic || '';
  const author = post?.author || null;
  return (
    <Link
      to={`/thread/${post._id}`}
      className="block p-4 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] transition-colors group"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2 text-xs">
            {topic && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] font-medium">
                {renderHighlightedText(topic)}
              </span>
            )}
            {post?.createdAt && (
              <span className="text-[var(--text-muted)]">
                {formatters.date(post.createdAt, { day: 'numeric', month: 'short' })}
              </span>
            )}
          </div>

          {title && (
            <h3 className="line-clamp-2 font-bold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
              <span>{renderHighlightedText(title)}</span>
            </h3>
          )}

          {content && (
            <p className="text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
              <span>{renderHighlightedText(content)}</span>
            </p>
          )}

          {author && (
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-[var(--border-subtle)] pt-2">
              <div className="w-5 h-5 rounded-full bg-[var(--bg-elevated)] overflow-hidden flex-shrink-0">
                {author.profileImage ? (
                  <img
                    src={author.profileImage}
                    alt={author.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                    <UserIcon className="w-3 h-3" />
                  </div>
                )}
              </div>
              <span className="break-words text-xs font-medium leading-relaxed text-[var(--text-muted)]">
                @{author.username}
                {author.name && ` • ${author.name}`}
              </span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
};

const SearchResults = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const q = (params.get('q') || '').trim();
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const tab = String(params.get('type') || 'all').trim();
  const activeTab = tab === 'users' || tab === 'posts' ? tab : 'all';

  const [results, setResults] = useState({ users: [], posts: [] });
  const [total, setTotal] = useState({ users: 0, posts: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [_searched, setSearched] = useState(false);

  useEffect(() => {
    const performSearch = async () => {
      if (!q || q.length < 2) {
        setResults({ users: [], posts: [] });
        setTotal({ users: 0, posts: 0 });
        setSearched(false);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const typeParam = activeTab === 'posts' ? 'posts' : activeTab === 'users' ? 'users' : 'all';
        const data = await searchAll(q, typeParam, page, 20);
        const users = Array.isArray(data?.users) ? data.users : [];
        const posts = Array.isArray(data?.posts)
          ? data.posts
          : Array.isArray(data?.threads)
            ? data.threads
            : [];
        setResults({ users, posts });
        setTotal({
          users: data?.total?.users ?? users.length,
          posts: data?.total?.threads ?? posts.length,
        });
        setSearched(true);
      } catch (_err) {
        setError('Impossibile completare la ricerca. Riprova più tardi.');
      } finally {
        setLoading(false);
      }
    };
    performSearch();
  }, [q, page, activeTab]);

  if (!q) return <EmptyState />;

  const setTab = (next) => {
    const nextParams = new URLSearchParams(location.search);
    if (next === 'all') nextParams.delete('type');
    else nextParams.set('type', next);
    nextParams.delete('page');
    navigate(`/search?${nextParams.toString()}`);
  };

  const renderTabButton = (id, label, count) => (
    <button
      onClick={() => setTab(id)}
      className={`
                flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors relative
                ${
                  activeTab === id
                    ? 'border-[var(--accent)] text-[var(--accent)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }
            `}
    >
      {label}
      {count > 0 && (
        <span
          className={`
                    text-xs px-1.5 py-0.5 rounded-full 
                    ${
                      activeTab === id
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    }
                `}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );

  const renderContent = () => {
    if (loading) return <SkeletonLoader />;
    if (error) return <ErrorState message={error} />;

    if (activeTab === 'all') {
      const hasUsers = results.users.length > 0;
      const hasPosts = results.posts.length > 0;
      if (!hasUsers && !hasPosts) {
        return (
          <div className="text-center py-12 text-[var(--text-muted)]">
            Nessun risultato trovato per "{q}"
          </div>
        );
      }
      return (
        <div className="space-y-8">
          {hasUsers && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">Persone</h2>
                <button
                  onClick={() => setTab('users')}
                  className="text-sm text-[var(--accent)] hover:underline"
                >
                  Vedi tutti →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {results.users.slice(0, 3).map((user) => (
                  <UserCard key={user._id} user={user} />
                ))}
              </div>
            </section>
          )}

          {hasPosts && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">Post</h2>
                <button
                  onClick={() => setTab('posts')}
                  className="text-sm text-[var(--accent)] hover:underline"
                >
                  Vedi tutti →
                </button>
              </div>
              <div className="space-y-4">
                {results.posts.slice(0, 3).map((post) => (
                  <PostCard key={post._id} post={post} />
                ))}
              </div>
            </section>
          )}
        </div>
      );
    }

    if (activeTab === 'users') {
      if (results.users.length === 0) {
        return (
          <div className="text-center py-12 text-[var(--text-muted)]">Nessun utente trovato.</div>
        );
      }
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {results.users.map((user) => (
            <UserCard key={user._id} user={user} />
          ))}
        </div>
      );
    }

    if (activeTab === 'posts') {
      if (results.posts.length === 0) {
        return (
          <div className="text-center py-12 text-[var(--text-muted)]">Nessun post trovato.</div>
        );
      }
      return (
        <div className="space-y-4">
          {results.posts.map((post) => (
            <PostCard key={post._id} post={post} />
          ))}
        </div>
      );
    }
  };

  const canPrev = page > 1;
  const canNext =
    activeTab === 'users'
      ? page * 20 < total.users
      : activeTab === 'posts'
        ? page * 20 < total.posts
        : page * 20 < total.users + total.posts;

  const setPage = (nextPage) => {
    const nextParams = new URLSearchParams(location.search);
    if (nextPage <= 1) nextParams.delete('page');
    else nextParams.set('page', String(nextPage));
    navigate(`/search?${nextParams.toString()}`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)] pb-[var(--page-bottom-safe)]">
      <div className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-4xl px-4 pt-5 sm:px-6">
          <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-4">
            Risultati per "{q}"
          </h1>
          <div className="flex overflow-x-auto scrollbar-hide -mb-px">
            {renderTabButton('all', 'Tutti', 0)}
            {renderTabButton('users', 'Utenti', total.users)}
            {renderTabButton('posts', 'Post', total.posts)}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        {renderContent()}
        {_searched && !loading && !error && (canPrev || canNext) && (
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPage(page - 1)}
              disabled={!canPrev}
              className="px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[var(--bg-hover)] transition-colors"
            >
              ← Prev
            </button>
            <span className="text-sm text-[var(--text-muted)]">Pagina {page}</span>
            <button
              type="button"
              onClick={() => setPage(page + 1)}
              disabled={!canNext}
              className="px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[var(--bg-hover)] transition-colors"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchResults;

SearchIcon.propTypes = {
  className: PropTypes.string,
};

UserIcon.propTypes = {
  className: PropTypes.string,
};

ErrorState.propTypes = {
  message: PropTypes.any,
};

UserCard.propTypes = {
  user: PropTypes.object,
};

PostCard.propTypes = {
  post: PropTypes.object,
};
