import { useState } from 'react';
import { FileAudio, ExternalLink, FileText } from 'lucide-react';
import PropTypes from 'prop-types';

const MediaDisplay = ({ mediaUrl, mediaType, link, title }) => {
    const [showTranscription, setShowTranscription] = useState(false);
    const [transcription, setTranscription] = useState(null);

    const [isTranscribing, setIsTranscribing] = useState(false);

    // Mock transcription function
    const handleTranscribe = () => {
        setIsTranscribing(true);
        // Simulate API delay
        setTimeout(() => {
            setTranscription("Questa è una trascrizione simulata del contenuto audio.\n\nIn un ambiente di produzione, questo testo verrebbe generato automaticamente utilizzando API di Speech-to-Text (come Google Cloud Speech-to-Text o OpenAI Whisper) non appena il file viene caricato o su richiesta dell'utente.\n\nIl sistema è progettato per supportare:\n- Riconoscimento multilingua\n- Punteggiatura automatica\n- Identificazione dei parlanti");
            setIsTranscribing(false);
            setShowTranscription(true);
        }, 1500);
    };

    // Helper to detect embeddable links
    const getEmbedUrl = (url) => {
        if (!url) return null;
        
        // YouTube
        const ytMatch = url.match(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;

        // Vimeo
        const vimeoMatch = url.match(/(?:https?:\/\/)?(?:www\.)?vimeo\.com\/(\d+)/);
        if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;

        return null;
    };

    const embedUrl = link?.url ? getEmbedUrl(link.url) : (mediaType === 'link' ? getEmbedUrl(mediaUrl) : null);

    if (embedUrl) {
        return (
            <div className="relative rounded-[var(--radius-lg)] overflow-hidden bg-black aspect-video">
                <iframe 
                    src={embedUrl} 
                    className="w-full h-full" 
                    frameBorder="0" 
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                    allowFullScreen
                    title={title || "Video content"}
                ></iframe>
            </div>
        );
    }

    if (link && link.url) {
        return (
            <div className="border border-[var(--border-subtle)] rounded-[var(--radius-lg)] overflow-hidden bg-[var(--bg-base)] hover:bg-[var(--bg-hover)] transition-colors">
                <a href={link.url} target="_blank" rel="noopener noreferrer" className="block group">
                    {link.preview?.image ? (
                        <div className="h-48 overflow-hidden bg-gray-100">
                            <img 
                                src={link.preview.image} 
                                alt={link.preview.title || "Link preview"} 
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                loading="lazy"
                            />
                        </div>
                    ) : (
                         <div className="h-32 bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-muted)]">
                            <ExternalLink size={48} strokeWidth={1} />
                        </div>
                    )}
                    <div className="p-4">
                        <h4 className="font-bold text-[var(--text-primary)] mb-1 line-clamp-2 group-hover:text-[var(--accent)] transition-colors">
                            {link.preview?.title || title || link.url}
                        </h4>
                        {link.preview?.description && (
                            <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mb-2">
                                {link.preview.description}
                            </p>
                        )}
                        <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                            <ExternalLink size={12} />
                            <span>{new URL(link.url).hostname}</span>
                        </div>
                    </div>
                </a>
            </div>
        );
    }

    if (!mediaUrl) return null;

    if (mediaType === 'video') {
        return (
            <div className="relative rounded-[var(--radius-lg)] overflow-hidden bg-black aspect-video">
                <video 
                    controls 
                    className="w-full h-full object-contain"
                    poster={link?.preview?.image} // Optional poster if available
                >
                    <source src={mediaUrl} type="video/mp4" />
                    <source src={mediaUrl} type="video/webm" />
                    <source src={mediaUrl} type="video/ogg" />
                    Your browser does not support the video tag.
                </video>
            </div>
        );
    }

    if (mediaType === 'audio') {
        return (
            <div className="bg-[var(--bg-elevated)] p-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
                <div className="flex items-center gap-4 mb-3">
                    <div className="w-12 h-12 rounded-full bg-[var(--accent-soft)] flex items-center justify-center flex-shrink-0 text-[var(--accent)]">
                        <FileAudio size={24} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-[var(--text-primary)] truncate">
                            {title || "Audio Clip"}
                        </h4>
                        <p className="text-xs text-[var(--text-muted)]">Audio file</p>
                    </div>
                </div>
                
                <audio controls className="w-full mb-3 custom-audio-player">
                    <source src={mediaUrl} />
                    Your browser does not support the audio element.
                </audio>

                <div className="mt-2">
                    <button 
                        onClick={() => setShowTranscription(!showTranscription)}
                        className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors"
                    >
                        <FileText size={14} />
                        {showTranscription ? "Nascondi trascrizione" : "Mostra trascrizione"}
                    </button>

                    {showTranscription && (
                        <div className="mt-3 p-3 bg-[var(--bg-base)] rounded-[var(--radius-md)] border border-[var(--border-subtle)] text-sm text-[var(--text-secondary)] animate-in fade-in slide-in-from-top-1 duration-200">
                            {transcription ? (
                                <>
                                    <p className="whitespace-pre-wrap">{transcription}</p>
                                    <div className="mt-2 flex justify-end">
                                        <button 
                                            onClick={() => {
                                                const element = document.createElement("a");
                                                const file = new Blob([transcription], {type: 'text/plain'});
                                                element.href = URL.createObjectURL(file);
                                                element.download = "trascrizione.txt";
                                                document.body.appendChild(element);
                                                element.click();
                                                document.body.removeChild(element);
                                            }}
                                            className="text-xs flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                                        >
                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                            </svg>
                                            Download
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="flex flex-col items-center py-2 gap-2">
                                    <p className="text-[var(--text-muted)] italic">Nessuna trascrizione disponibile.</p>
                                    <button 
                                        onClick={handleTranscribe}
                                        disabled={isTranscribing}
                                        className="px-3 py-1.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs rounded-full hover:bg-[var(--bg-hover)] transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {isTranscribing ? (
                                            <>
                                                <div className="w-3 h-3 border-2 border-[var(--text-primary)] border-t-transparent rounded-full animate-spin"></div>
                                                Generazione in corso...
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                                                </svg>
                                                Genera trascrizione (AI)
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Default to image
    return (
        <div className="rounded-[var(--radius-lg)] overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)]">
            <img 
                src={mediaUrl} 
                alt="Post content" 
                className="w-full h-auto max-h-[600px] object-cover" 
                loading="lazy"
            />
        </div>
    );
};

export default MediaDisplay;

MediaDisplay.propTypes = {
  link: PropTypes.object,
  mediaType: PropTypes.string,
  mediaUrl: PropTypes.string,
  title: PropTypes.string,
};
