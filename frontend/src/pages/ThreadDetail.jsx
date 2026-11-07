import { useState, useEffect, useCallback, useRef } from 'react';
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
  Flag,
  X,
  Link2,
  ChevronRight,
  Telescope,
} from 'lucide-react';
import useCurrentUser from '../hooks/useCurrentUser';
import { useLanguage } from '../contexts/LanguageContext';
import { fetchPostById, fetchComments, createComment, toggleLikePost } from '../api/threads';
import { likeComment } from '../api/commentApi';
import {
  votePoll,
  exportPollToCSV,
  sharePost as sharePostApi,
  unsharePost as unsharePostApi,
  createReport,
} from '../api/postApi';
import { getThreadById, getThreadComments } from '../utils/mockExploreAlgorithms';
import { getVisionHorizonOption } from '../utils/visionHorizon';
import PollDisplay from '../components/Feed/PollDisplay';
import MediaDisplay from '../components/Feed/MediaDisplay';
import { useDispatch, useSelector } from 'react-redux';
import {
  toggleBookmark,
  addBookmarkOptimistic,
  removeBookmarkOptimistic,
} from '../redux/bookmarksSlice';
import { useToast } from '../components/ToastProvider';

const EMPTY_ARRAY = [];

const ThreadDetail = () => {
  const { postId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { currentUser, isInitialized } = useCurrentUser();
  const { t } = useLanguage();
  const toast = useToast();

  const [post, setPost] = useState(null);
  const [isFavorited, setIsFavorited] = useState(false);
  const [isFavoriting, setIsFavoriting] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [hasShared, setHasShared] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportTarget, setReportTarget] = useState({ type: 'post', id: null });
  const [commentMenuOpenId, setCommentMenuOpenId] = useState(null);
  const [replyingToCommentId, setReplyingToCommentId] = useState(null);
  const [inlineReplyContent, setInlineReplyContent] = useState('');
  const [inlineReplyLoading, setInlineReplyLoading] = useState(false);
  const [commentReplies, setCommentReplies] = useState({});
  const menuRef = useRef(null);

  useThreadMeta(post);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyLoading, setReplyLoading] = useState(false);
  const [pollData, setPollData] = useState(null);
  const replyTextareaRef = useRef(null);
  const bookmarkedIds = useSelector((s) => s.bookmarks?.bookmarkedIds ?? EMPTY_ARRAY);
  const isPreview =
    location.pathname.startsWith('/preview-') || (postId && String(postId).startsWith('thread-'));
  const favoriteStorageKey = `vybe_post_favs_preview:${currentUser?._id || 'anon'}`;
  const likeStorageKey = `vybe_liked_posts_preview:${currentUser?._id || 'anon'}`;
  // Post sorgente di un'integrazione: può arrivare popolato (oggetto) o come id grezzo.
  const integrationSourceRaw = post?.integrationSourcePost;
  const integrationSource = !integrationSourceRaw
    ? null
    : typeof integrationSourceRaw === 'string'
      ? { _id: integrationSourceRaw }
      : integrationSourceRaw._id
        ? integrationSourceRaw
        : null;
  const integrationSourceLabel = integrationSource
    ? integrationSource.title?.trim() ||
      String(integrationSource.content || '')
        .trim()
        .slice(0, 90) ||
      'Thread originale'
    : '';
  // Orizzonte temporale dei post "visione" (es. "1 anno").
  const visionHorizonOption =
    post?.topic === 'visione' ? getVisionHorizonOption(post.visionHorizon) : null;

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
      let isFav = false;
      try {
        const raw = localStorage.getItem(favoriteStorageKey);
        const parsed = raw ? JSON.parse(raw) : [];
        isFav = Array.isArray(parsed) ? parsed.includes(post._id) : false;
      } catch (_err) {
        void _err;
      }
      setIsFavorited(isFav);
      if (isFav) {
        dispatch(addBookmarkOptimistic(post._id));
      } else {
        dispatch(removeBookmarkOptimistic(post._id));
      }
      return;
    }

    // Real mode: sync from Redux bookmarks slice
    setIsFavorited(bookmarkedIds.includes(post._id));
  }, [post, currentUser, isPreview, favoriteStorageKey, bookmarkedIds]);

  // Sync like state from localStorage for preview/mock posts
  useEffect(() => {
    if (!post || !isPreview) return;
    try {
      const raw = localStorage.getItem(likeStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      const liked = Array.isArray(parsed) ? parsed.includes(post._id) : false;
      if (liked !== post.isLikedByMe) {
        setPost((prev) => ({
          ...prev,
          isLikedByMe: liked,
          likesCount: liked ? (prev.likesCount || 0) + 1 : prev.likesCount,
        }));
      }
    } catch (_err) {
      void _err;
    }
  }, [post?._id, isPreview, likeStorageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync shared state from localStorage for preview/mock posts
  useEffect(() => {
    if (!post || !isPreview || !currentUser) return;
    try {
      const sharedKey = `vybe_shared_posts_preview:${currentUser._id}`;
      const raw = localStorage.getItem(sharedKey);
      const parsed = raw ? JSON.parse(raw) : [];
      const shared = Array.isArray(parsed) ? parsed.some((p) => p?._id === post._id) : false;
      setHasShared(shared);
    } catch (_err) {
      void _err;
    }
  }, [post?._id, isPreview, currentUser]);

  const handleLike = async () => {
    if (!post) return;
    if (!currentUser) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    // Optimistic update
    const wasLiked = post.isLikedByMe;
    setPost((prev) => ({
      ...prev,
      isLikedByMe: !wasLiked,
      likesCount: wasLiked ? prev.likesCount - 1 : prev.likesCount + 1,
    }));

    // If preview/mock, save to localStorage and stop
    if (
      location.pathname.startsWith('/preview-') ||
      (post._id && post._id.toString().startsWith('thread-'))
    ) {
      try {
        const raw = localStorage.getItem(likeStorageKey);
        const parsed = raw ? JSON.parse(raw) : [];
        const set = new Set(
          Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [],
        );
        if (!wasLiked) set.add(post._id);
        else set.delete(post._id);
        localStorage.setItem(likeStorageKey, JSON.stringify(Array.from(set)));
      } catch (_err) {
        void _err;
      }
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

    if (isPreview) {
      setIsFavorited(next);
      if (next) {
        dispatch(addBookmarkOptimistic(post._id));
      } else {
        dispatch(removeBookmarkOptimistic(post._id));
      }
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

    // Real mode: use bookmarks slice (syncs with BottomNav)
    try {
      await dispatch(toggleBookmark(post._id)).unwrap();
      // isFavorited is synced via useEffect from bookmarkedIds
    } catch (_err) {
      void _err;
      setIsFavorited(!next);
    } finally {
      setIsFavoriting(false);
    }
  };

  const handleShare = async () => {
    if (!post || isSharing) return;
    if (!currentUser) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    // Helper to read/write shared preview posts in localStorage
    const sharedKey = `vybe_shared_posts_preview:${currentUser?._id || 'anon'}`;
    const getPreviewShared = () => {
      try {
        const raw = localStorage.getItem(sharedKey);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.filter((v) => v && typeof v === 'object') : [];
      } catch (_err) {
        return [];
      }
    };
    const setPreviewShared = (list) => {
      try {
        localStorage.setItem(sharedKey, JSON.stringify(list));
      } catch (_err) {
        void _err;
      }
    };

    if (isPreview) {
      const list = getPreviewShared();
      const alreadyShared = list.some((p) => p._id === post._id);

      if (alreadyShared) {
        // Unshare
        const updated = list.filter((p) => p._id !== post._id);
        setPreviewShared(updated);
        setHasShared(false);
        return;
      }

      // Share
      const sharedAt = new Date().toISOString();
      list.unshift({ ...post, sharedAt, isSharedPreview: true });
      setPreviewShared(list);
      setHasShared(true);
      try {
        if (navigator.share) {
          await navigator.share({
            title: post.author?.username || 'VYBE',
            text: post.content,
            url: window.location.href,
          });
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(window.location.href);
        }
      } catch (_err) {
        void _err;
      }
      return;
    }

    // Real mode: toggle share/unshare via API
    setIsSharing(true);
    try {
      if (hasShared) {
        await unsharePostApi(post._id);
        setHasShared(false);
      } else {
        await sharePostApi(post._id);
        setHasShared(true);
        try {
          if (navigator.clipboard) {
            await navigator.clipboard.writeText(window.location.href);
          }
        } catch (_err) {
          void _err;
        }
      }
    } catch (err) {
      console.error('Error toggling share:', err);
    } finally {
      setIsSharing(false);
    }
  };

  // Close menu when clicking outside
  useEffect(() => {
    if (!menuOpen && !commentMenuOpenId) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
      if (!e.target.closest('[data-comment-menu]')) {
        setCommentMenuOpenId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen, commentMenuOpenId]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.addToast('Link copiato negli appunti', 'success');
    } catch (_err) {
      // Fallback
      try {
        const ta = document.createElement('textarea');
        ta.value = window.location.href;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast.addToast('Link copiato negli appunti', 'success');
      } catch (_e) {
        toast.addToast('Impossibile copiare il link', 'error');
      }
    }
    setMenuOpen(false);
  };

  const handleShareExternal = async () => {
    setMenuOpen(false);
    try {
      if (navigator.share) {
        await navigator.share({
          title: post?.author?.username || 'VYBE',
          text: post?.content || '',
          url: window.location.href,
        });
      } else {
        await handleCopyLink();
      }
    } catch (_err) {
      void _err;
    }
  };

  const handleOpenReport = () => {
    if (!currentUser) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setReportReason('');
    setReportDescription('');
    setReportTarget({ type: 'post', id: post?._id || null });
    setMenuOpen(false);
    setReportModalOpen(true);
  };

  const handleSubmitReport = async () => {
    if (!reportReason.trim() || !reportTarget.id) return;
    setReportSubmitting(true);
    try {
      await createReport({
        targetType: reportTarget.type,
        targetId: reportTarget.id,
        reason: reportReason,
        description: reportDescription.trim() || undefined,
      });
      toast.addToast('Segnalazione inviata. Grazie per il tuo aiuto.', 'success');
      setReportModalOpen(false);
    } catch (err) {
      console.error('Error submitting report:', err);
      const msg = err?.response?.data?.message || 'Impossibile inviare la segnalazione';
      if (msg.toLowerCase().includes('already')) {
        toast.addToast('Hai già segnalato questo contenuto', 'info');
        setReportModalOpen(false);
      } else {
        toast.addToast(msg, 'error');
      }
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleCommentClick = () => {
    if (!currentUser) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    const el = replyTextareaRef.current;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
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
      // `POST /comments/create` risponde `{ success, comment, message, moderation }`.
      // Senza `comment` (es. moderazione 'hide') la risposta NON è un commento
      // visualizzabile e non deve essere accodata alla lista.
      const data = await createComment(postId, replyContent, post?.topic);
      const newComment = data?.comment;
      if (!newComment) {
        setReplyContent('');
        return;
      }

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

  const handleLikeComment = async (comment) => {
    if (!currentUser) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    const previouslyLiked = comment.isLikedByMe;
    const previousCount = comment.likesCount || comment.likes?.length || 0;

    // Optimistic update
    setComments((prev) =>
      prev.map((c) =>
        c._id === comment._id
          ? {
              ...c,
              isLikedByMe: !previouslyLiked,
              likesCount: previouslyLiked ? previousCount - 1 : previousCount + 1,
            }
          : c,
      ),
    );

    // Skip API call for preview/mock threads
    if (isPreview) return;

    try {
      const data = await likeComment(comment._id);
      setComments((prev) =>
        prev.map((c) =>
          c._id === comment._id
            ? {
                ...c,
                likesCount: data.likesCount,
                isLikedByMe: Array.isArray(data.likes) && data.likes.includes(currentUser._id),
              }
            : c,
        ),
      );
    } catch (err) {
      console.error('Failed to like comment', err);
      // Revert optimistic update
      setComments((prev) =>
        prev.map((c) =>
          c._id === comment._id
            ? { ...c, isLikedByMe: previouslyLiked, likesCount: previousCount }
            : c,
        ),
      );
    }
  };

  const handleReplyToComment = (comment) => {
    if (!currentUser) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    const username = comment.author?.username || '';
    setInlineReplyContent(`@${username} `);
    setReplyingToCommentId((prev) => (prev === comment._id ? null : comment._id));
  };

  const handleInlineReplySubmit = async () => {
    if (!inlineReplyContent.trim() || !replyingToCommentId) return;

    const parentId = replyingToCommentId;

    setInlineReplyLoading(true);

    if (
      location.pathname.startsWith('/preview-') ||
      (post && post._id && post._id.toString().startsWith('thread-'))
    ) {
      setTimeout(() => {
        const newReply = {
          _id: `new-reply-${Date.now()}`,
          content: inlineReplyContent,
          author: currentUser || { username: 'Guest', profileImage: null },
          createdAt: new Date().toISOString(),
          likesCount: 0,
          isLikedByMe: false,
        };
        setCommentReplies((prev) => ({
          ...prev,
          [parentId]: [...(prev[parentId] || []), newReply],
        }));
        setPost((prev) => ({
          ...prev,
          commentsCount: (prev.commentsCount || 0) + 1,
        }));
        setInlineReplyContent('');
        setReplyingToCommentId(null);
        setInlineReplyLoading(false);
      }, 500);
      return;
    }

    try {
      // `POST /comments/create` risponde `{ success, comment, moderation }`:
      // estrarre `comment`; senza di esso la risposta non è un commento.
      const data = await createComment(postId, inlineReplyContent, post?.topic);
      const newComment = data?.comment;
      if (!newComment) {
        setInlineReplyContent('');
        setReplyingToCommentId(null);
        return;
      }
      setCommentReplies((prev) => ({
        ...prev,
        [parentId]: [...(prev[parentId] || []), newComment],
      }));
      setPost((prev) => ({
        ...prev,
        commentsCount: (prev.commentsCount || 0) + 1,
      }));
      setInlineReplyContent('');
      setReplyingToCommentId(null);
    } catch (err) {
      console.error('Error creating inline reply:', err);
      toast.addToast('Impossibile pubblicare la risposta', 'error');
    } finally {
      setInlineReplyLoading(false);
    }
  };

  const handleOpenCommentReport = (comment) => {
    if (!currentUser) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setReportReason('');
    setReportDescription('');
    setReportTarget({ type: 'comment', id: comment._id });
    setCommentMenuOpenId(null);
    setReportModalOpen(true);
  };

  const handleVote = async (optionId) => {
    if (!currentUser) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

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

        {/* Guest banner: shown when not authenticated */}
        {!currentUser && isInitialized && !isPreview && (
          <div className="flex flex-col gap-3 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[var(--text-primary)]">
              Stai visualizzando come ospite. <span className="font-medium">Accedi</span> per
              mettere mi piace, commentare e interagire.
            </p>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => navigate('/login', { state: { from: location.pathname } })}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
              >
                Accedi
              </button>
              <button
                type="button"
                onClick={() => navigate('/signup', { state: { from: location.pathname } })}
                className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
              >
                Registrati
              </button>
            </div>
          </div>
        )}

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
              <div className="relative shrink-0" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label="Opzioni"
                >
                  <MoreHorizontal size={20} />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-modal)]">
                    <button
                      type="button"
                      onClick={handleShareExternal}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Share2 size={18} />
                      <span>Condividi esternamente</span>
                    </button>
                    <div className="h-px bg-[var(--border)]" />
                    <button
                      type="button"
                      onClick={handleOpenReport}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-[var(--error)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Flag size={18} />
                      <span>Segnala thread</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {(post.topic === 'visione' || post.topic === 'fonte') && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {post.topic === 'visione' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-soft)] bg-[var(--accent-soft)]/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                    <Telescope className="h-3 w-3" />
                    {t('feed.categories.visione', 'Visione')}
                    {visionHorizonOption && (
                      <span className="normal-case tracking-normal opacity-80">
                        · {t(visionHorizonOption.labelKey, visionHorizonOption.fallback)}
                      </span>
                    )}
                  </span>
                )}
                {post.topic === 'fonte' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-soft)] bg-[var(--accent-soft)]/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--accent)]">
                    <Link2 className="h-3 w-3" />
                    {t('feed.categories.fonte', 'Fonte')}
                  </span>
                )}
              </div>
            )}

            <div className="mb-4 whitespace-pre-wrap text-base text-[var(--text-primary)] sm:text-lg">
              {post.content}
            </div>

            {/* Collegamento al thread originale (post integrazione) */}
            {integrationSource && (
              <Link
                to={`/thread/${integrationSource._id}`}
                className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--accent-soft)] bg-[var(--accent-soft)]/20 px-3 py-2.5 transition-colors hover:bg-[var(--accent-soft)]/35"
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

              <button
                onClick={handleCommentClick}
                className="flex items-center gap-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                <MessageCircle size={20} />
                <span>{post.commentsCount || 0}</span>
              </button>

              <button
                onClick={handleShare}
                disabled={isSharing}
                className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                  hasShared
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Share2
                  size={20}
                  className={hasShared ? 'fill-[var(--accent)] stroke-[var(--accent)]' : ''}
                />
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
                        <button
                          onClick={() => handleLikeComment(comment)}
                          aria-label={comment.isLikedByMe ? 'Rimuovi mi piace' : 'Metti mi piace'}
                          className={`flex items-center gap-1 text-xs font-medium transition-colors focus:outline-none ${
                            comment.isLikedByMe
                              ? 'text-[var(--accent)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--accent)]'
                          }`}
                        >
                          <Heart size={14} className={comment.isLikedByMe ? 'fill-current' : ''} />
                          <span>{comment.likesCount || comment.likes?.length || 0}</span>
                        </button>
                        <button
                          onClick={() => handleReplyToComment(comment)}
                          className="flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors focus:outline-none"
                        >
                          <MessageCircle size={14} />
                          <span>Rispondi</span>
                        </button>
                        <div className="relative ml-auto" data-comment-menu>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setCommentMenuOpenId((prev) =>
                                prev === comment._id ? null : comment._id,
                              );
                            }}
                            aria-label="Opzioni commento"
                            className="flex items-center justify-center rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors focus:outline-none"
                          >
                            <MoreHorizontal size={16} />
                          </button>
                          {commentMenuOpenId === comment._id && (
                            <div
                              className="absolute right-0 bottom-full mb-1 z-30 min-w-[160px] rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] py-1 shadow-[var(--shadow-modal)]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => handleOpenCommentReport(comment)}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                              >
                                <Flag size={14} />
                                Segnala commento
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {replyingToCommentId === comment._id && (
                        <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-3">
                          <textarea
                            value={inlineReplyContent}
                            onChange={(e) => setInlineReplyContent(e.target.value)}
                            placeholder="Scrivi la tua risposta..."
                            rows={3}
                            autoFocus
                            className="mb-2 w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setReplyingToCommentId(null);
                                setInlineReplyContent('');
                              }}
                              disabled={inlineReplyLoading}
                              className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
                            >
                              Annulla
                            </button>
                            <button
                              type="button"
                              onClick={handleInlineReplySubmit}
                              disabled={!inlineReplyContent.trim() || inlineReplyLoading}
                              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {inlineReplyLoading ? 'Invio...' : 'Rispondi'}
                            </button>
                          </div>
                        </div>
                      )}

                      {Array.isArray(commentReplies[comment._id]) &&
                        commentReplies[comment._id].length > 0 && (
                          <div className="mt-3 space-y-2 border-l-2 border-[var(--border)] pl-3">
                            {commentReplies[comment._id].map((reply) => (
                              <div
                                key={reply._id}
                                className="rounded-lg bg-[var(--bg-surface)] p-3"
                              >
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-sm font-bold text-[var(--text-primary)]">
                                    {reply.author?.username || 'Utente'}
                                  </span>
                                  <span className="text-xs text-[var(--text-muted)]">
                                    • {formatRelativeTime(reply.createdAt)}
                                  </span>
                                </div>
                                <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap break-words">
                                  {reply.content}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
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
          <div className="fixed bottom-[calc(var(--mobile-nav-height)+2.5rem)] left-0 right-0 z-40 border-t border-[var(--border)] bg-[var(--bg-base)]/95 px-3 py-3 shadow-[0_-6px_20px_rgba(0,0,0,0.06)] backdrop-blur-md sm:px-4">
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
                  ref={replyTextareaRef}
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

      {/* Report Modal */}
      {reportModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-4 sm:items-center"
          onClick={() => !reportSubmitting && setReportModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {reportTarget.type === 'comment' ? 'Segnala commento' : 'Segnala thread'}
              </h2>
              <button
                type="button"
                onClick={() => !reportSubmitting && setReportModalOpen(false)}
                className="rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                aria-label="Chiudi"
              >
                <X size={20} />
              </button>
            </div>
            <p className="mb-4 text-sm text-[var(--text-muted)]">
              Seleziona il motivo della segnalazione. Il nostro team la esaminerà.
            </p>
            <div className="mb-4 flex flex-col gap-2">
              {[
                'Spam',
                'Contenuto violento o di odio',
                'Molestie o bullismo',
                'Informazioni false',
                'Violazione del copyright',
                'Altro',
              ].map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setReportReason(reason)}
                  className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                    reportReason === reason
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
            <textarea
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              placeholder="Dettagli aggiuntivi (opzionale)"
              rows={3}
              className="mb-4 w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                disabled={reportSubmitting}
                className="rounded-lg px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleSubmitReport}
                disabled={!reportReason.trim() || reportSubmitting}
                className="rounded-lg bg-[var(--error)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {reportSubmitting ? 'Invio...' : 'Invia segnalazione'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ThreadDetail;
