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
      className={`${className} glass-surface overflow-hidden p-4 transition-all duration-300 sm:p-5`}
    >
      <div className="flex items-start gap-3.5">
        <div className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-sm)]">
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
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--text-primary)]">
              {post.author?.username}
            </span>
            <span className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {timeAgo(post.createdAt || post._id)}
            </span>
            {(post.mediaType || post.link?.preview) && (
              <span className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
                {post.mediaType === 'image'
                  ? 'Immagine'
                  : post.mediaType === 'video'
                    ? 'Video'
                    : post.mediaType === 'link'
                      ? 'Link'
                      : 'Post'}
              </span>
            )}
          </div>
          {post.title && (
            <div className="mt-3 text-[17px] font-semibold leading-tight text-[var(--text-primary)]">
              {post.title}
            </div>
          )}
          {post.content && (
            <div className="mt-2 whitespace-pre-wrap text-[15px] leading-7 text-[var(--text-primary)]">
              {post.content}
            </div>
          )}

          {post.mediaType === 'image' && post.mediaUrl && (
            <div className="mt-4 overflow-hidden rounded-[var(--card-radius)] border border-[var(--glass-border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-sm)]">
              <img src={post.mediaUrl} alt="" className="w-full h-auto object-cover" />
            </div>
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
                isLiked
                  ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="rounded-full p-1.5 transition-transform">
                <Heart
                  className={`w-5 h-5 ${isLiked ? 'fill-[var(--accent)] stroke-[var(--accent)]' : ''}`}
                />
              </span>
              <span>{post.likesCount ?? post.likes?.length ?? 0}</span>
            </button>

            <button className="flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1.5 text-sm text-[var(--text-secondary)] transition-all hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]">
              <span className="rounded-full p-1.5">
                <MessageCircle className="w-5 h-5" />
              </span>
              <span>{post.commentsCount ?? post.comments?.length ?? 0}</span>
            </button>

            <button
              onClick={handleShare}
              className="flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1.5 text-sm text-[var(--text-secondary)] transition-all hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <span className="rounded-full p-1.5">
                <Share2 className="w-5 h-5" />
              </span>
              <span>Condividi</span>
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
