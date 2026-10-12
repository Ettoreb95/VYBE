import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { useThreadMeta } from '../hooks/useThreadMeta';
import {
  ArrowLeft,
  Heart,
  MessageCircle,
  Share2,
  Send,
  MoreHorizontal,
  Bookmark,
} from 'lucide-react';
import useCurrentUser from '../hooks/useCurrentUser';
import { useLanguage } from '../contexts/LanguageContext';
import { fetchPostById, fetchComments, createComment, toggleLikePost } from '../api/threads';
import { votePoll, exportPollToCSV } from '../api/postApi';
import { getThreadById, getThreadComments } from '../utils/mockExploreAlgorithms';
import PollDisplay from '../components/Feed/PollDisplay';
import MediaDisplay from '../components/Feed/MediaDisplay';
import { useDispatch } from 'react-redux';
import { addPostToFavorites, removePostFromFavorites } from '../redux/userSlice';

const ThreadDetail = () => {
  const { postId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { currentUser } = useCurrentUser();
  const { t } = useLanguage();

  const [post, setPost] = useState(null);
  const [isFavorited, setIsFavorited] = useState(false);
  const [isFavoriting, setIsFavoriting] = useState(false);

  useThreadMeta(post);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyLoading, setReplyLoading] = useState(false);
  const [pollData, setPollData] = useState(null);
  const isPreview =
    location.pathname.startsWith('/preview-') || (postId && String(postId).startsWith('thread-'));
  const favoriteStorageKey = `vybe_post_favs_preview:${currentUser?._id || 'anon'}`;

  const fetchThreadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isPreview =
        location.pathname.startsWith('/preview-') || (postId && postId.startsWith('thread-'));

      if (isPreview) {
        // Mock Data Flow for Preview
        await new Promise((resolve) => setTimeout(resolve, 600)); // Simulate network delay
        const targetId = postId || 'thread-0'; // Default for preview-thread route
        const mockPost = getThreadById(targetId);

        if (!mockPost) {
          throw new Error('Thread not found in mock data');
        }

        const mockComments = getThreadComments(targetId);
        setPost(mockPost);
        setPollData(mockPost.poll || null);
        setComments(mockComments);
      } else {
        // Real API Flow with Mock Fallback for Development
        try {
          const [postData, commentsData] = await Promise.all([
            fetchPostById(postId),
            fetchComments(postId),
          ]);
          setPost(postData);
          setPollData(postData.poll || null);
          setComments(commentsData);
        } catch (apiError) {
          console.warn('API failed, attempting mock fallback:', apiError);

          // Fallback: Generate mock data if API fails (useful for dev/demo)
          const mockPost = getThreadById(postId);
          if (mockPost) {
            setPost(mockPost);
            setPollData(mockPost.poll || null);
            setComments(getThreadComments(postId));
            // Optional: Set a warning state to show "Offline Mode"
          } else {
            throw apiError; // Re-throw if mock also fails
          }
        }
      }
    } catch (err) {
      console.error('Error fetching thread:', err);
      setError(`Impossibile caricare il thread: ${err.message} (ID: ${postId})`);
    } finally {
      setLoading(false);
    }
  }, [postId, location.pathname]);

  useEffect(() => {
    fetchThreadData();
  }, [fetchThreadData]);

  useEffect(() => {
    if (!post) return;
    if (!currentUser) {
      setIsFavorited(false);
      return;
    }

    if (isPreview) {
      try {
        const raw = localStorage.getItem(favoriteStorageKey);
        const parsed = raw ? JSON.parse(raw) : [];
        setIsFavorited(Array.isArray(parsed) ? parsed.includes(post._id) : false);
      } catch (_err) {
        void _err;
        setIsFavorited(false);
      }
      return;
    }

    const list = Array.isArray(currentUser?.favorites) ? currentUser.favorites : [];
    const found = list.some((fav) => {
      const id = typeof fav?.post === 'object' ? fav?.post?._id : fav?.post;
      return id === post._id;
    });
    setIsFavorited(found);
  }, [post, currentUser, isPreview, favoriteStorageKey]);

  const handleLike = async () => {
    if (!post) return;

    // Optimistic update
    const wasLiked = post.isLikedByMe;
    setPost((prev) => ({
      ...prev,
      isLikedByMe: !wasLiked,
      likesCount: wasLiked ? prev.likesCount - 1 : prev.likesCount + 1,
    }));

    // If preview/mock, stop here (mock success)
    if (
      location.pathname.startsWith('/preview-') ||
      (post._id && post._id.toString().startsWith('thread-'))
    ) {
      return;
    }

    try {
      await toggleLikePost(post._id);
    } catch (err) {
      console.error('Error toggling like:', err);
      // Revert on error
      setPost((prev) => ({
        ...prev,
        isLikedByMe: wasLiked,
        likesCount: wasLiked ? prev.likesCount + 1 : prev.likesCount - 1,
      }));
    }
  };

  const handleToggleFavorite = async () => {
    if (!post || !currentUser || isFavoriting) return;
    setIsFavoriting(true);
    const next = !isFavorited;
    setIsFavorited(next);
    const localPostFavsKey = `vybe_post_favs:${currentUser?._id || 'anon'}`;

    if (isPreview) {
      try {
        const raw = localStorage.getItem(favoriteStorageKey);
        const parsed = raw ? JSON.parse(raw) : [];
        const set = new Set(
          Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [],
        );
        if (next) set.add(post._id);
        else set.delete(post._id);
        localStorage.setItem(favoriteStorageKey, JSON.stringify(Array.from(set)));
        window.dispatchEvent(new CustomEvent('vybe:favoritesChanged'));
      } catch (_err) {
        void _err;
      } finally {
        setIsFavoriting(false);
      }
      return;
    }

    try {
      if (next) {
        await dispatch(addPostToFavorites(post._id)).unwrap();
      } else {
        await dispatch(removePostFromFavorites(post._id)).unwrap();
      }
      try {
        const raw = localStorage.getItem(localPostFavsKey);
        const parsed = raw ? JSON.parse(raw) : [];
        const set = new Set(
          Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [],
        );
        if (next) set.add(post._id);
        else set.delete(post._id);
        localStorage.setItem(localPostFavsKey, JSON.stringify(Array.from(set)));
      } catch (_err) {
        void _err;
      }
      window.dispatchEvent(new CustomEvent('vybe:favoritesChanged'));
    } catch (_err) {
      void _err;
      setIsFavorited(!next);
    } finally {
      setIsFavoriting(false);
    }
  };

  const handleReplySubmit = async () => {
    if (!replyContent.trim()) return;

    setReplyLoading(true);

    // Mock reply for preview
    if (
      location.pathname.startsWith('/preview-') ||
      (post && post._id && post._id.toString().startsWith('thread-'))
    ) {
      setTimeout(() => {
        const newComment = {
          _id: `new-comment-${Date.now()}`,
          content: replyContent,
          author: currentUser || { username: 'Guest', profileImage: null },
          createdAt: new Date().toISOString(),
          likesCount: 0,
          isLikedByMe: false,
        };
        setComments((prev) => [newComment, ...prev]);
        setReplyContent('');
        setPost((prev) => ({
          ...prev,
          commentsCount: (prev.commentsCount || 0) + 1,
        }));
        setReplyLoading(false);
      }, 500);
      return;
    }

    try {
      const newComment = await createComment(postId, replyContent, post?.topic);

      // Optimistic update: add new comment to the top
      setComments((prev) => [newComment, ...prev]);
      setReplyContent('');

      // Update comment count on post
      setPost((prev) => ({
        ...prev,
        commentsCount: (prev.commentsCount || 0) + 1,
      }));
    } catch (err) {
      console.error('Error creating reply:', err);
      // Could show a toast here
    } finally {
      setReplyLoading(false);
    }
  };

  const handleVote = async (optionId) => {
    if (!currentUser) return; // Should prompt login?

    try {
      // Optimistic update
      setPollData((prev) => ({
        ...prev,
        options: prev.options.map((opt) =>
          opt._id === optionId
            ? { ...opt, votes: [...(opt.votes || []), { user: currentUser._id }] }
            : opt,
        ),
      }));

      if (!location.pathname.startsWith('/preview-') && !postId.startsWith('thread-')) {
        await votePoll(post._id, optionId);
      }
    } catch (error) {
      console.error('Failed to vote', error);
      // Revert optimistic update if needed
      setPollData(post.poll); // Revert to original
    }
  };

  const handleExportCSV = async () => {
    try {
      const blob = await exportPollToCSV(post._id);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `sondaggio_results_${post._id}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (error) {
      console.error('Failed to export CSV', error);
    }
  };

  const formatRelativeTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);

    if (diffInSeconds < 60) return `${diffInSeconds}s`;
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `${diffInMinutes}m`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d`;
  };

  const getAvatarSizeStyle = (size) => {
    switch (size) {
      case 'w-12 h-12':
        return { width: '3rem', height: '3rem' };
      case 'w-8 h-8':
        return { width: '2rem', height: '2rem' };
      case 'w-10 h-10':
      default:
        return { width: '2.5rem', height: '2.5rem' };
    }
  };

  const renderAvatar = (user, size = 'w-10 h-10') => {
    if (!user) return null;
    const avatarSizeStyle = getAvatarSizeStyle(size);

    if (user.profileImage) {
      return (
        <img
          src={user.profileImage}
          alt={user.username}
          className="rounded-full object-cover border border-[var(--border-subtle)]"
          style={avatarSizeStyle}
        />
      );
    }

    return (
      <div
        className="rounded-full bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] font-bold uppercase border border-[var(--border-subtle)]"
        style={avatarSizeStyle}
      >
        {user.username?.[0] || 'U'}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] flex items-center justify-center p-4">
        <div className="bg-[var(--error-soft)] border border-[var(--error)] rounded-xl p-6 text-center max-w-md w-full">
          <p className="text-[var(--error)] mb-4">{error}</p>
          <button
            onClick={fetchThreadData}
            className="px-4 py-2 bg-[var(--error)] text-white rounded-lg hover:opacity-90 transition-opacity"
          >
            Riprova
          </button>
          <div className="mt-4">
            <Link
              to="/"
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-sm underline"
            >
              Torna alla Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] flex items-center justify-center p-4">
        <div className="text-center">
          <h2 className="text-xl font-bold text-[var(--text-primary)] mb-2">Thread non trovato</h2>
          <p className="text-[var(--text-muted)] mb-4">
            Il post che stai cercando non esiste o è stato rimosso.
          </p>
          <Link
            to="/"
            className="px-4 py-2 bg-[var(--accent)] text-white rounded-lg hover:bg-[var(--accent-hover)] transition-colors"
          >
            Torna alla Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-base)] pb-[calc(var(--page-bottom-safe)+1rem)]">
      <div className="mx-auto flex w-full max-w-2xl flex-col px-3 pt-3 sm:px-0 sm:pt-0 sm:border-x sm:border-[var(--border)]">
        {/* 1. STICKY HEADER */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 rounded-t-2xl border border-[var(--border)] bg-[var(--bg-base)]/90 px-4 py-3 shadow-[var(--shadow-sm)] backdrop-blur-md sm:rounded-none sm:border-x-0 sm:border-t-0 sm:shadow-none sm:px-5">
          <button
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition-colors"
            aria-label="Indietro"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">Thread</h1>
          <div className="w-9"></div> {/* Spacer for alignment */}
        </div>

        <div className="flex-1 px-0 py-4 sm:px-5 sm:py-5">
          {/* 2. POST ORIGINALE */}
          <div className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)] sm:p-5">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Link to={`/profile/${post.author?.username}`}>
                  {renderAvatar(post.author, 'w-12 h-12')}
                </Link>
                <div className="min-w-0">
                  <Link
                    to={`/profile/${post.author?.username}`}
                    className="block break-words font-bold text-[var(--text-primary)] hover:underline"
                  >
                    {post.author?.name || post.author?.username}
                  </Link>
                  <span className="block break-words text-sm leading-relaxed text-[var(--text-muted)]">
                    @{post.author?.username} • {formatRelativeTime(post.createdAt)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <MoreHorizontal size={20} />
              </button>
            </div>

            <div className="mb-4 whitespace-pre-wrap text-base text-[var(--text-primary)] sm:text-lg">
              {post.content}
            </div>

            {/* Tags Section */}
            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {post.tags.map((tag, index) => (
                  <span
                    key={index}
                    className="px-3 py-1 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] text-sm font-medium"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Poll Section */}
            {pollData && (
              <div className="mb-4">
                <PollDisplay
                  poll={pollData}
                  postId={post._id}
                  currentUser={currentUser}
                  onVote={handleVote}
                  onExport={handleExportCSV}
                  isAuthor={currentUser?._id === post.author?._id}
                />
              </div>
            )}

            {/* Media Section */}
            {(post.mediaUrl || post.link) && (
              <div className="mb-4">
                <MediaDisplay
                  mediaUrl={post.mediaUrl}
                  mediaType={post.mediaType}
                  link={post.link}
                  title={post.title}
                />
              </div>
            )}

            {post.image && !post.mediaUrl && (
              <div className="mb-4 rounded-xl overflow-hidden border border-[var(--border)]">
                <img src={post.image} alt="Post content" className="w-full h-auto object-cover" />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--border)] pt-3">
              <button
                onClick={handleLike}
                className={`flex items-center gap-2 text-sm font-medium transition-colors ${post.isLikedByMe ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--accent)]'}`}
              >
                <Heart size={20} fill={post.isLikedByMe ? 'currentColor' : 'none'} />
                <span>{post.likesCount || 0}</span>
              </button>

              <button className="flex items-center gap-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                <MessageCircle size={20} />
                <span>{post.commentsCount || 0}</span>
              </button>

              <button className="flex items-center gap-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                <Share2 size={20} />
              </button>

              <button
                onClick={handleToggleFavorite}
                disabled={!currentUser || isFavoriting}
                className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                  isFavorited
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                } ${!currentUser ? 'opacity-50 cursor-not-allowed' : ''}`}
                aria-label={
                  isFavorited
                    ? t('favorites.remove', undefined, 'Rimuovi dai preferiti')
                    : t('favorites.add', undefined, 'Aggiungi ai preferiti')
                }
                title={
                  isFavorited
                    ? t('favorites.remove', undefined, 'Rimuovi dai preferiti')
                    : t('favorites.add', undefined, 'Aggiungi ai preferiti')
                }
              >
                <Bookmark size={20} fill={isFavorited ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          {/* 3. DIVISORE */}
          <div className="relative flex items-center justify-center mb-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[var(--border)]"></div>
            </div>
            <div className="relative bg-[var(--bg-base)] px-4 text-sm font-medium text-[var(--text-muted)]">
              {comments.length} risposte
            </div>
          </div>

          {/* 4. LISTA RISPOSTE */}
          <div className="space-y-4 pb-[calc(var(--page-bottom-safe)+9rem)] sm:pb-[calc(var(--page-bottom-safe)+8rem)]">
            {comments.length > 0 ? (
              comments.map((comment) => (
                <div
                  key={comment._id}
                  className="mb-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-3 shadow-[var(--shadow-sm)]"
                >
                  <div className="flex gap-3">
                    <Link to={`/profile/${comment.author?.username}`} className="flex-shrink-0">
                      {renderAvatar(comment.author, 'w-8 h-8')}
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="mb-1 flex flex-wrap items-start justify-between gap-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 overflow-hidden">
                          <Link
                            to={`/profile/${comment.author?.username}`}
                            className="break-words text-sm font-bold text-[var(--text-primary)] hover:underline"
                          >
                            {comment.author?.username}
                          </Link>
                          <span className="shrink-0 text-xs text-[var(--text-muted)]">
                            • {formatRelativeTime(comment.createdAt)}
                          </span>
                        </div>
                      </div>

                      <p className="text-[var(--text-primary)] text-sm mb-2 whitespace-pre-wrap break-words">
                        {comment.content}
                      </p>

                      <div className="flex items-center gap-4">
                        <button className="flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors">
                          <Heart size={14} />
                          <span>{comment.likesCount || 0}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-[var(--text-muted)]">
                Nessuna risposta ancora. Sii il primo a rispondere!
              </div>
            )}
          </div>
        </div>

        {/* 5. BOX RISPOSTA STICKY BOTTOM */}
        {currentUser && (
          <div className="fixed bottom-[var(--app-bottom-offset)] left-0 right-0 z-40 border-t border-[var(--border)] bg-[var(--bg-base)]/95 px-3 py-3 shadow-[0_-6px_20px_rgba(0,0,0,0.06)] backdrop-blur-md sm:px-4">
            <div className="mx-auto flex max-w-2xl items-end gap-3">
              <div
                className="rounded-full overflow-hidden flex-shrink-0 bg-[var(--bg-card)]"
                style={{ width: '2rem', height: '2rem' }}
              >
                {currentUser.profileImage ? (
                  <img
                    src={currentUser.profileImage}
                    alt={currentUser.username}
                    className="w-full h-full object-cover"
                    style={{ width: '100%', height: '100%' }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[var(--accent)] text-white text-xs font-bold">
                    {currentUser.username?.substring(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-1 items-end gap-2">
                <textarea
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  placeholder={t('threads.replyPlaceholder')}
                  className="h-10 min-h-[40px] max-h-32 min-w-0 flex-1 resize-none rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 py-2 text-sm leading-5 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  rows={1}
                />
                <button
                  onClick={handleReplySubmit}
                  disabled={!replyContent.trim() || replyLoading}
                  className="flex h-10 shrink-0 aspect-square items-center justify-center rounded-xl bg-[var(--accent)] p-2 text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {replyLoading ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Send size={18} />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ThreadDetail;
