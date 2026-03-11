import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { analyzePage } from '../../utils/pageAnalysis';

const PageAnalyzer = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [analysis, setAnalysis] = useState(null);
    const [activeTab, setActiveTab] = useState('issues');
    const location = useLocation();

    const [previousScore, setPreviousScore] = useState(null);

    const runAnalysis = useCallback(() => {
        // Wait for DOM to update
        setTimeout(() => {
            const result = analyzePage();
            
            // Check for previous score for this path
            const stored = localStorage.getItem(`vybe_analysis_${location.pathname}`);
            if (stored) {
                setPreviousScore(JSON.parse(stored));
            }

            setAnalysis(result);
            
            // Save current as previous for next time (or separate 'baseline'?)
            // For now, let's just save the current one as the latest record
            localStorage.setItem(`vybe_analysis_${location.pathname}`, JSON.stringify(result.score));
        }, 500);
    }, [location.pathname]);

    useEffect(() => {
        if (isOpen) {
            runAnalysis();
        }
    }, [isOpen, runAnalysis]);

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                className="fixed bottom-4 left-4 z-50 bg-[var(--accent)] text-white p-3 rounded-full shadow-lg hover:opacity-90 transition-all opacity-50 hover:opacity-100"
                title="Analizza Pagina"
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 12h-4l-3 9L9 3l-3 9H2"></path>
                </svg>
            </button>
        );
    }

    const getSeverityColor = (severity) => {
        switch (severity) {
            case 'critical': return 'text-red-600 bg-red-50 border-red-200';
            case 'high': return 'text-orange-600 bg-orange-50 border-orange-200';
            case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
            default: return 'text-blue-600 bg-blue-50 border-blue-200';
        }
    };

    return (
        <div className="fixed top-0 right-0 h-full w-full md:w-[400px] bg-[var(--bg-surface)] shadow-2xl z-50 overflow-hidden flex flex-col border-l border-[var(--border-subtle)] animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-base)]">
                <div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--accent)]">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="12" y1="16" x2="12" y2="12"></line>
                            <line x1="12" y1="8" x2="12.01" y2="8"></line>
                        </svg>
                        Page Health
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">Analisi in tempo reale</p>
                </div>
                <button 
                    onClick={() => setIsOpen(false)}
                    className="p-2 hover:bg-[var(--bg-hover)] rounded-full text-[var(--text-secondary)] transition-colors"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {analysis ? (
                    <>
                        {/* Score Card */}
                        <div className="bg-[var(--bg-elevated)] p-6 rounded-[var(--radius-lg)] text-center border border-[var(--border-subtle)]">
                            <div className="relative inline-flex items-center justify-center mb-2">
                                <svg className="transform -rotate-90 w-24 h-24">
                                    <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-[var(--border-subtle)]" />
                                    <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="8" fill="transparent" 
                                        strokeDasharray={251.2} 
                                        strokeDashoffset={251.2 - (251.2 * analysis.score) / 100} 
                                        className={`${analysis.score > 80 ? 'text-green-500' : analysis.score > 50 ? 'text-yellow-500' : 'text-red-500'} transition-all duration-1000`} 
                                    />
                                </svg>
                                <span className="absolute text-2xl font-bold text-[var(--text-primary)]">{analysis.score}</span>
                            </div>
                            <p className="text-sm font-medium text-[var(--text-secondary)]">Punteggio Complessivo</p>
                            {previousScore !== null && (
                                <p className={`text-xs mt-2 ${analysis.score >= previousScore ? 'text-green-600' : 'text-red-600'}`}>
                                    {analysis.score >= previousScore ? '↑' : '↓'} {Math.abs(analysis.score - previousScore)} vs ultima analisi
                                </p>
                            )}
                        </div>

                        {/* Tabs */}
                        <div className="flex border-b border-[var(--border-subtle)]">
                            <button 
                                onClick={() => setActiveTab('issues')}
                                className={`flex-1 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'issues' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                            >
                                Problemi ({analysis.issues.length})
                            </button>
                            <button 
                                onClick={() => setActiveTab('suggestions')}
                                className={`flex-1 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'suggestions' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                            >
                                Suggerimenti ({analysis.suggestions.length})
                            </button>
                            <button 
                                onClick={() => setActiveTab('metrics')}
                                className={`flex-1 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'metrics' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                            >
                                Metriche
                            </button>
                        </div>

                        {/* Tab Content */}
                        <div className="mt-4 space-y-3">
                            {activeTab === 'issues' && (
                                analysis.issues.length > 0 ? (
                                    analysis.issues.map((issue, idx) => (
                                        <div key={idx} className={`p-3 rounded-[var(--radius-md)] border text-sm ${getSeverityColor(issue.severity)}`}>
                                            <div className="flex items-start justify-between mb-1">
                                                <span className="font-bold uppercase text-[10px] tracking-wider px-1.5 py-0.5 rounded bg-white/50 border border-black/5">{issue.category}</span>
                                                <span className="text-[10px] font-semibold uppercase opacity-75">{issue.severity}</span>
                                            </div>
                                            <p className="font-medium mb-1">{issue.message}</p>
                                            {issue.element && <code className="text-[10px] bg-black/5 px-1 py-0.5 rounded block truncate mt-1">{issue.element}</code>}
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-8 text-[var(--text-muted)]">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="w-12 h-12 mx-auto mb-2 opacity-20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                                            <polyline points="22 4 12 14.01 9 11.01"></polyline>
                                        </svg>
                                        <p>Ottimo lavoro! Nessun problema rilevato.</p>
                                    </div>
                                )
                            )}

                            {activeTab === 'suggestions' && (
                                analysis.suggestions.length > 0 ? (
                                    analysis.suggestions.map((sugg, idx) => (
                                        <div key={idx} className="p-3 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)]">
                                            <div className="flex items-center gap-2 mb-2">
                                                <span className="w-2 h-2 rounded-full bg-[var(--accent)]"></span>
                                                <span className="text-xs font-bold text-[var(--text-secondary)] uppercase">{sugg.category}</span>
                                            </div>
                                            <p className="text-sm text-[var(--text-primary)]">{sugg.action}</p>
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-8 text-[var(--text-muted)]">
                                        <p>Nessun suggerimento al momento.</p>
                                    </div>
                                )
                            )}

                            {activeTab === 'metrics' && (
                                <div className="grid grid-cols-2 gap-3">
                                    {Object.entries(analysis.metrics).map(([key, value]) => (
                                        <div key={key} className="p-3 bg-[var(--bg-elevated)] rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
                                            <p className="text-xs text-[var(--text-muted)] uppercase mb-1">{key}</p>
                                            <p className="text-xl font-bold text-[var(--text-primary)]">{value}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex items-center justify-center h-40">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                )}
            </div>
            
            {/* Footer */}
            <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-base)]">
                <button 
                    onClick={runAnalysis}
                    className="w-full py-2 bg-[var(--accent)] text-white rounded-[var(--radius-md)] font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3"></path>
                    </svg>
                    Aggiorna Analisi
                </button>
            </div>
        </div>
    );
};

export default PageAnalyzer;
