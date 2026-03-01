import React from 'react';

const PostSkeleton = () => {
    return (
        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)] p-4 flex flex-col gap-4 animate-pulse">
            {/* Header: Avatar + Info */}
            <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[var(--bg-elevated)]"></div>
                <div className="flex flex-col gap-2">
                    <div className="h-3 w-32 bg-[var(--bg-elevated)] rounded-[var(--radius-sm)]"></div>
                    <div className="h-2.5 w-20 bg-[var(--bg-elevated)] rounded-[var(--radius-sm)]"></div>
                </div>
            </div>
            
            {/* Content Lines */}
            <div className="space-y-2.5">
                <div className="h-3 bg-[var(--bg-elevated)] rounded-[var(--radius-sm)] w-full"></div>
                <div className="h-3 bg-[var(--bg-elevated)] rounded-[var(--radius-sm)] w-5/6"></div>
                <div className="h-3 bg-[var(--bg-elevated)] rounded-[var(--radius-sm)] w-4/6"></div>
            </div>
            
            {/* Media Placeholder (optional look) */}
            <div className="h-48 w-full bg-[var(--bg-elevated)] rounded-[var(--radius-md)] mt-1"></div>
            
            {/* Actions Footer */}
            <div className="mt-2 flex gap-4">
                <div className="h-8 w-16 bg-[var(--bg-elevated)] rounded-full"></div>
                <div className="h-8 w-16 bg-[var(--bg-elevated)] rounded-full"></div>
                <div className="h-8 w-16 bg-[var(--bg-elevated)] rounded-full ml-auto"></div>
            </div>
        </div>
    );
};

export default PostSkeleton;
