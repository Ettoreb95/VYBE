import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import client from '../../api/client';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const ThreadSelectionModal = ({ isOpen, onClose, onConfirm, initialSelection = [] }) => {
    const { t } = useLanguage();
    const [threads, setThreads] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selected, setSelected] = useState(new Set(initialSelection));
    const [error, setError] = useState(null);

    useEffect(() => {
        if (isOpen) {
            fetchThreads();
            setSelected(new Set(initialSelection));
        }
    }, [isOpen, fetchThreads, initialSelection]);

    const fetchThreads = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            // Using the endpoint that returns subscribed threads
            const response = await client.get('/threads/subscribed?limit=100');
            if (response.data.success) {
                setThreads(response.data.threads);
            }
        } catch (err) {
            setError(t('threadModal.errorLoading'));
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [t]);

    const toggleSelection = (threadId) => {
        const newSelected = new Set(selected);
        if (newSelected.has(threadId)) {
            newSelected.delete(threadId);
        } else {
            newSelected.add(threadId);
        }
        setSelected(newSelected);
    };

    const handleConfirm = () => {
        onConfirm(Array.from(selected));
        onClose();
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col border border-[var(--border-subtle)] animate-in fade-in zoom-in duration-200">
                {/* Header */}
                <div className="p-4 border-b border-[var(--border-subtle)] flex justify-between items-center">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">{t('threadModal.title')}</h3>
                    <button onClick={onClose} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {loading ? (
                        <div className="flex justify-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                        </div>
                    ) : error ? (
                        <div className="text-center text-red-500 py-4">{error}</div>
                    ) : threads.length === 0 ? (
                        <div className="text-center text-[var(--text-secondary)] py-8">
                            {t('threadModal.noSubscriptions')}
                        </div>
                    ) : (
                        threads.map(thread => (
                            <div 
                                key={thread._id}
                                onClick={() => toggleSelection(thread._id)}
                                className={`flex items-center p-3 rounded-[var(--radius-md)] cursor-pointer transition-colors border ${
                                    selected.has(thread._id) 
                                        ? 'bg-[var(--accent-soft)] border-[var(--accent)]' 
                                        : 'bg-[var(--bg-base)] border-[var(--border-subtle)] hover:border-[var(--accent-soft)]'
                                }`}
                            >
                                <div className={`w-5 h-5 rounded-full border flex items-center justify-center mr-3 ${
                                    selected.has(thread._id) 
                                        ? 'bg-[var(--accent)] border-[var(--accent)]' 
                                        : 'border-[var(--text-muted)]'
                                }`}>
                                    {selected.has(thread._id) && (
                                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                        </svg>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">{thread.content}</p>
                                    <p className="text-xs text-[var(--text-secondary)] truncate">
                                        {t('common.posted_by')} {thread.author?.username || t('threadModal.unknownUser')}
                                    </p>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-[var(--border-subtle)] flex justify-end gap-3">
                    <button 
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                        {t('common.cancel')}
                    </button>
                    <button 
                        onClick={handleConfirm}
                        className="px-4 py-2 text-sm font-medium bg-[var(--accent)] text-white rounded-[var(--radius-full)] hover:bg-[var(--accent-hover)] transition-colors shadow-sm"
                    >
                        {t('common.confirm')} ({selected.size})
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default ThreadSelectionModal;

ThreadSelectionModal.propTypes = {
  initialSelection: PropTypes.any,
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
  onConfirm: PropTypes.func,
};
