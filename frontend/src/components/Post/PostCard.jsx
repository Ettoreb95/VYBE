import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, Link } from 'react-router-dom';
import { toggleLike } from '../../redux/postSlice';
import { toggleBookmark } from '../../redux/bookmarksSlice';
import {
  sharePost as sharePostApi,
  unsharePost as unsharePostApi,
  votePoll,
  exportPollToCSV,
} from '../../api/postApi';
import { createComment } from '../../api/threads';
import PollDisplay from '../Feed/PollDisplay';
import { getVisionHorizonOption } from '../../utils/visionHorizon';
import {
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Send,
  Link2,
  ChevronRight,
  Telescope,
} from 'lucide-react';
import PropTypes from 'prop-types';

const timeAgo = (iso) => {
  const d = new Date(iso);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return 'ora';
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}g`;
};

const normalizeLocalComments = (comments) => {
  if (!Array.isArray(comments)) return [];
  return comments
    .filter((comment) => comment && typeof comment === 'object')
    .map((comment) => ({
      ...comment,
      replies: Array.isArray(comment.replies)
        ? comment.replies.filter((reply) => reply && typeof reply === 'object')
        : [],
    }));
};

const countLocalCommentItems = (comments) =>
  normalizeLocalComments(comments).reduce(
    (total, comment) => total + 1 + (Array.isArray(comment.replies) ? comment.replies.length : 0),
    0,
  );

const PostCard = ({ post, className = '' }) => {
  const dispatch = useDispatch();
  const location = useLocation();
  const { currentUser } = useSelector((s) => s.user);
  const bookmarkedIds = useSelector((s) => s.bookmarks?.bookmarkedIds || []);
  const [isBookmarking, setIsBookmarking] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [isContentExpanded, setIsContentExpanded] = useState(false);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [replyContent, setReplyContent] = useState('');
  const [localComments, setLocalComments] = useState([]);
  const [activeReplyCommentId, setActiveReplyCommentId] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [demoLiked, setDemoLiked] = useState(false);
  const [demoLikeCount, setDemoLikeCount] = useState(post.likesCount ?? post.likes?.length ?? 0);
  const [commentError, setCommentError] = useState('');
  const [isSharing, setIsSharing] = useState(false);
  const [hasShared, setHasShared] = useState(false);
  const [pollData, setPollData] = useState(post.poll || null);
  const avatarSizeStyle = { width: '2.25rem', height: '2.25rem' };
  const canExpandContent =
    typeof post.content === 'string' &&
    (post.content.trim().length > 180 || post.content.includes('\n'));
  const isLiked = useMemo(() => {
    if (post.likes) {
      return post.likes.some((u) => (u?._id || u)?.toString?.() === currentUser?._id);
    }
    return post.isLikedByMe;
  }, [post.likes, post.isLikedByMe, currentUser?._id]);
  const isLocalInteractionMode = useMemo(() => {
    if (location.pathname.startsWith('/preview-')) {
      return true;
    }
    if (currentUser?._id === 'mock-user-id' || currentUser?._id === 'mock-user-1') {
      return true;
    }
    try {
      return localStorage.getItem('isDemo') === 'true';
    } catch (_err) {
      void _err;
      return false;
    }
  }, [location.pathname, currentUser?._id]);
  // Post sorgente di un'integrazione: può arrivare popolato (oggetto) o come id grezzo.
  const integrationSource = useMemo(() => {
    const source = post.integrationSourcePost;
    if (!source) return null;
    if (typeof source === 'string') return { _id: source };
    if (source._id) return source;
    return null;
  }, [post.integrationSourcePost]);
  const integrationSourceLabel = integrationSource
    ? integrationSource.title?.trim() ||
      String(integrationSource.content || '')
        .trim()
        .slice(0, 90) ||
      'Thread originale'
    : '';
  // Orizzonte temporale dei post "visione" (es. "1 anno").
  const visionHorizonOption =
    post.topic === 'visione' ? getVisionHorizonOption(post.visionHorizon) : null;
  const displayedLikeCount = isLocalInteractionMode
    ? demoLikeCount
    : (post.likesCount ?? post.likes?.length ?? 0);
  const baseCommentsCount = post.commentsCount ?? post.comments?.length ?? 0;
  const displayedCommentsCount = isLocalInteractionMode
    ? baseCommentsCount + countLocalCommentItems(localComments)
    : baseCommentsCount;
  const displayedIsLiked = isLocalInteractionMode ? demoLiked : isLiked;

  const persistLocalComments = (nextComments) => {
    const normalizedComments = normalizeLocalComments(nextComments);
    setLocalComments(normalizedComments);
    try {
      localStorage.setItem(`vybe_post_comments:${post._id}`, JSON.stringify(normalizedComments));
    } catch (_err) {
      void _err;
    }
  };

  useEffect(() => {
    if (!currentUser) {
      setBookmarked(false);
      return;
    }
    if (isLocalInteractionMode) {
      try {
        const key = `vybe_post_favs:${currentUser._id}`;
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        setBookmarked(Array.isArray(parsed) ? parsed.includes(post._id) : false);
      } catch (_err) {
        void _err;
        setBookmarked(false);
      }
    } else {
      // Real mode: leggi dallo store Redux (allineato con il backend)
      setBookmarked(bookmarkedIds.includes(post._id));
    }
  }, [currentUser, post._id, bookmarkedIds, isLocalInteractionMode]);

  useEffect(() => {
    setDemoLiked(isLiked);
    setDemoLikeCount(post.likesCount ?? post.likes?.length ?? 0);
  }, [isLiked, post.likesCount, post.likes]);

  // Il post può arrivare aggiornato dopo un refresh del feed.
  useEffect(() => {
    setPollData(post.poll || null);
  }, [post.poll]);

  useEffect(() => {
    if (!isLocalInteractionMode) {
      setLocalComments([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`vybe_post_comments:${post._id}`);
      const parsed = raw ? JSON.parse(raw) : [];
      setLocalComments(normalizeLocalComments(parsed));
    } catch (_err) {
      void _err;
      setLocalComments([]);
    }
  }, [isLocalInteractionMode, post._id]);

  const handleLike = () => {
    if (!currentUser) return;
    if (isLocalInteractionMode) {
      setDemoLiked((prev) => {
        setDemoLikeCount((count) => Math.max(0, count + (prev ? -1 : 1)));
        return !prev;
      });
      return;
    }
    dispatch(toggleLike(post._id));
  };

  const handleCommentClick = () => {
    setIsCommentsOpen((prev) => !prev);
    setIsContentExpanded(true);
  };

  const handleCommentSubmit = async () => {
    const nextContent = replyContent.trim();
    if (!nextContent || !currentUser) return;

    if (isLocalInteractionMode) {
      const nextComment = {
        _id: `local-comment-${Date.now()}`,
        content: nextContent,
        author: {
          username: currentUser.username || 'DemoUser',
          profileImage: currentUser.profileImage || '',
        },
        createdAt: new Date().toISOString(),
        replies: [],
      };
      const nextComments = [nextComment, ...localComments];
      setReplyContent('');
      persistLocalComments(nextComments);
      return;
    }

    try {
      setCommentError('');
      const data = await createComment(post._id, nextContent, post.topic);
      const newComment = data.comment || data;
      if (newComment && !newComment.author) {
        newComment.author = {
          username: currentUser.username,
          profileImage: currentUser.profileImage || '',
        };
      }
      const nextComments = [newComment, ...localComments];
      setReplyContent('');
      persistLocalComments(nextComments);
    } catch (err) {
      setCommentError(err.response?.data?.message || 'Impossibile pubblicare il commento.');
    }
  };

  const handleReplyDraftChange = (commentId, value) => {
    setReplyDrafts((prev) => ({
      ...prev,
      [commentId]: value,
    }));
  };

  const handleReplyToggle = (commentId) => {
    setActiveReplyCommentId((prev) => (prev === commentId ? null : commentId));
  };

  const handleLocalReplySubmit = (commentId) => {
    const draft = String(replyDrafts[commentId] || '').trim();
    if (!draft || !currentUser) return;

    const nextReply = {
      _id: `local-reply-${Date.now()}`,
      content: draft,
      author: {
        username: currentUser.username || 'DemoUser',
        profileImage: currentUser.profileImage || '',
      },
      createdAt: new Date().toISOString(),
    };

    const nextComments = normalizeLocalComments(localComments).map((comment) =>
      comment._id === commentId
        ? {
            ...comment,
            replies: [nextReply, ...(Array.isArray(comment.replies) ? comment.replies : [])],
          }
        : comment,
    );

    persistLocalComments(nextComments);
    setReplyDrafts((prev) => ({
      ...prev,
      [commentId]: '',
    }));
    setActiveReplyCommentId(null);
  };

  const handleBookmark = async () => {
    if (!currentUser) return;
    setIsBookmarking(true);
    try {
      if (isLocalInteractionMode) {
        const nextBookmarked = !bookmarked;
        setBookmarked(nextBookmarked);
        try {
          const key = `vybe_post_favs:${currentUser._id}`;
          const raw = localStorage.getItem(key);
          const parsed = raw ? JSON.parse(raw) : [];
          const set = new Set(
            Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [],
          );
          if (nextBookmarked) set.add(post._id);
          else set.delete(post._id);
          localStorage.setItem(key, JSON.stringify(Array.from(set)));
        } catch (_err) {
          void _err;
        }
        window.dispatchEvent(new CustomEvent('vybe:favoritesChanged'));
        return;
      }
      // Real mode: use Redux thunk which calls the API and updates the store.
      // The `bookmarked` state is synced from `bookmarkedIds` via the useEffect,
      // so we don't toggle it manually here (would race with the effect).
      await dispatch(toggleBookmark(post._id)).unwrap();
      window.dispatchEvent(new CustomEvent('vybe:favoritesChanged'));
    } catch (_err) {
      void _err;
    } finally {
      setIsBookmarking(false);
    }
  };

  const handleShare = async () => {
    if (!currentUser) return;
    setIsSharing(true);
    try {
      // Registra la condivisione sul backend (Ispira) - toggle share/unshare
      if (!isLocalInteractionMode) {
        try {
          if (hasShared) {
            await unsharePostApi(post._id);
            setHasShared(false);
          } else {
            await sharePostApi(post._id);
            setHasShared(true);
          }
        } catch (_err) {
          void _err;
        }
      }
      // Copia il link negli appunti solo quando si condivide (non quando si rimuove)
      if (!hasShared) {
        try {
          const url = isLocalInteractionMode
            ? `${window.location.origin}${location.pathname}#post-${post._id}`
            : `${window.location.origin}/thread/${post._id}`;
          await navigator.clipboard.writeText(url);
        } catch (_err) {
          void _err;
        }
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handlePollVote = async (optionId) => {
    try {
      // Aggiornamento ottimistico: il conteggio risponde subito al tap.
      setPollData((prev) =>
        prev
          ? {
              ...prev,
              options: prev.options.map((opt) =>
                opt._id === optionId
                  ? { ...opt, votes: [...(opt.votes || []), { user: currentUser?._id }] }
                  : opt,
              ),
            }
          : prev,
      );
      await votePoll(post._id, optionId);
    } catch (_err) {
      void _err;
      setPollData(post.poll || null);
    }
  };

  const handlePollExport = async () => {
    try {
      const blob = await exportPollToCSV(post._id);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `sondaggio_results_${post._id}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (_err) {
      void _err;
    }
  };

  return (
    <div
      id={`post-${post._id}`}
      className={`${className} glass-surface overflow-hidden p-4 transition-all duration-300 sm:p-5`}
    >
      <div className="flex items-start gap-3">
        <div
          className="h-9 w-9 flex-shrink-0 overflow-hidden rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-sm)] sm:h-10 sm:w-10"
          style={avatarSizeStyle}
        >
          {post.author?.profileImage ? (
            <img
              src={post.author.profileImage}
              alt={post.author?.username}
              className="h-full w-full object-cover"
              style={{ width: '100%', height: '100%' }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[13px] font-semibold text-[var(--text-secondary)]">
              {post.author?.username?.[0]?.toUpperCase() || 'U'}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {post.author?.username}
            </span>
            <span className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
              {timeAgo(post.createdAt || post._id)}
            </span>
            {(post.mediaType || post.link?.preview) && (
              <span className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                {post.mediaType === 'image'
                  ? 'Immagine'
                  : post.mediaType === 'video'
                    ? 'Video'
                    : post.mediaType === 'link'
                      ? 'Link'
                      : 'Post'}
              </span>
            )}
            {post.topic === 'visione' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-soft)] bg-[var(--accent-soft)]/20 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                <Telescope className="h-2.5 w-2.5" />
                Visione
                {visionHorizonOption && (
                  <span className="normal-case tracking-normal opacity-80">
                    · {visionHorizonOption.fallback}
                  </span>
                )}
              </span>
            )}
            {post.topic === 'fonte' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-soft)] bg-[var(--accent-soft)]/20 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                <Link2 className="h-2.5 w-2.5" />
                Fonte
              </span>
            )}
          </div>
          {post.title && (
            <div className="mt-2.5 text-[16px] font-semibold leading-tight text-[var(--text-primary)] sm:text-[17px]">
              {post.title}
            </div>
          )}
          {post.content && (
            <>
              <div
                className={`mt-2 whitespace-pre-line text-[14px] leading-6 text-[var(--text-primary)] sm:text-[15px] sm:leading-7 ${
                  isContentExpanded ? '' : 'line-clamp-2'
                }`}
              >
                {post.content}
              </div>
              {canExpandContent && (
                <button
                  type="button"
                  onClick={() => setIsContentExpanded((prev) => !prev)}
                  className="mt-2 inline-flex items-center rounded-full border border-transparent px-0 py-0 text-sm font-medium text-[var(--accent)] transition-colors hover:text-[var(--accent-hover)]"
                >
                  {isContentExpanded ? 'Mostra meno' : 'Leggi tutto'}
                </button>
              )}
            </>
          )}

          {pollData && (
            <div className="mt-4">
              <PollDisplay
                poll={pollData}
                postId={post._id}
                currentUser={currentUser}
                onVote={handlePollVote}
                onExport={handlePollExport}
                isAuthor={currentUser?._id === post.author?._id}
              />
            </div>
          )}

          {integrationSource && (
            <Link
              to={`/thread/${integrationSource._id}`}
              className="mt-3 flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--accent-soft)] bg-[var(--accent-soft)]/20 px-3 py-2.5 transition-colors hover:bg-[var(--accent-soft)]/35"
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--accent)]">
                <Link2 className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Integrato da
                </span>
                <span className="mt-0.5 block truncate text-sm font-semibold text-[var(--text-primary)]">
                  {integrationSourceLabel}
                </span>
                {integrationSource.author?.username && (
                  <span className="mt-0.5 block truncate text-xs text-[var(--text-secondary)]">
                    @{integrationSource.author.username}
                  </span>
                )}
              </span>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            </Link>
          )}

          {post.mediaType === 'video' && post.mediaUrl && (
            <div className="mt-4 overflow-hidden rounded-[var(--card-radius)] border border-[var(--glass-border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-sm)]">
              <video src={post.mediaUrl} controls className="w-full h-auto" />
            </div>
          )}
          {post.mediaType === 'link' && post.link?.preview && (
            <a
              href={post.link.url}
              target="_blank"
              rel="noreferrer"
              className="mt-4 block overflow-hidden rounded-[var(--card-radius)] border border-[var(--glass-border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-sm)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-hover)]"
            >
              {post.link.preview.image && (
                <div className="h-40 overflow-hidden bg-[var(--bg-elevated)]">
                  <img
                    src={post.link.preview.image}
                    alt={post.link.preview.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-4">
                <div className="font-semibold text-[var(--text-primary)] line-clamp-1">
                  {post.link.preview.title}
                </div>
                <div className="mt-1 text-sm text-[var(--text-secondary)] line-clamp-2">
                  {post.link.preview.description}
                </div>
                <div className="mt-2 text-xs text-[var(--text-muted)]">
                  {post.link.preview.siteName}
                </div>
              </div>
            </a>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              onClick={handleLike}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-sm transition-all ${
                displayedIsLiked
                  ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="rounded-full p-1.5 transition-transform">
                <Heart
                  className={`w-5 h-5 ${displayedIsLiked ? 'fill-[var(--accent)] stroke-[var(--accent)]' : ''}`}
                />
              </span>
              <span>{displayedLikeCount}</span>
            </button>

            <button
              type="button"
              onClick={handleCommentClick}
              className="flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1.5 text-sm text-[var(--text-secondary)] transition-all hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <span className="rounded-full p-1.5">
                <MessageCircle className="w-5 h-5" />
              </span>
              <span>{displayedCommentsCount}</span>
            </button>

            <button
              onClick={handleShare}
              disabled={isSharing}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-sm transition-all ${
                hasShared
                  ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="rounded-full p-1.5">
                <Share2
                  className={`w-5 h-5 ${hasShared ? 'fill-[var(--accent)] stroke-[var(--accent)]' : ''}`}
                />
              </span>
              <span>{hasShared ? 'Condiviso' : 'Condividi'}</span>
            </button>

            <button
              onClick={handleBookmark}
              disabled={isBookmarking}
              className={`ml-auto flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-sm transition-all ${
                bookmarked
                  ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="rounded-full p-1.5">
                <Bookmark
                  className={`w-5 h-5 ${bookmarked ? 'fill-[var(--accent)] stroke-[var(--accent)]' : ''}`}
                />
              </span>
            </button>
          </div>

          {isCommentsOpen && (
            <div className="mt-4 rounded-[var(--card-radius)] border border-[var(--glass-border)] bg-[var(--bg-elevated)] p-3 shadow-[var(--shadow-sm)]">
              <div className="flex items-start gap-3">
                <div
                  className="h-8 w-8 flex-shrink-0 overflow-hidden rounded-full border border-[var(--glass-border)] bg-[var(--bg-base)]"
                  style={{ width: '2rem', height: '2rem' }}
                >
                  {currentUser?.profileImage ? (
                    <img
                      src={currentUser.profileImage}
                      alt={currentUser.username}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-[var(--text-secondary)]">
                      {currentUser?.username?.[0]?.toUpperCase() || 'U'}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <textarea
                    value={replyContent}
                    onChange={(e) => {
                      setReplyContent(e.target.value);
                      if (commentError) setCommentError('');
                    }}
                    placeholder="Scrivi un commento..."
                    rows={3}
                    className="w-full resize-none rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                  />
                  {commentError && (
                    <p className="mt-2 text-xs text-[var(--danger)]">{commentError}</p>
                  )}
                  <div className="mt-3 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={handleCommentSubmit}
                      disabled={!replyContent.trim()}
                      className="inline-flex items-center gap-2 rounded-full border border-transparent bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white transition-all hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      Invia
                    </button>
                  </div>
                </div>
              </div>

              {localComments.length > 0 && (
                <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
                  {localComments.map((comment) => (
                    <div key={comment._id} className="flex items-start gap-3">
                      <div
                        className="h-8 w-8 flex-shrink-0 overflow-hidden rounded-full border border-[var(--glass-border)] bg-[var(--bg-base)]"
                        style={{ width: '2rem', height: '2rem' }}
                      >
                        {comment.author?.profileImage ? (
                          <img
                            src={comment.author.profileImage}
                            alt={comment.author.username}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-[var(--text-secondary)]">
                            {comment.author?.username?.[0]?.toUpperCase() || 'U'}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {comment.author?.username}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">
                            {timeAgo(comment.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1 whitespace-pre-line text-sm leading-6 text-[var(--text-primary)]">
                          {comment.content}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleReplyToggle(comment._id)}
                          className="mt-2 inline-flex items-center rounded-full border border-transparent px-0 py-0 text-xs font-medium text-[var(--accent)] transition-colors hover:text-[var(--accent-hover)]"
                        >
                          {activeReplyCommentId === comment._id ? 'Annulla risposta' : 'Rispondi'}
                        </button>

                        {activeReplyCommentId === comment._id && (
                          <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--bg-base)] p-3">
                            <textarea
                              value={replyDrafts[comment._id] || ''}
                              onChange={(e) => handleReplyDraftChange(comment._id, e.target.value)}
                              placeholder={`Rispondi a ${comment.author?.username || 'questo commento'}...`}
                              rows={2}
                              className="w-full resize-none rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                            />
                            <div className="mt-3 flex items-center justify-end">
                              <button
                                type="button"
                                onClick={() => handleLocalReplySubmit(comment._id)}
                                disabled={!String(replyDrafts[comment._id] || '').trim()}
                                className="inline-flex items-center gap-2 rounded-full border border-transparent bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition-all hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Send className="h-3.5 w-3.5" />
                                Rispondi
                              </button>
                            </div>
                          </div>
                        )}

                        {Array.isArray(comment.replies) && comment.replies.length > 0 && (
                          <div className="mt-3 space-y-3 border-l border-[var(--border-subtle)] pl-4">
                            {comment.replies.map((reply) => (
                              <div key={reply._id} className="flex items-start gap-3">
                                <div
                                  className="h-7 w-7 flex-shrink-0 overflow-hidden rounded-full border border-[var(--glass-border)] bg-[var(--bg-base)]"
                                  style={{ width: '1.75rem', height: '1.75rem' }}
                                >
                                  {reply.author?.profileImage ? (
                                    <img
                                      src={reply.author.profileImage}
                                      alt={reply.author.username}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-[var(--text-secondary)]">
                                      {reply.author?.username?.[0]?.toUpperCase() || 'U'}
                                    </div>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                                      {reply.author?.username}
                                    </span>
                                    <span className="text-[11px] text-[var(--text-muted)]">
                                      {timeAgo(reply.createdAt)}
                                    </span>
                                  </div>
                                  <div className="mt-1 whitespace-pre-line text-sm leading-6 text-[var(--text-primary)]">
                                    {reply.content}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PostCard;

PostCard.propTypes = {
  post: PropTypes.object,
  className: PropTypes.string,
};
