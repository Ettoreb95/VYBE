import React from 'react';

const PostSkeleton = () => {
    return (
        <div className="bg-white rounded-xl shadow-sm p-0 flex flex-col overflow-hidden animate-pulse h-[300px]">
            {/* Image Placeholder */}
            <div className="h-40 bg-gray-200 w-full"></div>
            
            {/* Content Placeholder */}
            <div className="p-4 flex-1 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-gray-200"></div>
                    <div className="flex flex-col gap-1">
                        <div className="h-3 w-24 bg-gray-200 rounded"></div>
                        <div className="h-2 w-16 bg-gray-200 rounded"></div>
                    </div>
                </div>
                
                <div className="space-y-2 mt-2">
                    <div className="h-3 bg-gray-200 rounded w-full"></div>
                    <div className="h-3 bg-gray-200 rounded w-5/6"></div>
                </div>
                
                <div className="mt-auto pt-2 flex gap-2">
                    <div className="h-6 w-12 bg-gray-200 rounded-full"></div>
                    <div className="h-6 w-12 bg-gray-200 rounded-full"></div>
                </div>
            </div>
        </div>
    );
};

export default PostSkeleton;
