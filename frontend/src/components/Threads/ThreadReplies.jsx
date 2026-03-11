import React from 'react';
import PostItem from '../Feed/PostItem';
import PropTypes from 'prop-types';

const ThreadReplies = ({ replies }) => {
    if (!replies || replies.length === 0) {
        return (
            <div className="py-8 text-center text-[var(--text-muted)]">
                Nessuna risposta ancora. Sii il primo a rispondere!
            </div>
        );
    }

    return (
        <div className="space-y-0 pb-20">
            {replies.map((reply) => (
                <div key={reply._id} className="relative">
                    <div className="absolute top-0 left-8 bottom-0 w-px bg-[var(--border-subtle)] -z-10" />
                    <PostItem post={reply} isReply={true} />
                </div>
            ))}
        </div>
    );
};

export default ThreadReplies;

ThreadReplies.propTypes = {
  replies: PropTypes.array,
};
