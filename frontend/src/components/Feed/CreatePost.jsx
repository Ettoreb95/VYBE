import { useState, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createPortal } from 'react-dom';
import { createPost } from '../../redux/postSlice';
import { getLinkPreview } from '../../api/postApi';
import { useLanguage } from '../../contexts/LanguageContext';
import ThreadSelectionModal from './ThreadSelectionModal';
import PropTypes from 'prop-types';
import { 
    MessageSquare, 
    BarChart2, 
    FileText, 
    Mic, 
    Link as LinkIcon, 
    X, 
    Plus, 
    Calendar, 
    List, 
    AlignJustify,
    Globe,
    UploadCloud,
} from 'lucide-react';

const CreatePostModal = ({ isOpen, onClose }) => {
    const dispatch = useDispatch();
    const { currentUser } = useSelector((state) => state.user);
    const { t, language } = useLanguage();
    
    const [content, setContent] = useState('');
    const [title, setTitle] = useState('');
    const [topic, setTopic] = useState('insight');
    const [file, setFile] = useState(null);
    const [mediaLink, setMediaLink] = useState('');
    const [mediaType, setMediaType] = useState('file'); // 'file' or 'link'
    const [preview, setPreview] = useState(null);
    const [linkPreview, setLinkPreview] = useState(null); // For OGP data
    const [isLinkLoading, setIsLinkLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [pollData, setPollData] = useState({
        question: '',
        options: [{ text: '', id: 1 }, { text: '', id: 2 }],
        type: 'text', // text, multiple, scale
        deadline: ''
    });
    
    // Thread Selection State
    const [isThreadModalOpen, setIsThreadModalOpen] = useState(false);
    const [isMediaExpanded, setIsMediaExpanded] = useState(false);
    const [selectedThreads, setSelectedThreads] = useState([]);

    const [customLabel, setCustomLabel] = useState(t('feed.categories.insight'));
    const [isInputActive, setIsInputActive] = useState(false);

    const WORD_LIMIT = 50;
    const words = content.trim().split(/\s+/).filter(Boolean);
    const wordCount = words.length;
    const isThreadMode = topic === 'thread';
    const isPollMode = topic === 'domanda';
    const isOverLimit = !isThreadMode && wordCount > WORD_LIMIT;

    const topics = useMemo(() => ([
        { id: 'insight', label: t('feed.categories.insight'), icon: FileText },
        { id: 'integrazione', label: t('feed.categories.integrazione'), icon: AlignJustify },
        { id: 'visione', label: t('feed.categories.visione'), icon: AlignJustify },
        { id: 'domanda', label: t('feed.categories.domanda'), icon: BarChart2 },
        { id: 'fonte', label: t('feed.categories.fonte'), icon: LinkIcon },
        { id: 'thread', label: t('feed.categories.thread'), icon: MessageSquare },
    ]), [t]);

    useEffect(() => {
        const t = topics.find(t => t.id === topic);
        if (t) setCustomLabel(t.label);
        
        // Update global activity indicator state based on topic
        if (window.setActivityIndicatorState) {
            if (topic === 'thread') {
                window.setActivityIndicatorState('dnd');
            } else {
                window.setActivityIndicatorState('active');
            }
        }
    }, [topic, topics]); // aggiorna quando cambia topic o etichette localizzate

    // Cleanup activity state when modal closes
    useEffect(() => {
        return () => {
            if (window.setActivityIndicatorState) {
                window.setActivityIndicatorState('active');
            }
        };
    }, []);

    const handleFileChange = (e) => {
        setErrorMsg('');
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            // Validation: Max 50MB
            if (selectedFile.size > 50 * 1024 * 1024) {
                setErrorMsg(t('feed.errors.fileTooLarge'));
                return;
            }
            
            // Validation: Types
            const allowedTypes = ['image/', 'video/', 'audio/'];
            if (!allowedTypes.some(type => selectedFile.type.startsWith(type))) {
                setErrorMsg(t('feed.errors.unsupportedFormat'));
                return;
            }

            setFile(selectedFile);
            setMediaType('file');
            setPreview(URL.createObjectURL(selectedFile));
            setLinkPreview(null);
            setIsMediaExpanded(true);
        }
    };

    const handleMediaLinkChange = async (e) => {
        const url = e.target.value;
        setMediaLink(url);
        setMediaType('link');
        setFile(null);
        setErrorMsg('');
        
        if (!url) {
            setPreview(null);
            setLinkPreview(null);
            return;
        }

        // Simple preview logic for images/videos ending with extension
        if (url.match(/\.(jpeg|jpg|gif|png)$/) != null) {
            setPreview(url);
            setLinkPreview(null);
            setIsMediaExpanded(true);
        } else if (url.match(/\.(mp4|webm|ogg)$/) != null) {
            setPreview(url);
            setLinkPreview(null);
            setIsMediaExpanded(true);
        } else {
             // For generic links, fetch metadata
             setPreview(null);
             setIsLinkLoading(true);
             try {
                 const data = await getLinkPreview(url);
                 if (data.success && data.metadata) {
                     setLinkPreview(data.metadata);
                     setIsMediaExpanded(true);
                 }
             } catch (err) {
                 console.error("Failed to fetch link preview", err);
                 // Don't set error message for this, just don't show preview
             } finally {
                 setIsLinkLoading(false);
             }
        }
    };

    const handleTitleChange = (e) => {
        let val = e.target.value;
        setTitle(val);
    };

    const handlePollOptionChange = (id, value) => {
        setPollData(prev => ({
            ...prev,
            options: prev.options.map(opt => opt.id === id ? { ...opt, text: value } : opt)
        }));
    };

    const addPollOption = () => {
        setPollData(prev => ({
            ...prev,
            options: [...prev.options, { text: '', id: Date.now() }]
        }));
    };

    const removePollOption = (id) => {
         setPollData(prev => ({
            ...prev,
            options: prev.options.filter(opt => opt.id !== id)
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        
        if (!content.trim() && !file && !mediaLink && !pollData.question) return;

        const formData = new FormData();
        formData.append('content', content);
        formData.append('topic', customLabel || topic); // Use custom label
        if (title) formData.append('title', title);

        if (file) {
            formData.append('file', file);
            formData.append('mediaType', 'file');
        } else if (mediaLink) {
            formData.append('mediaUrl', mediaLink);
            formData.append('mediaType', 'link');
        }
        
        if (isPollMode) {
            // Validate poll data
            if (!pollData.question.trim()) {
                setErrorMsg(t('feed.pollQuestionError'));
                return;
            }
            if (pollData.options.some(opt => !opt.text.trim())) {
                setErrorMsg(t('feed.pollOptionError'));
                return;
            }
            // Validate deadline
            if (pollData.deadline) {
                const deadlineDate = new Date(pollData.deadline);
                const now = new Date();
                // Reset time part for accurate date comparison if needed, 
                // but usually strict future check is better
                if (deadlineDate <= now) {
                    setErrorMsg(t('feed.pollDeadlineError'));
                    return;
                }
            }
            formData.append('poll', JSON.stringify(pollData));
        }

        // Add selected threads if any
        if (selectedThreads.length > 0) {
            formData.append('targetThreads', JSON.stringify(selectedThreads));
        }

        try {
            const action = await dispatch(createPost(formData));
            if (createPost.fulfilled.match(action)) {
                // Reset form and close modal on success
                setContent('');
                setTitle('');
                setFile(null);
                setMediaLink('');
                setPreview(null);
                setLinkPreview(null);
                setTopic('insight');
                setPollData({
                     question: '',
                     options: [{ text: '', id: 1 }, { text: '', id: 2 }],
                     type: 'text', 
                     deadline: ''
                });
                setSelectedThreads([]);
                setIsMediaExpanded(false);
                setIsInputActive(false);
                setErrorMsg('');
                onClose();
            }
        } catch (error) {
            console.error("Failed to create post", error);
            setErrorMsg(t('feed.createPostError'));
        }
    };

    if (!isOpen) return null;

    const CurrentTopicIcon = topics.find(t => t.id === topic)?.icon || FileText;

    return createPortal(
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className={`bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-2xl w-full flex flex-col border border-[var(--border-subtle)] overflow-hidden transition-all duration-300 ease-in-out ${isThreadMode ? 'max-w-3xl min-h-[600px]' : 'max-w-lg'}`}>
                {/* Header */}
                <div className="p-4 border-b border-[var(--border-subtle)] flex justify-between items-center bg-[var(--bg-elevated)]">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                        <CurrentTopicIcon className="w-5 h-5 text-[var(--accent)]" />
                        {t('feed.createPost')}
                    </h3>
                    <button 
                        onClick={onClose}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>
                
                {/* Error Message */}
                {errorMsg && (
                    <div className="mx-4 mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-md text-red-500 text-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-1">
                        <X size={16} />
                        {errorMsg}
                    </div>
                )}

                {/* Body */}
                <div className="p-4 overflow-y-auto max-h-[70vh]">
                    <div className="flex gap-3 mb-4">
                        <div className="h-10 w-10 rounded-full overflow-hidden border border-[var(--border-medium)] flex-shrink-0">
                            {currentUser?.profileImage ? (
                                <img src={currentUser.profileImage} alt={currentUser.username} className="h-full w-full object-cover" />
                            ) : (
                                <div className="h-full w-full flex items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-secondary)] font-semibold">
                                    {currentUser?.username?.[0]?.toUpperCase() || 'U'}
                                </div>
                            )}
                        </div>
                        <div className="flex-1">
                            <div className="text-sm font-semibold text-[var(--text-primary)]">{currentUser?.username}</div>
                            
                            {/* Thread Selection Button */}
                            <button 
                                type="button"
                                onClick={() => setIsThreadModalOpen(true)}
                                className="mt-1 flex items-center gap-1.5 px-2 py-1 rounded-full bg-[var(--bg-base)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors w-fit"
                            >
                                <Globe className="w-3.5 h-3.5" />
                                {selectedThreads.length > 0 
                                    ? t('feed.visibleInThreads', { count: selectedThreads.length })
                                    : t('feed.publicGeneral')}
                            </button>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            {/* Title Input - Always visible or when topic is selected */}
                            {(isInputActive || title) && (
                                <div className="flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
                                    <CurrentTopicIcon className="w-5 h-5 text-[var(--text-secondary)]" />
                                    <input 
                                        type="text" 
                                        placeholder={`${t('feed.titleFor')} ${topics.find(t => t.id === topic)?.label}...`} 
                                        value={title}
                                        onChange={handleTitleChange}
                                        className="w-full bg-transparent text-lg font-semibold placeholder-[var(--text-muted)] focus:outline-none border-b border-transparent focus:border-[var(--border-subtle)] transition-colors pb-1"
                                        autoFocus
                                    />
                                </div>
                            )}
                            
                            <textarea
                                className={`w-full bg-transparent text-[var(--text-primary)] placeholder-[var(--text-muted)] text-base resize-none focus:outline-none transition-all duration-300 ease-in-out ${isThreadMode ? 'min-h-[400px]' : 'min-h-[120px]'}`}
                                placeholder={t('feed.thinking', { username: currentUser?.username })}
                                value={content}
                                onChange={(e) => setContent(e.target.value)}
                                onFocus={() => setIsInputActive(true)}
                                autoFocus={!isInputActive && !title}
                            ></textarea>
                        </div>

                        {/* Poll Creator */}
                        {isPollMode && (
                            <div className="bg-[var(--bg-base)] p-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] space-y-3 animate-in fade-in zoom-in-95 duration-200">
                                <h4 className="font-semibold text-sm text-[var(--text-primary)] flex items-center gap-2">
                                    <BarChart2 className="w-4 h-4 text-[var(--accent)]" />
                                    {t('feed.createPoll')}
                                </h4>
                                <input 
                                    type="text" 
                                    placeholder={t('feed.yourQuestion')}
                                    value={pollData.question}
                                    onChange={(e) => setPollData({...pollData, question: e.target.value})}
                                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                                />
                                
                                <div className="space-y-2">
                                    {pollData.options.map((opt, idx) => (
                                        <div key={opt.id} className="flex items-center gap-2">
                                            <input 
                                                type="text" 
                                                placeholder={`${t('feed.option')} ${idx + 1}`}
                                                value={opt.text}
                                                onChange={(e) => handlePollOptionChange(opt.id, e.target.value)}
                                                className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                                            />
                                            {pollData.options.length > 2 && (
                                                <button type="button" onClick={() => removePollOption(opt.id)} className="text-[var(--text-secondary)] hover:text-[var(--error)] p-1">
                                                    <X className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                                
                                <button type="button" onClick={addPollOption} className="text-sm text-[var(--accent)] font-medium hover:underline flex items-center gap-1">
                                    <Plus className="w-4 h-4" />
                                    {t('feed.addOption')}
                                </button>
                                
                                <div className="flex gap-4 pt-2 border-t border-[var(--border-subtle)]">
                                    <div className="flex-1">
                                        <label className="text-xs text-[var(--text-secondary)] block mb-1 flex items-center gap-1">
                                            <Calendar className="w-3 h-3" /> {t('feed.deadline')}
                                        </label>
                                        <input 
                                            type="date" 
                                            value={pollData.deadline}
                                            onChange={(e) => setPollData({...pollData, deadline: e.target.value})}
                                            className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]" 
                                        />
                                    </div>
                                     <div className="flex-1">
                                        <label className="text-xs text-[var(--text-secondary)] block mb-1 flex items-center gap-1">
                                            <List className="w-3 h-3" /> {t('feed.answerType')}
                                        </label>
                                        <select 
                                            value={pollData.type}
                                            onChange={(e) => setPollData({...pollData, type: e.target.value})}
                                            className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                                        >
                                            <option value="text">{t('feed.pollTypes.text')}</option>
                                            <option value="multiple">{t('feed.pollTypes.multiple')}</option>
                                            <option value="scale">{t('feed.pollTypes.scale')}</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Media Expanded View */}
                        {isMediaExpanded && (
                            <div className="border border-[var(--border-subtle)] rounded-[var(--radius-md)] overflow-hidden bg-[var(--bg-base)] animate-in slide-in-from-top-2 duration-200">
                                <div className="flex border-b border-[var(--border-subtle)]">
                                    <button 
                                        type="button" 
                                        onClick={() => setMediaType('file')} 
                                        className={`flex-1 py-2 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${mediaType === 'file' ? 'bg-[var(--bg-elevated)] text-[var(--accent)] border-b-2 border-[var(--accent)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'}`}
                                    >
                                        <UploadCloud className="w-4 h-4" />
                                        Upload File
                                    </button>
                                    <button 
                                        type="button" 
                                        onClick={() => setMediaType('link')} 
                                        className={`flex-1 py-2 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${mediaType === 'link' ? 'bg-[var(--bg-elevated)] text-[var(--accent)] border-b-2 border-[var(--accent)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'}`}
                                    >
                                        <LinkIcon className="w-4 h-4" />
                                        Link Esterno
                                    </button>
                                    <button type="button" onClick={() => setIsMediaExpanded(false)} className="px-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                                <div className="p-4">
                                    {mediaType === 'file' ? (
                                         <div className="border-2 border-dashed border-[var(--border-subtle)] rounded-lg p-8 text-center hover:border-[var(--accent)] hover:bg-[var(--bg-hover)] transition-all cursor-pointer relative group"
                                              onDragOver={(e) => e.preventDefault()}
                                              onDrop={(e) => {
                                                  e.preventDefault();
                                                  const file = e.dataTransfer.files[0];
                                                  if (file) handleFileChange({ target: { files: [file] } });
                                              }}
                                         >
                                            <input type="file" accept="image/*,video/*,audio/*" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
                                            <div className="bg-[var(--bg-surface)] p-3 rounded-full inline-block mb-3 shadow-sm group-hover:scale-110 transition-transform">
                                                <UploadCloud className="w-8 h-8 text-[var(--accent)]" />
                                            </div>
                                            <p className="text-sm font-medium text-[var(--text-primary)]">Clicca o trascina un file qui</p>
                                            <p className="text-xs text-[var(--text-muted)] mt-1">Supporta Immagini, Video (MP4, WebM) e Audio</p>
                                         </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                                                </span>
                                                <input 
                                                    type="url" 
                                                    placeholder="Incolla qui il link (YouTube, Vimeo, SoundCloud...)" 
                                                    value={mediaLink}
                                                    onChange={handleMediaLinkChange}
                                                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-full pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-[var(--accent)] transition-all"
                                                />
                                            </div>
                                            {preview && (
                                                <div className="mt-2 bg-[var(--bg-surface)] rounded border border-[var(--border-subtle)] p-2">
                                                    <p className="text-xs text-[var(--text-muted)] mb-1">Preview Link:</p>
                                                    <a href={mediaLink} target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--accent)] hover:underline truncate block">{mediaLink}</a>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                            {/* Media Preview */}
                            {isMediaExpanded && (
                                <div className="mt-4 relative animate-in fade-in zoom-in-95 duration-200">
                                    <button 
                                        type="button"
                                        onClick={() => {
                                            setFile(null);
                                            setMediaLink('');
                                            setPreview(null);
                                            setLinkPreview(null);
                                            setIsMediaExpanded(false);
                                        }}
                                        className="absolute top-2 right-2 z-10 bg-black/50 hover:bg-black/70 text-white p-1 rounded-full transition-colors"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                    
                                    {mediaType === 'file' && preview && file?.type.startsWith('image/') && (
                                        <img src={preview} alt="Preview" className="w-full h-auto rounded-[var(--radius-md)] max-h-[300px] object-cover" />
                                    )}
                                    {mediaType === 'file' && preview && file?.type.startsWith('video/') && (
                                        <video src={preview} controls className="w-full h-auto rounded-[var(--radius-md)] max-h-[300px]" />
                                    )}
                                    {mediaType === 'file' && preview && file?.type.startsWith('audio/') && (
                                        <div className="w-full bg-[var(--bg-base)] p-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] flex items-center gap-3">
                                            <div className="w-10 h-10 bg-[var(--accent-soft)] rounded-full flex items-center justify-center text-[var(--accent)]">
                                                <Mic size={20} />
                                            </div>
                                            <span className="text-sm font-medium">{file.name}</span>
                                            <audio src={preview} controls className="ml-auto h-8 w-48" />
                                        </div>
                                    )}

                                    {mediaType === 'link' && linkPreview && (
                                        <div className="border border-[var(--border-subtle)] rounded-[var(--radius-md)] overflow-hidden bg-[var(--bg-base)]">
                                            {linkPreview.image && (
                                                <div className="h-40 overflow-hidden bg-gray-100">
                                                    <img src={linkPreview.image} alt={linkPreview.title} className="w-full h-full object-cover" />
                                                </div>
                                            )}
                                            <div className="p-3">
                                                <h4 className="font-bold text-[var(--text-primary)] text-sm mb-1 line-clamp-1">
                                                    {linkPreview.title}
                                                </h4>
                                                {linkPreview.description && (
                                                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mb-1">
                                                        {linkPreview.description}
                                                    </p>
                                                )}
                                                <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                                                    <Globe size={10} />
                                                    <span>{new URL(linkPreview.url).hostname}</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                    
                                    {mediaType === 'link' && isLinkLoading && (
                                        <div className="h-24 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] flex items-center justify-center gap-2 text-[var(--text-secondary)]">
                                            <div className="w-4 h-4 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
                                            <span className="text-sm">Caricamento anteprima...</span>
                                        </div>
                                    )}
                                    
                                    {mediaType === 'link' && !linkPreview && !isLinkLoading && preview && (
                                        <div className="w-full rounded-[var(--radius-md)] overflow-hidden">
                                             {/* Fallback for direct image/video links */}
                                             <img src={preview} alt="Link preview" className="w-full h-auto max-h-[300px] object-cover" onError={(e) => {
                                                 // If image fails to load, maybe it's a video or invalid
                                                 e.target.style.display = 'none';
                                             }} />
                                        </div>
                                    )}
                                </div>
                            )}

                        <div className="flex items-center justify-between pt-4 border-t border-[var(--border-subtle)]">
                            <div className="flex items-center gap-2">
                                {/* Media Upload Trigger */}
                                <button 
                                    type="button"
                                    onClick={() => setIsMediaExpanded(!isMediaExpanded)}
                                    className={`p-2 rounded-full hover:bg-[var(--bg-hover)] transition-colors relative group ${isMediaExpanded ? 'text-[var(--accent)] bg-[var(--bg-elevated)]' : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'}`}
                                    aria-label="Aggiungi media"
                                >
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                    <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs bg-[var(--bg-tooltip)] text-[var(--text-inverse)] rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                                        Aggiungi media
                                    </span>
                                </button>

                                {/* Topic Selector & Editor */}
                                <div className="relative flex items-center gap-1 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-full px-3 py-1.5 hover:border-[var(--accent-soft)] focus-within:border-[var(--accent)] focus-within:ring-1 focus-within:ring-[var(--accent-soft)] transition-all cursor-pointer">
                                    <div className="flex items-center justify-center">
                                        <CurrentTopicIcon className="w-4 h-4 text-[var(--accent)]" />
                                    </div>
                                    <div className="w-px h-4 bg-[var(--border-subtle)] mx-1"></div>
                                    <input
                                        type="text"
                                        value={customLabel}
                                        readOnly
                                        disabled
                                        className="bg-transparent text-sm text-[var(--text-secondary)] placeholder-[var(--text-muted)] focus:outline-none w-24 sm:w-32 truncate font-medium cursor-pointer opacity-100"
                                        placeholder="Etichetta"
                                        aria-label="Etichetta"
                                        tabIndex="-1"
                                    />
                                    <select
                                        value={topic}
                                        onChange={(e) => setTopic(e.target.value)}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                        aria-label="Cambia tipo topic"
                                    >
                                        {topics.map(t => (
                                            <option key={t.id} value={t.id}>{t.label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <button 
                                type="button"
                                onClick={handleSubmit}
                                disabled={(!content.trim() && !file) || isOverLimit}
                                className={`px-6 py-2 rounded-full font-medium text-sm transition-all shadow-sm ${
                                    (content.trim() || file) && !isOverLimit
                                        ? 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] hover:shadow-md'
                                        : 'bg-[var(--bg-disabled)] text-[var(--text-disabled)] cursor-not-allowed'
                                }`}
                            >
                                Pubblica
                            </button>
                        </div>
                        <div className="flex justify-end mt-2">
                             <span className={`text-xs transition-colors duration-300 ${isOverLimit ? 'text-[var(--error)] font-bold' : isThreadMode ? 'text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'}`}>
                                {isThreadMode ? 'Nessun limite di parole' : `${wordCount}/${WORD_LIMIT} parole`}
                            </span>
                        </div>
                    </form>
                </div>
            </div>

            {/* Nested Thread Selection Modal */}
            <ThreadSelectionModal 
                isOpen={isThreadModalOpen}
                onClose={() => setIsThreadModalOpen(false)}
                onConfirm={(threads) => {
                    setSelectedThreads(threads);
                    setIsThreadModalOpen(false);
                }}
                initialSelection={selectedThreads}
            />
        </div>,
        document.body
    );
};

const CreatePost = () => {
    const { currentUser } = useSelector((state) => state.user);
    const { t } = useLanguage();
    const [isModalOpen, setIsModalOpen] = useState(false);

    if (!currentUser) return null;

    return (
        <>
            <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)] p-4 mb-6">
                <div className="flex items-center gap-3 sm:gap-4">
                    {/* Avatar */}
                    <div className="flex-shrink-0">
                        <div className="h-12 w-12 rounded-full overflow-hidden border border-[var(--border-medium)] bg-[var(--bg-elevated)]">
                            {currentUser.profileImage ? (
                                <img src={currentUser.profileImage} alt={currentUser.username} className="h-full w-full object-cover" />
                            ) : (
                                <div className="h-full w-full flex items-center justify-center text-[var(--text-secondary)] text-sm font-semibold">
                                    {currentUser.username?.[0]?.toUpperCase() || 'U'}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Trigger Area - Imitates Form */}
                    <div 
                        className="flex-1"
                    >
                         <button 
                            onClick={() => setIsModalOpen(true)}
                            className="w-full bg-[var(--accent)] text-white rounded-[var(--radius-full)] h-12 px-6 flex items-center justify-between hover:bg-[var(--accent-hover)] transition-all shadow-md group focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed"
                            aria-label={t('feed.createPost')}
                        >
                            <span className="font-medium text-lg">{t('feed.newThread')}</span>
                            
                            <div className="hidden" aria-hidden="true" tabIndex="-1">
                                <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full hover:bg-white/20 transition-colors">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                    <span className="text-sm font-medium hidden sm:inline">{t('feed.media')}</span>
                                </div>
                                <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full hover:bg-white/20 transition-colors">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                                    </svg>
                                    <span className="text-sm font-medium hidden sm:inline">{t('feed.topic')}</span>
                                </div>
                            </div>
                        </button>
                    </div>
                </div>
            </div>

            {isModalOpen && (
                <CreatePostModal 
                    isOpen={isModalOpen} 
                    onClose={() => setIsModalOpen(false)} 
                />
            )}
        </>
    );
};

export default CreatePost;

CreatePostModal.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
};
