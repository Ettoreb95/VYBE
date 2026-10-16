import { useState, useEffect, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { createPost } from '../../redux/postSlice';
import { setCurrentUser } from '../../redux/userSlice';
import { getAllPosts, getLinkPreview } from '../../api/postApi';
import { useLanguage } from '../../contexts/LanguageContext';
import { VISION_HORIZON_OPTIONS, DEFAULT_VISION_HORIZON } from '../../utils/visionHorizon';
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
  Telescope,
  Globe,
  Users,
  Network,
  ChevronDown,
  UploadCloud,
  Search,
  Check,
} from 'lucide-react';

const CreatePostModal = ({ isOpen, onClose }) => {
  const dispatch = useDispatch();
  const { currentUser } = useSelector((state) => state.user);
  const { createStatus } = useSelector((state) => state.posts);
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('insight');
  const [file, setFile] = useState(null);
  const [filesList, setFilesList] = useState([]);
  const [mediaLink, setMediaLink] = useState('');
  const [mediaType, setMediaType] = useState('file'); // 'file' or 'link'
  const [preview, setPreview] = useState(null);
  const [linkPreview, setLinkPreview] = useState(null); // For OGP data
  const [isLinkLoading, setIsLinkLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [pollData, setPollData] = useState({
    question: '',
    options: [
      { text: '', id: 1 },
      { text: '', id: 2 },
    ],
    type: 'text', // text, multiple, scale
    deadline: '',
  });

  // Thread Selection State
  const [isThreadModalOpen, setIsThreadModalOpen] = useState(false);
  const [isMediaExpanded, setIsMediaExpanded] = useState(false);
  const [selectedThreads, setSelectedThreads] = useState([]);
  const [integrationSourcePostId, setIntegrationSourcePostId] = useState('');
  const [integrationPosts, setIntegrationPosts] = useState([]);
  const [integrationSearch, setIntegrationSearch] = useState('');
  const [integrationLoading, setIntegrationLoading] = useState(false);
  const [integrationError, setIntegrationError] = useState('');
  const [visionHorizon, setVisionHorizon] = useState(DEFAULT_VISION_HORIZON);

  // Visibility State
  const [visibility, setVisibility] = useState('public');
  const [isVisibilityOpen, setIsVisibilityOpen] = useState(false);
  const visibilityRef = useRef(null);

  const VISIBILITY_OPTIONS = useMemo(
    () => [
      {
        id: 'public',
        label: t('feed.visibility.public'),
        description: t('feed.visibility.publicDesc'),
        icon: Globe,
      },
      {
        id: 'contacts',
        label: t('feed.visibility.contacts'),
        description: t('feed.visibility.contactsDesc'),
        icon: Users,
      },
      {
        id: 'friends_of_friends',
        label: t('feed.visibility.friendsOfFriends'),
        description: t('feed.visibility.friendsOfFriendsDesc'),
        icon: Network,
      },
    ],
    [t],
  );

  useEffect(() => {
    if (!isVisibilityOpen) return undefined;
    const handleClickOutside = (e) => {
      if (visibilityRef.current && !visibilityRef.current.contains(e.target)) {
        setIsVisibilityOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isVisibilityOpen]);

  const [customLabel, setCustomLabel] = useState(t('feed.categories.insight'));
  const [isInputActive, setIsInputActive] = useState(false);

  const WORD_LIMIT = 50;
  const words = content.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const isThreadMode = topic === 'thread';
  const isIntegrationMode = topic === 'integrazione';
  const isPollMode = topic === 'domanda';
  const isVisionMode = topic === 'visione';
  const isSourceMode = topic === 'fonte';
  // Visione e Thread sono formati lunghi: nessun limite di parole.
  const isOverLimit = !isThreadMode && !isVisionMode && wordCount > WORD_LIMIT;
  const displayErrorMsg =
    errorMsg === 'Backend unavailable' ||
    errorMsg.toLowerCase().includes('backend unavailable') ||
    errorMsg.toLowerCase().includes('econnrefused')
      ? 'Backend non raggiungibile. Avvia il backend (http://localhost:5001) o verifica VITE_API_URL.'
      : errorMsg;

  useEffect(() => {
    if (!isOpen) return;
    setHasSubmitted(false);
    setErrorMsg('');
  }, [isOpen]);

  // Modalità demo/ospite/preview: l'utente corrente è un mock senza sessione reale,
  // quindi non ha post sul backend da poter integrare.
  const isLocalInteractionMode = useMemo(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/preview-')) {
      return true;
    }
    if (currentUser?._id === 'mock-user-id' || currentUser?._id === 'mock-user-1') {
      return true;
    }
    try {
      return localStorage.getItem('isDemo') === 'true';
    } catch (_err) {
      void _err;
      return false;
    }
  }, [currentUser?._id]);

  useEffect(() => {
    if (!isOpen || !isIntegrationMode) return undefined;

    setIntegrationError('');
    if (isLocalInteractionMode || !currentUser?.username) return undefined;

    let cancelled = false;

    const loadOwnPosts = async () => {
      try {
        setIntegrationLoading(true);
        const data = await getAllPosts(currentUser.username);
        if (cancelled) return;
        if (!data?.success) {
          setIntegrationPosts([]);
          setIntegrationError('Impossibile caricare i tuoi post.');
          return;
        }
        setIntegrationPosts(Array.isArray(data?.posts) ? data.posts : []);
      } catch (_err) {
        if (cancelled) return;
        setIntegrationPosts([]);
        setIntegrationError('Impossibile caricare i tuoi post. Riprova.');
      } finally {
        if (!cancelled) {
          setIntegrationLoading(false);
        }
      }
    };

    loadOwnPosts();

    return () => {
      cancelled = true;
    };
  }, [currentUser?.username, isIntegrationMode, isOpen, isLocalInteractionMode]);

  const handleGoToLogin = () => {
    // Esce dalla modalità ospite: altrimenti PublicRoute rimbalza /login e
    // getCurrentUser continuerebbe a restituire l'utente mock.
    try {
      localStorage.removeItem('isDemo');
    } catch (_err) {
      void _err;
    }
    dispatch(setCurrentUser(null));
    onClose?.();
    navigate('/login', { state: { from: location.pathname } });
  };

  const topics = useMemo(
    () => [
      { id: 'insight', label: t('feed.categories.insight'), icon: FileText },
      { id: 'integrazione', label: t('feed.categories.integrazione'), icon: AlignJustify },
      { id: 'visione', label: t('feed.categories.visione'), icon: Telescope },
      { id: 'domanda', label: t('feed.categories.domanda'), icon: BarChart2 },
      { id: 'fonte', label: t('feed.categories.fonte'), icon: LinkIcon },
      { id: 'thread', label: t('feed.categories.thread'), icon: MessageSquare },
    ],
    [t],
  );

  const filteredIntegrationPosts = useMemo(() => {
    const query = integrationSearch.trim().toLowerCase();
    if (!query) return integrationPosts;

    return integrationPosts.filter((post) => {
      const titleText = String(post?.title || '').toLowerCase();
      const contentText = String(post?.content || '').toLowerCase();
      return titleText.includes(query) || contentText.includes(query);
    });
  }, [integrationPosts, integrationSearch]);

  useEffect(() => {
    if (isIntegrationMode) return;
    setIntegrationSourcePostId('');
    setIntegrationSearch('');
  }, [isIntegrationMode]);

  // Un post "fonte" è per definizione un link esterno: forza il media link e
  // chiude il pannello media generico (la fonte ha la sua sezione dedicata).
  useEffect(() => {
    if (!isSourceMode) return;
    setMediaType('link');
    setFile(null);
    setFilesList([]);
    setPreview(null);
    setIsMediaExpanded(false);
  }, [isSourceMode]);

  useEffect(() => {
    const t = topics.find((t) => t.id === topic);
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
    const incoming = Array.from(e.target.files || []);
    if (incoming.length === 0) return;
    const allowedTypes = ['image/', 'video/', 'audio/'];
    const validated = [];
    for (const f of incoming) {
      if (f.size > 50 * 1024 * 1024) {
        setErrorMsg(t('feed.errors.fileTooLarge'));
        return;
      }
      if (!allowedTypes.some((type) => f.type.startsWith(type))) {
        setErrorMsg(t('feed.errors.unsupportedFormat'));
        return;
      }
      validated.push(f);
    }
    setFilesList(validated);
    setFile(validated[0]);
    setMediaType('file');
    setPreview(URL.createObjectURL(validated[0]));
    setLinkPreview(null);
    setIsMediaExpanded(true);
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
        console.error('Failed to fetch link preview', err);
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
    setPollData((prev) => ({
      ...prev,
      options: prev.options.map((opt) => (opt.id === id ? { ...opt, text: value } : opt)),
    }));
  };

  const addPollOption = () => {
    setPollData((prev) => ({
      ...prev,
      options: [...prev.options, { text: '', id: Date.now() }],
    }));
  };

  const removePollOption = (id) => {
    setPollData((prev) => ({
      ...prev,
      options: prev.options.filter((opt) => opt.id !== id),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setHasSubmitted(true);
    setErrorMsg('');

    if (!content.trim() && filesList.length === 0 && !mediaLink && !pollData.question) return;
    if (isIntegrationMode && !integrationSourcePostId) {
      setErrorMsg('Seleziona il post da integrare prima di pubblicare.');
      return;
    }
    if (isSourceMode && !mediaLink.trim()) {
      setErrorMsg(t('feed.source.error', 'Inserisci l’URL della fonte prima di pubblicare.'));
      return;
    }

    const formData = new FormData();
    formData.append('content', content);
    const accessTopic =
      selectedThreads[0] || currentUser?.topicMemberships?.[0]?.topic || 'general';
    formData.append('topic', accessTopic);
    formData.append('postType', topic);
    if (title) formData.append('title', title);
    if (integrationSourcePostId) {
      formData.append('integrationSourcePost', integrationSourcePostId);
    }
    if (isVisionMode) {
      formData.append('visionHorizon', visionHorizon);
    }

    if (filesList.length > 0) {
      for (const f of filesList) {
        formData.append('files', f);
      }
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
      if (pollData.options.some((opt) => !opt.text.trim())) {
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

    formData.append('visibility', visibility);

    const action = await dispatch(createPost(formData));
    if (createPost.fulfilled.match(action)) {
      setContent('');
      setTitle('');
      setFile(null);
      setMediaLink('');
      setPreview(null);
      setLinkPreview(null);
      setTopic('insight');
      setPollData({
        question: '',
        options: [
          { text: '', id: 1 },
          { text: '', id: 2 },
        ],
        type: 'text',
        deadline: '',
      });
      setSelectedThreads([]);
      setIntegrationSourcePostId('');
      setIntegrationSearch('');
      setIntegrationPosts([]);
      setVisionHorizon(DEFAULT_VISION_HORIZON);
      setIsMediaExpanded(false);
      setIsInputActive(false);
      setHasSubmitted(false);
      setErrorMsg('');
      setVisibility('public');
      onClose();
    } else {
      const payload = action.payload;
      const fallback = action.error?.message || '';
      const code = typeof payload === 'object' && payload ? payload.code : undefined;
      const msgFromPayload =
        (typeof payload === 'string' ? payload : payload?.message || payload?.error) || '';
      let friendly = msgFromPayload || fallback || t('feed.createPostError');
      if (code === 'NOT_MEMBER') {
        friendly = 'Seleziona un thread a cui sei iscritto per pubblicare.';
      } else if (code === 'LEVEL_TOO_LOW') {
        friendly = 'Livello insufficiente per pubblicare in questo thread (richiesto livello ≥ 1).';
      } else if (code === 'UNAUTHORIZED' || code === 'AUTH_MISSING') {
        friendly = 'Sessione non valida. Effettua l’accesso e riprova.';
      } else if (
        friendly === 'Backend unavailable' ||
        friendly.toLowerCase().includes('backend unavailable') ||
        friendly.toLowerCase().includes('econnrefused')
      ) {
        friendly =
          'Backend non raggiungibile. Avvia il backend (http://localhost:5001) o verifica VITE_API_URL.';
      }
      setErrorMsg(friendly);
    }
  };

  if (!isOpen) return null;

  const CurrentTopicIcon = topics.find((t) => t.id === topic)?.icon || FileText;
  const selectedIntegrationPost =
    integrationPosts.find((post) => post?._id === integrationSourcePostId) || null;
  const modalAvatarStyle = {
    width: '2.5rem',
    height: '2.5rem',
    minWidth: '2.5rem',
    minHeight: '2.5rem',
    flex: '0 0 2.5rem',
  };
  const overlayStyle = {
    position: 'fixed',
    inset: '0',
    zIndex: 120,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1rem',
  };
  const panelStyle = {
    width: '100%',
    maxWidth: isThreadMode ? '48rem' : '32rem',
    minHeight: isThreadMode ? '600px' : 'auto',
    maxHeight: 'min(88vh, 920px)',
  };

  return createPortal(
    <div
      className="bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
      style={overlayStyle}
      role="dialog"
      aria-modal="true"
      aria-label={t('feed.createPost')}
    >
      <div
        className="glass-elevated flex w-full flex-col overflow-hidden transition-all duration-300 ease-in-out"
        style={panelStyle}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/85 p-4">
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
        {hasSubmitted && displayErrorMsg && (
          <div className="mx-4 mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-md text-red-500 text-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-1">
            <X size={16} />
            {displayErrorMsg}
          </div>
        )}

        {/* Body */}
        <div className="p-4 overflow-y-auto max-h-[70vh]">
          <div className="flex gap-3 mb-4">
            <div
              className="h-10 w-10 rounded-full overflow-hidden border border-[var(--border-medium)] flex-shrink-0"
              style={modalAvatarStyle}
            >
              {currentUser?.profileImage ? (
                <img
                  src={currentUser.profileImage}
                  alt={currentUser.username}
                  className="h-full w-full object-cover"
                  style={{ width: '100%', height: '100%' }}
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-secondary)] font-semibold">
                  {currentUser?.username?.[0]?.toUpperCase() || 'U'}
                </div>
              )}
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {currentUser?.username}
              </div>

              {/* Visibility Selector */}
              <div className="relative mt-1" ref={visibilityRef}>
                <button
                  type="button"
                  onClick={() => setIsVisibilityOpen((v) => !v)}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[var(--bg-base)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors w-fit"
                >
                  {(() => {
                    const opt = VISIBILITY_OPTIONS.find((o) => o.id === visibility);
                    const Icon = opt?.icon || Globe;
                    return <Icon className="w-3.5 h-3.5" />;
                  })()}
                  {VISIBILITY_OPTIONS.find((o) => o.id === visibility)?.label}
                  <ChevronDown
                    className={`w-3 h-3 transition-transform ${isVisibilityOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {isVisibilityOpen && (
                  <div className="absolute left-0 top-full z-30 mt-1 w-64 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xl animate-in fade-in slide-in-from-top-1 duration-150">
                    {VISIBILITY_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const isActive = opt.id === visibility;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setVisibility(opt.id);
                            setIsVisibilityOpen(false);
                          }}
                          className={`flex w-full items-start gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left transition-colors ${
                            isActive ? 'bg-[var(--accent-soft)]/30' : 'hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          <Icon
                            className={`mt-0.5 h-4 w-4 shrink-0 ${isActive ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold text-[var(--text-primary)]">
                              {opt.label}
                            </span>
                            <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--text-muted)]">
                              {opt.description}
                            </span>
                          </span>
                          {isActive && (
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                          )}
                        </button>
                      );
                    })}

                    <div className="my-1 h-px bg-[var(--border-subtle)]" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsVisibilityOpen(false);
                        setIsThreadModalOpen(true);
                      }}
                      className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      <span>{t('feed.manageThreads')}</span>
                      {selectedThreads.length > 0 && (
                        <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-on-accent)]">
                          {selectedThreads.length}
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>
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
                    placeholder={`${t('feed.titleFor')} ${topics.find((t) => t.id === topic)?.label}...`}
                    value={title}
                    onChange={handleTitleChange}
                    className="w-full bg-transparent text-lg font-semibold placeholder-[var(--text-muted)] focus:outline-none border-b border-transparent focus:border-[var(--border-subtle)] transition-colors pb-1"
                    autoFocus
                  />
                </div>
              )}

              <textarea
                className={`w-full bg-transparent text-[var(--text-primary)] placeholder-[var(--text-muted)] text-base resize-none focus:outline-none transition-all duration-300 ease-in-out ${isThreadMode || isVisionMode ? 'min-h-[400px]' : 'min-h-[120px]'}`}
                placeholder={t('feed.thinking', { username: currentUser?.username })}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onFocus={() => setIsInputActive(true)}
                autoFocus={!isInputActive && !title}
              ></textarea>
            </div>

            {isIntegrationMode && (
              <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4">
                <div className="space-y-1">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <AlignJustify className="h-4 w-4 text-[var(--accent)]" />
                    Scegli il post da integrare
                  </h4>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    Seleziona uno dei tuoi post pubblicati e usa la ricerca testuale per trovarlo
                    piu velocemente.
                  </p>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={integrationSearch}
                    onChange={(e) => setIntegrationSearch(e.target.value)}
                    placeholder="Cerca per titolo o contenuto"
                    className="w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
                  />
                </div>

                {selectedIntegrationPost && (
                  <div className="rounded-[var(--radius-md)] border border-[var(--accent-soft)] bg-[var(--accent-soft)]/20 px-3 py-2 text-xs text-[var(--text-primary)]">
                    Collegato a:{' '}
                    <span className="font-semibold">
                      {selectedIntegrationPost.title?.trim() ||
                        String(selectedIntegrationPost.content || '').slice(0, 72) ||
                        'Post senza titolo'}
                    </span>
                  </div>
                )}

                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {isLocalInteractionMode ? (
                    <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-3 text-sm text-[var(--text-secondary)]">
                      Stai usando l&apos;accesso ospite: accedi con il tuo account per selezionare i
                      tuoi post.{' '}
                      <button
                        type="button"
                        onClick={handleGoToLogin}
                        className="font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)]"
                      >
                        Accedi
                      </button>
                    </div>
                  ) : integrationLoading ? (
                    <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-3 text-sm text-[var(--text-secondary)]">
                      Caricamento dei tuoi post...
                    </div>
                  ) : integrationError ? (
                    <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-3 text-sm text-[var(--text-secondary)]">
                      {integrationError}
                    </div>
                  ) : integrationPosts.length === 0 ? (
                    <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-3 text-sm text-[var(--text-secondary)]">
                      Non ci sono ancora post pubblicati da integrare.
                    </div>
                  ) : filteredIntegrationPosts.length === 0 ? (
                    <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-3 text-sm text-[var(--text-secondary)]">
                      Nessun post trovato con questa ricerca.
                    </div>
                  ) : (
                    filteredIntegrationPosts.map((post) => {
                      const isSelected = integrationSourcePostId === post?._id;
                      const titleText =
                        post?.title?.trim() ||
                        String(post?.content || '').slice(0, 72) ||
                        'Post senza titolo';
                      const previewText =
                        String(post?.content || '').trim() || 'Nessun contenuto testuale';

                      return (
                        <button
                          key={post._id}
                          type="button"
                          onClick={() => setIntegrationSourcePostId(post._id)}
                          className={`flex w-full items-start justify-between gap-3 rounded-[var(--radius-md)] border px-3 py-3 text-left transition-colors ${
                            isSelected
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/20'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                              {titleText}
                            </span>
                            <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-[var(--text-secondary)]">
                              {previewText}
                            </span>
                            <span className="mt-2 block text-[11px] text-[var(--text-muted)]">
                              {post?.createdAt
                                ? new Date(post.createdAt).toLocaleDateString('it-IT')
                                : ''}
                            </span>
                          </span>

                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              isSelected
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--text-on-accent)]'
                                : 'border-[var(--border-subtle)] text-transparent'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Orizzonte temporale (topic Visione) */}
            {isVisionMode && (
              <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4 animate-in fade-in zoom-in-95 duration-200">
                <div className="space-y-1">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <Telescope className="h-4 w-4 text-[var(--accent)]" />
                    {t('feed.vision.sectionTitle', 'Orizzonte temporale')}
                  </h4>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {t('feed.vision.hint', 'A che distanza temporale si colloca la tua visione?')}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {VISION_HORIZON_OPTIONS.map((option) => {
                    const isActive = visionHorizon === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setVisionHorizon(option.id)}
                        className={`rounded-[var(--radius-sm)] border px-3 py-2 text-sm font-medium transition-colors ${
                          isActive
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]/30 text-[var(--accent)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {t(option.labelKey, option.fallback)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Fonte esterna (topic Fonte) */}
            {isSourceMode && (
              <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4 animate-in fade-in zoom-in-95 duration-200">
                <div className="space-y-1">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <LinkIcon className="h-4 w-4 text-[var(--accent)]" />
                    {t('feed.source.sectionTitle', 'Fonte esterna')}
                  </h4>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {t(
                      'feed.source.hint',
                      'Incolla l’URL della fonte: è obbligatorio per i post di tipo Fonte.',
                    )}
                  </p>
                </div>

                <div className="relative">
                  <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="url"
                    value={mediaLink}
                    onChange={handleMediaLinkChange}
                    placeholder={t('feed.source.placeholder', 'https://...')}
                    className="w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
                  />
                </div>

                {isLinkLoading && (
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent"></div>
                    {t('feed.loadingPreview', 'Caricamento anteprima...')}
                  </div>
                )}

                {!isLinkLoading && linkPreview && (
                  <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    {linkPreview.image && (
                      <div className="h-32 overflow-hidden bg-[var(--bg-elevated)]">
                        <img
                          src={linkPreview.image}
                          alt={linkPreview.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-3">
                      <div className="line-clamp-2 text-sm font-semibold text-[var(--text-primary)]">
                        {linkPreview.title}
                      </div>
                      {linkPreview.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                          {linkPreview.description}
                        </p>
                      )}
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                        <Globe size={10} />
                        <span className="break-all">{linkPreview.url || mediaLink}</span>
                      </div>
                    </div>
                  </div>
                )}

                {!isLinkLoading && !linkPreview && preview && (
                  <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
                    <img
                      src={preview}
                      alt="Anteprima fonte"
                      className="h-auto w-full max-h-48 object-cover"
                    />
                  </div>
                )}
              </div>
            )}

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
                  onChange={(e) => setPollData({ ...pollData, question: e.target.value })}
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
                        <button
                          type="button"
                          onClick={() => removePollOption(opt.id)}
                          className="text-[var(--text-secondary)] hover:text-[var(--error)] p-1"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={addPollOption}
                  className="text-sm text-[var(--accent)] font-medium hover:underline flex items-center gap-1"
                >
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
                      onChange={(e) => setPollData({ ...pollData, deadline: e.target.value })}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-[var(--text-secondary)] block mb-1 flex items-center gap-1">
                      <List className="w-3 h-3" /> {t('feed.answerType')}
                    </label>
                    <select
                      value={pollData.type}
                      onChange={(e) => setPollData({ ...pollData, type: e.target.value })}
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
                  <button
                    type="button"
                    onClick={() => setIsMediaExpanded(false)}
                    className="px-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4">
                  {mediaType === 'file' ? (
                    <div
                      className="border-2 border-dashed border-[var(--border-subtle)] rounded-lg p-8 text-center hover:border-[var(--accent)] hover:bg-[var(--bg-hover)] transition-all cursor-pointer relative group"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const arr = Array.from(e.dataTransfer.files || []);
                        if (arr.length > 0) handleFileChange({ target: { files: arr } });
                      }}
                    >
                      <input
                        type="file"
                        accept="image/*,video/*,audio/*"
                        multiple
                        onChange={handleFileChange}
                        className="absolute inset-0 opacity-0 cursor-pointer z-10"
                      />
                      <div className="bg-[var(--bg-surface)] p-3 rounded-full inline-block mb-3 shadow-sm group-hover:scale-110 transition-transform">
                        <UploadCloud className="w-8 h-8 text-[var(--accent)]" />
                      </div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        Clicca o trascina un file qui
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        Supporta Immagini, Video (MP4, WebM) e Audio
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                            />
                          </svg>
                        </span>
                        <input
                          type="url"
                          placeholder={t('feed.mediaLinkPlaceholder')}
                          value={mediaLink}
                          onChange={handleMediaLinkChange}
                          className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-full pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-[var(--accent)] transition-all"
                        />
                      </div>
                      {preview && (
                        <div className="mt-2 bg-[var(--bg-surface)] rounded border border-[var(--border-subtle)] p-2">
                          <p className="text-xs text-[var(--text-muted)] mb-1">Preview Link:</p>
                          <a
                            href={mediaLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block break-all text-sm text-[var(--accent)] hover:underline"
                          >
                            {mediaLink}
                          </a>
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
                  className="absolute top-2 right-2 z-10 rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)]/90 p-1 text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--bg-hover)]"
                >
                  <X className="w-4 h-4" />
                </button>

                {mediaType === 'file' && preview && file?.type.startsWith('image/') && (
                  <img
                    src={preview}
                    alt="Preview"
                    className="w-full h-auto rounded-[var(--radius-md)] max-h-[300px] object-cover"
                  />
                )}
                {mediaType === 'file' && preview && file?.type.startsWith('video/') && (
                  <video
                    src={preview}
                    controls
                    className="w-full h-auto rounded-[var(--radius-md)] max-h-[300px]"
                  />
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
                        <img
                          src={linkPreview.image}
                          alt={linkPreview.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-3">
                      <h4 className="mb-1 line-clamp-2 text-sm font-bold leading-tight text-[var(--text-primary)]">
                        {linkPreview.title}
                      </h4>
                      {linkPreview.description && (
                        <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mb-1">
                          {linkPreview.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-[10px] text-[var(--text-muted)]">
                        <Globe size={10} />
                        <span className="break-all">{new URL(linkPreview.url).hostname}</span>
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
                    <img
                      src={preview}
                      alt="Link preview"
                      className="w-full h-auto max-h-[300px] object-cover"
                      onError={(e) => {
                        // If image fails to load, maybe it's a video or invalid
                        e.target.style.display = 'none';
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {/* Media Upload Trigger: nascosto per "Fonte", che accetta solo un URL esterno */}
                {!isSourceMode && (
                  <button
                    type="button"
                    onClick={() => setIsMediaExpanded(!isMediaExpanded)}
                    className={`p-2 rounded-full hover:bg-[var(--bg-hover)] transition-colors relative group ${isMediaExpanded ? 'text-[var(--accent)] bg-[var(--bg-elevated)]' : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'}`}
                    aria-label="Aggiungi media"
                  >
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs bg-[var(--bg-tooltip)] text-[var(--text-inverse)] rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                      Aggiungi media
                    </span>
                  </button>
                )}

                {/* Topic Selector & Editor */}
                <div className="relative flex max-w-full items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-1.5 transition-all cursor-pointer hover:border-[var(--accent-soft)] focus-within:border-[var(--accent)] focus-within:ring-1 focus-within:ring-[var(--accent-soft)]">
                  <div className="flex items-center justify-center">
                    <CurrentTopicIcon className="w-4 h-4 text-[var(--accent)]" />
                  </div>
                  <div className="w-px h-4 bg-[var(--border-subtle)] mx-1"></div>
                  <input
                    type="text"
                    value={customLabel}
                    readOnly
                    disabled
                    className="w-24 max-w-[32vw] cursor-pointer bg-transparent text-sm font-medium text-[var(--text-secondary)] opacity-100 placeholder-[var(--text-muted)] focus:outline-none sm:w-32"
                    placeholder={t('feed.labelPlaceholder')}
                    aria-label={t('feed.labelPlaceholder')}
                    tabIndex="-1"
                  />
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    aria-label="Cambia tipo topic"
                  >
                    {topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={
                  createStatus === 'loading' ||
                  (!content.trim() && !file && !mediaLink) ||
                  isOverLimit ||
                  (isIntegrationMode && !integrationSourcePostId) ||
                  (isSourceMode && !mediaLink.trim())
                }
                className={`shrink-0 px-6 py-2 rounded-full font-medium text-sm transition-all shadow-sm ${
                  createStatus === 'loading'
                    ? 'bg-[var(--bg-disabled)] text-[var(--text-disabled)] cursor-wait'
                    : (content.trim() || file || mediaLink) &&
                        !isOverLimit &&
                        (!isSourceMode || mediaLink.trim())
                      ? 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)] hover:shadow-md'
                      : 'bg-[var(--bg-disabled)] text-[var(--text-disabled)] cursor-not-allowed'
                }`}
              >
                {createStatus === 'loading' ? 'Pubblico…' : 'Pubblica'}
              </button>
            </div>
            <div className="flex justify-end mt-2">
              <span
                className={`text-xs transition-colors duration-300 ${isOverLimit ? 'text-[var(--error)] font-bold' : isThreadMode || isVisionMode ? 'text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'}`}
              >
                {isThreadMode || isVisionMode
                  ? t('feed.noWordLimit', 'Nessun limite di parole')
                  : `${wordCount}/${WORD_LIMIT} parole`}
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
    document.body,
  );
};

const CreatePost = () => {
  const { currentUser } = useSelector((state) => state.user);
  const { t } = useLanguage();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const composerAvatarStyle = {
    width: '2.5rem',
    height: '2.5rem',
    minWidth: '2.5rem',
    minHeight: '2.5rem',
    flex: '0 0 2.5rem',
  };

  const openComposer = () => {
    setIsModalOpen(true);
  };

  if (!currentUser) return null;

  return (
    <>
      <div className="mx-auto flex w-full max-w-[760px] items-center gap-4 px-4 py-4 sm:gap-5 sm:px-5 sm:py-5">
        {/* Avatar */}
        <div className="flex-shrink-0">
          <div
            className="h-12 w-12 rounded-full overflow-hidden border border-[var(--glass-border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-sm)]"
            style={composerAvatarStyle}
          >
            {currentUser.profileImage ? (
              <img
                src={currentUser.profileImage}
                alt={currentUser.username}
                className="h-full w-full object-cover"
                style={{ width: '100%', height: '100%' }}
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-[var(--text-secondary)] text-sm font-semibold">
                {currentUser.username?.[0]?.toUpperCase() || 'U'}
              </div>
            )}
          </div>
        </div>

        {/* Trigger Area - Imitates Form */}
        <div className="flex-1">
          <button
            type="button"
            onClick={openComposer}
            className="group relative flex w-full cursor-pointer touch-manipulation select-none items-center gap-5 overflow-hidden rounded-[calc(var(--panel-radius)-4px)] border border-[var(--glass-border)] px-4 py-4.5 text-left shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:ring-offset-2 focus:ring-offset-[var(--bg-base)] disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:py-5"
            style={{ backgroundImage: 'var(--surface-hero-gradient)' }}
            aria-label={t('feed.createPost')}
            aria-haspopup="dialog"
            aria-expanded={isModalOpen}
          >
            <span
              className="pointer-events-none absolute inset-0 opacity-80"
              style={{ backgroundImage: 'var(--surface-hero-sheen)' }}
            ></span>
            <span className="pointer-events-none relative flex min-w-0 items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] text-[var(--accent)] shadow-[var(--shadow-sm)]">
                <MessageSquare className="h-5.5 w-5.5" />
              </span>
              <span className="min-w-0">
                <span className="block text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--text-muted)]">
                  Nuovo Thread
                </span>
                <span className="mt-1 block line-clamp-2 text-[19px] font-semibold leading-tight text-[var(--text-primary)] sm:text-xl">
                  {t('feed.newThread')}
                </span>
                <span className="mt-1.5 hidden text-sm leading-relaxed text-[var(--text-secondary)] sm:block">
                  Condividi un pensiero, una fonte o una direzione.
                </span>
              </span>
            </span>
          </button>
        </div>
      </div>

      {isModalOpen && (
        <CreatePostModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
      )}
    </>
  );
};

export default CreatePost;

CreatePostModal.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
};
