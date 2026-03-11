import React, { useState } from 'react';
import { Send } from 'lucide-react';
import PropTypes from 'prop-types';

const ReplyBox = ({ onSubmit, loading }) => {
    const [content, setContent] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!content.trim()) return;
        
        onSubmit(content);
        setContent('');
    };

    return (
        <div className="bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] p-4 sticky bottom-0 z-10">
            <form onSubmit={handleSubmit} className="flex gap-3 items-end max-w-2xl mx-auto">
                <div className="relative flex-1">
                    <textarea
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="Posta la tua risposta..."
                        className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-lg)] px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none min-h-[50px] max-h-[150px]"
                        rows={1}
                        style={{ height: 'auto', minHeight: '50px' }}
                        onInput={(e) => {
                            e.target.style.height = 'auto';
                            e.target.style.height = e.target.scrollHeight + 'px';
                        }}
                    />
                </div>
                <button
                    type="submit"
                    disabled={!content.trim() || loading}
                    className="p-3 bg-[var(--accent)] text-white rounded-full hover:bg-[var(--accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex-shrink-0"
                >
                    {loading ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                        <Send size={20} />
                    )}
                </button>
            </form>
        </div>
    );
};

export default ReplyBox;

ReplyBox.propTypes = {
  loading: PropTypes.bool,
  onSubmit: PropTypes.func,
};
