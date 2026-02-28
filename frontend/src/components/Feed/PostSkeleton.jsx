import React from 'react';

const PostSkeleton = () => {
    return (
        <div className="bg-white rounded-lg shadow p-4 animate-pulse">
            <div className="flex space-x-3">
                <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-gray-200"></div>
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex justify-between mb-2">
                        <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                        <div className="h-4 bg-gray-200 rounded w-1/6"></div>
                    </div>
                    <div className="space-y-2">
                        <div className="h-4 bg-gray-200 rounded w-full"></div>
                        <div className="h-4 bg-gray-200 rounded w-5/6"></div>
                        <div className="h-4 bg-gray-200 rounded w-4/6"></div>
                    </div>
                    <div className="mt-4 flex space-x-4">
                        <div className="h-4 bg-gray-200 rounded w-1/12"></div>
                        <div className="h-4 bg-gray-200 rounded w-1/12"></div>
                        <div className="h-4 bg-gray-200 rounded w-1/12"></div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PostSkeleton;
