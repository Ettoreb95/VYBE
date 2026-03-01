import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createPost } from '../../redux/postSlice';

const CreatePost = () => {
    const dispatch = useDispatch();
    const { currentUser } = useSelector((state) => state.user);
    const { createStatus, createError } = useSelector((state) => state.posts);
    
    const [content, setContent] = useState('');
    const [topic, setTopic] = useState('general');
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);

    const topics = [
        { id: 'general', label: '📝 Generale' },
        { id: 'integrazione', label: '🔍 Integrazione' },
        { id: 'visione', label: '⚖️ Visione' },
        { id: 'domanda', label: '❓ Domanda' },
        { id: 'fonte', label: '📎 Fonte' },
    ];

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            setFile(selectedFile);
            setPreview(URL.createObjectURL(selectedFile));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!content.trim()) return;

        const formData = new FormData();
        formData.append('content', content);
        formData.append('topic', topic);
        if (file) {
            formData.append('file', file);
        }

        try {
            const action = await dispatch(createPost(formData));
            if (createPost.fulfilled.match(action)) {
                setContent('');
                setFile(null);
                setPreview(null);
                setTopic('general');
            }
        } catch (error) {
            console.error("Failed to create post", error);
        }
    };

    if (!currentUser) return null;

    return (
        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)] p-4 mb-6">
            <div className="flex gap-4">
                {/* Avatar - Minimal Style */}
                <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full overflow-hidden border border-[var(--border-medium)] bg-[var(--bg-elevated)]">
                        {currentUser.profileImage ? (
                            <img src={currentUser.profileImage} alt={currentUser.username} className="h-full w-full object-cover" />
                        ) : (
                            <div className="h-full w-full flex items-center justify-center text-[var(--text-secondary)] text-sm font-semibold">
                                {currentUser.username?.[0]?.toUpperCase() || 'U'}
                            </div>
                        )}
                    </div>
                </div>

                {/* Content Form */}
                <div className="flex-1">
                    <form onSubmit={handleSubmit}>
                        {/* Textarea */}
                        <textarea
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] p-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent-soft)] transition-all resize-none"
                            rows="3"
                            placeholder={`A cosa stai pensando, ${currentUser.username}?`}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                        ></textarea>
                        
                        {/* Media Preview */}
                        {preview && (
                            <div className="mt-3 relative">
                                <img src={preview} alt="Preview" className="max-h-60 rounded-[var(--radius-md)] object-contain bg-[var(--bg-base)] border border-[var(--border-subtle)]" />
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFile(null);
                                        setPreview(null);
                                    }}
                                    className="absolute top-2 right-2 bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-full p-1.5 hover:bg-[var(--bg-hover)] transition-colors shadow-sm"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                    </svg>
                                </button>
                            </div>
                        )}

                        {/* Error Message - Neutral Surface with Accent Icon */}
                        {createError && (
                            <div className="mt-3 p-3 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center gap-2">
                                <span className="text-[var(--accent)]">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                    </svg>
                                </span>
                                <span className="text-sm text-[var(--text-secondary)]">
                                    {typeof createError === 'string' ? createError : createError.message || 'Errore durante la pubblicazione'}
                                </span>
                            </div>
                        )}

                        {/* Actions Toolbar */}
                        <div className="mt-3 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                {/* Media Upload Button */}
                                <label className="cursor-pointer p-2 rounded-full text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors">
                                    <input 
                                        type="file" 
                                        accept="image/*" 
                                        className="hidden" 
                                        onChange={handleFileChange} 
                                    />
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                </label>

                                {/* Topic Selector - Minimal */}
                                <div className="relative">
                                    <select
                                        value={topic}
                                        onChange={(e) => setTopic(e.target.value)}
                                        className="appearance-none bg-[var(--bg-base)] text-[var(--text-secondary)] text-sm rounded-[var(--radius-md)] border border-[var(--border-subtle)] pl-3 pr-8 py-1.5 focus:outline-none focus:border-[var(--accent-soft)] focus:ring-1 focus:ring-[var(--accent-soft)] transition-all cursor-pointer hover:bg-[var(--bg-elevated)]"
                                    >
                                        {topics.map((t) => (
                                            <option key={t.id} value={t.id}>{t.label}</option>
                                        ))}
                                    </select>
                                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[var(--text-muted)]">
                                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={!content.trim() && !file}
                                className="px-5 py-2 bg-[var(--accent)] text-white text-sm font-medium rounded-[var(--radius-full)] hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:ring-offset-2 focus:ring-offset-[var(--bg-surface)] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[var(--shadow-hover)]"
                            >
                                {createStatus === 'loading' ? 'Pubblicazione...' : 'Pubblica'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CreatePost;
