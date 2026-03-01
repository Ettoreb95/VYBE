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
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-6">
            <div className="flex gap-4">
                <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary-light to-primary p-[2px]">
                        <div className="h-full w-full rounded-full bg-white overflow-hidden">
                            {currentUser.profileImage ? (
                                <img src={currentUser.profileImage} alt={currentUser.username} className="h-full w-full object-cover" />
                            ) : (
                                <div className="h-full w-full flex items-center justify-center bg-gray-100 text-xs font-bold text-gray-500">
                                    {currentUser.username?.[0]?.toUpperCase() || 'U'}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                <div className="flex-1">
                    <form onSubmit={handleSubmit}>
                        <textarea
                            className="w-full border-gray-200 rounded-lg focus:ring-primary/20 focus:border-primary resize-none p-3 text-sm bg-gray-50 focus:bg-white transition-colors"
                            rows="3"
                            placeholder={`A cosa stai pensando, ${currentUser.username}?`}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                        ></textarea>
                        
                        {preview && (
                            <div className="mt-2 relative">
                                <img src={preview} alt="Preview" className="max-h-60 rounded-lg object-contain bg-black/5" />
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFile(null);
                                        setPreview(null);
                                    }}
                                    className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1.5 hover:bg-black/80 transition-colors"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                    </svg>
                                </button>
                            </div>
                        )}

                        <div className="mt-3 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <label className="cursor-pointer flex items-center gap-2 text-gray-500 hover:text-primary p-2 rounded-lg hover:bg-primary/5 transition-colors">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                    <span className="text-xs font-medium hidden sm:inline">Media</span>
                                    <input type="file" className="hidden" accept="image/*,video/*" onChange={handleFileChange} />
                                </label>
                                
                                <select 
                                    value={topic}
                                    onChange={(e) => setTopic(e.target.value)}
                                    className="text-sm border-gray-200 rounded-lg focus:ring-primary/20 focus:border-primary py-1.5 pl-2 pr-8"
                                >
                                    {topics.map(t => (
                                        <option key={t.id} value={t.id}>{t.label}</option>
                                    ))}
                                </select>
                            </div>

                            <button
                                type="submit"
                                disabled={!content.trim() || createStatus === 'loading'}
                                className="inline-flex justify-center items-center py-2 px-6 border border-transparent shadow-sm text-sm font-medium rounded-full text-white bg-primary hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                            >
                                {createStatus === 'loading' ? (
                                    <>
                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Pubblicazione...
                                    </>
                                ) : 'Pubblica'}
                            </button>
                        </div>
                        {createError && (
                            <div className="mt-3 text-sm text-red-600 bg-red-50 p-3 rounded-lg flex items-center gap-2">
                                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                </svg>
                                {createError.message || "Errore durante la pubblicazione. Riprova."}
                            </div>
                        )}
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CreatePost;
