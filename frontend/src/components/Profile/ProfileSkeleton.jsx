import React from 'react';

const ProfileSkeleton = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 py-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] overflow-hidden mb-6 border border-[var(--border-subtle)]">
        <div className="h-32 bg-[var(--bg-elevated)]"></div>
        <div className="px-6 pb-6 relative">
          <div className="flex justify-between items-end -mt-12 mb-4">
            <div className="h-24 w-24 rounded-full bg-[var(--bg-elevated)] border-4 border-[var(--bg-surface)]"></div>
            <div className="h-10 w-32 bg-[var(--bg-elevated)] rounded-[var(--radius-md)]"></div>
          </div>
          <div className="space-y-2 mb-4">
            <div className="h-8 w-48 bg-[var(--bg-elevated)] rounded"></div>
            <div className="h-4 w-32 bg-[var(--bg-elevated)] rounded"></div>
          </div>
          <div className="h-4 w-full max-w-lg bg-[var(--bg-elevated)] rounded mb-4"></div>
          <div className="flex space-x-8 pt-4 border-t border-[var(--border-subtle)]">
            <div className="h-12 w-16 bg-[var(--bg-elevated)] rounded"></div>
            <div className="h-12 w-16 bg-[var(--bg-elevated)] rounded"></div>
            <div className="h-12 w-16 bg-[var(--bg-elevated)] rounded"></div>
          </div>
        </div>
      </div>
      
      {/* Posts Skeleton */}
      <div className="space-y-4">
        <div className="h-32 w-full bg-[var(--bg-elevated)] rounded-lg"></div>
        <div className="h-32 w-full bg-[var(--bg-elevated)] rounded-lg"></div>
        <div className="h-32 w-full bg-[var(--bg-elevated)] rounded-lg"></div>
      </div>
    </div>
  );
};

export default ProfileSkeleton;
