import React from 'react';

const ProfileMediaTab = ({ posts }) => {
  const mediaPosts = posts.filter(post => post.media || post.image);

  if (mediaPosts.length > 0) {
    return (
      <div className="grid grid-cols-3 gap-1">
        {mediaPosts.map(p => (
          <img 
            key={p._id} 
            src={p.media || p.image} 
            alt="Media" 
            className="w-full aspect-square object-cover rounded bg-[var(--bg-elevated)]"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8 text-center text-[var(--text-muted)]">
      <p>Nessun media pubblicato.</p>
    </div>
  );
};

export default ProfileMediaTab;
