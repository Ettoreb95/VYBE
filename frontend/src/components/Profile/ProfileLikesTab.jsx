import React from 'react';
import PostItem from '../Feed/PostItem';

const ProfileLikesTab = ({ likedPosts }) => {
  if (likedPosts.length > 0) {
    return (
      <div className="space-y-4">
        {likedPosts.map(post => (
          <PostItem key={post._id} post={post} />
        ))}
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8 text-center text-[var(--text-muted)]">
      <p>Nessun post nei 'Mi Piace'.</p>
    </div>
  );
};

export default ProfileLikesTab;
