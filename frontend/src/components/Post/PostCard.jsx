import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toggleLike } from '../../redux/postSlice';
import * as favoritesApi from '../../api/favoritesApi';
import { Heart, MessageCircle, Share2, Bookmark } from 'lucide-react';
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

const PostCard = ({ post, className = '' }) => {
  const dispatch = useDispatch();
  const { currentUser } = useSelector((s) => s.user);
  const [isBookmarking, setIsBookmarking] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const isLiked = useMemo(() => {
    if (post.likes) {
      return post.likes.some((u) => (u?._id || u)?.toString?.() === currentUser?._id);
    }
    return post.isLikedByMe;
  }, [post.likes, post.isLikedByMe, currentUser?._id]);

  useEffect(() => {
    if (!currentUser) {
      setBookmarked(false);
      return;
    }
    try {
      const key = `vybe_post_favs:${currentUser._id}`;
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      setBookmarked(Array.isArray(parsed) ? parsed.includes(post._id) : false);
    } catch (_err) {
      void _err;
      setBookmarked(false);
    }
  }, [currentUser, post._id]);

  const handleLike = () => {
    dispatch(toggleLike(post._id));
  };

  const handleBookmark = async () => {
    if (!currentUser) return;
    setIsBookmarking(true);
    try {
      if (bookmarked) {
        await favoritesApi.removeFavorite(post._id);
        setBookmarked(false);
      } else {
        await favoritesApi.addFavorite(post._id);
        setBookmarked(true);
      }
      try {
        const key = `vybe_post_favs:${currentUser._id}`;
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        const set = new Set(
          Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [],
        );
        if (bookmarked) set.delete(post._id);
        else set.add(post._id);
        localStorage.setItem(key, JSON.stringify(Array.from(set)));
      } catch (_err) {
        void _err;
      }
      window.dispatchEvent(new CustomEvent('vybe:favoritesChanged'));
    } finally {
      setIsBookmarking(false);
    }
  };

  const handleShare = async () => {
    try {
      const url = window.location.origin + '/post/' + post._id;
      await navigator.clipboard.writeText(url);
    } catch (_err) {
      void _err;
    }
  };

  return (
    <div
      className={`${className} bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-4 shadow-[var(--shadow-card)] transition-all`}
    >
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-full overflow-hidden border border-[var(--border-medium)] bg-[var(--bg-elevated)] flex-shrink-0">
          {post.author?.profileImage ? (
            <img
              src={post.author.profileImage}
              alt={post.author?.username}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-[var(--text-secondary)] text-sm font-semibold">
              {post.author?.username?.[0]?.toUpperCase() || 'U'}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[var(--text-primary)]">
              {post.author?.username}
            </span>
            <span className="text-[var(--text-muted)] text-xs">
              · {timeAgo(post.createdAt || post._id)}
            </span>
          </div>
          {post.title && (
            <div className="mt-1 font-semibold text-[var(--text-primary)]">{post.title}</div>
          )}
          {post.content && (
            <div className="mt-1 text-[var(--text-primary)] whitespace-pre-wrap">
              {post.content}
            </div>
          )}

          {post.mediaType === 'image' && post.mediaUrl && (
            <div className="mt-3 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
              <img src={post.mediaUrl} alt="" className="w-full h-auto object-cover" />
            </div>
          )}
          {post.mediaType === 'video' && post.mediaUrl && (
            <div className="mt-3 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
              <video src={post.mediaUrl} controls className="w-full h-auto" />
            </div>
          )}
          {post.mediaType === 'link' && post.link?.preview && (
            <a
              href={post.link.url}
              target="_blank"
              rel="noreferrer"
              className="mt-3 block border border-[var(--border-subtle)] rounded-[var(--radius-md)] overflow-hidden hover:bg-[var(--bg-hover)] transition-colors"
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
              <div className="p-3">
                <div className="font-semibold text-[var(--text-primary)] line-clamp-1">
                  {post.link.preview.title}
                </div>
                <div className="text-[var(--text-secondary)] text-sm line-clamp-2">
                  {post.link.preview.description}
                </div>
                <div className="text-[var(--text-muted)] text-xs mt-1">
                  {post.link.preview.siteName}
                </div>
              </div>
            </a>
          )}

          <div className="mt-3 flex items-center gap-4">
            <button
              onClick={handleLike}
              className={`flex items-center gap-1.5 text-sm transition-all ${isLiked ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              <span
                className={`p-2 rounded-full transition-transform ${isLiked ? 'bg-[var(--accent-soft)] scale-105' : 'hover:bg-[var(--bg-hover)]'}`}
              >
                <Heart
                  className={`w-5 h-5 ${isLiked ? 'fill-[var(--accent)] stroke-[var(--accent)]' : ''}`}
                />
              </span>
              <span>{post.likesCount ?? post.likes?.length ?? 0}</span>
            </button>

            <button className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
              <span className="p-2 rounded-full hover:bg-[var(--bg-hover)]">
                <MessageCircle className="w-5 h-5" />
              </span>
              <span>{post.commentsCount ?? post.comments?.length ?? 0}</span>
            </button>

            <button
              onClick={handleShare}
              className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <span className="p-2 rounded-full hover:bg-[var(--bg-hover)]">
                <Share2 className="w-5 h-5" />
              </span>
              <span>Condividi</span>
            </button>

            <button
              onClick={handleBookmark}
              disabled={isBookmarking}
              className={`ml-auto flex items-center gap-1.5 text-sm transition-colors ${bookmarked ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              <span
                className={`p-2 rounded-full ${bookmarked ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-hover)]'}`}
              >
                <Bookmark
                  className={`w-5 h-5 ${bookmarked ? 'fill-[var(--accent)] stroke-[var(--accent)]' : ''}`}
                />
              </span>
            </button>
          </div>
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
