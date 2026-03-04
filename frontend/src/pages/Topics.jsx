 si
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, TrendingUp, Check } from 'lucide-react';
import { MOCK_TOPICS } from '../data/mockTopics';

const Topics = () => {
    const [topics, setTopics] = useState(MOCK_TOPICS);
    const [filter, setFilter] = useState('all'); // 'all', 'trending', 'followed'

    const handleToggleFollow = (e, topicId) => {
        e.preventDefault();
        e.stopPropagation();
        setTopics(prev => prev.map(t => 
            t.id === topicId ? { ...t, isFollowed: !t.isFollowed } : t
        ));
    };

    const filteredTopics = topics.filter(t => {
        if (filter === 'trending') return t.trending;
        if (filter === 'followed') return t.isFollowed;
        return true;
    });

    const trendingTopics = topics.filter(t => t.trending);

    return (
        <div className="min-h-screen bg-[var(--bg-app)] pb-20 md:pb-0">
            {/* Header */}
            <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] py-8 px-4">
                <div className="max-w-4xl mx-auto">
                    <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Topics</h1>
                    <p className="text-[var(--text-secondary)]">Esplora le categorie e unisciti alle discussioni.</p>
                </div>
            </div>

            <div className="max-w-4xl mx-auto px-4 py-8">
                
                {/* Pill Bar Filters */}
                <div className="flex items-center gap-2 mb-8 overflow-x-auto pb-2 scrollbar-hide">
                    {[
                        { id: 'all', label: 'Tutti' },
                        { id: 'trending', label: 'Trending' },
                        { id: 'followed', label: 'Seguiti' }
                    ].map(item => (
                        <button
                            key={item.id}
                            onClick={() => setFilter(item.id)}
                            className={`
                                px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors
                                ${filter === item.id 
                                    ? 'bg-[var(--accent)] text-white shadow-sm' 
                                    : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                                }
                            `}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                {/* Trending Section (only shown when filter is 'all' or 'trending') */}
                {(filter === 'all' || filter === 'trending') && (
                    <div className="mb-10">
                        <div className="flex items-center gap-2 mb-4">
                            <TrendingUp className="text-[var(--accent)]" size={20} />
                            <h2 className="text-xl font-bold text-[var(--text-primary)]">In Tendenza</h2>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {trendingTopics.map(topic => (
                                <Link 
                                    key={topic.id} 
                                    to={`/topics/${topic.id}`}
                                    className="group relative bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-lg)] p-4 hover:border-[var(--accent)] hover:shadow-md transition-all duration-200"
                                >
                                    <div className="flex items-start justify-between mb-2">
                                        <div className="w-10 h-10 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] flex items-center justify-center shadow-sm border border-[var(--border-subtle)] text-[var(--accent)]">
                                        <topic.icon size={20} />
                                    </div>
                                        <div className="flex items-center gap-2">
                                            <span className="bg-[var(--bg-surface-highlight)] text-[var(--text-secondary)] text-xs font-medium px-2 py-1 rounded-full">
                                                Trending
                                            </span>
                                            <button
                                                onClick={(e) => handleToggleFollow(e, topic.id)}
                                                className={`
                                                    w-8 h-8 rounded-full flex items-center justify-center transition-colors
                                                    ${topic.isFollowed 
                                                        ? 'bg-[var(--accent)] text-white' 
                                                        : 'border border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                                                    }
                                                `}
                                                title={topic.isFollowed ? "Smetti di seguire" : "Segui"}
                                            >
                                                {topic.isFollowed ? <Check size={16} /> : <span className="text-xs font-bold">+</span>}
                                            </button>
                                        </div>
                                    </div>
                                    <h3 className="font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors mb-1">
                                        {topic.name}
                                    </h3>
                                    <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                                        <Users size={12} />
                                        {topic.followers.toLocaleString()} followers
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                )}

                {/* All Topics / Filtered List */}
                <div>
                    <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4">
                        {filter === 'followed' ? 'Topic che segui' : 'Tutte le Categorie'}
                    </h2>
                    
                    {filter === 'followed' && filteredTopics.length === 0 ? (
                        <div className="text-center py-12 text-[var(--text-secondary)] bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
                            <p>Non segui ancora nessun topic.</p>
                            <button 
                                onClick={() => setFilter('all')}
                                className="mt-2 text-[var(--accent)] hover:underline font-medium"
                            >
                                Esplora i topic
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {(filter === 'all' ? topics : filteredTopics).map(topic => (
                                <Link 
                                    key={topic.id} 
                                    to={`/topics/${topic.id}`}
                                    className="group relative flex items-center gap-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-lg)] p-4 hover:bg-[var(--bg-surface-hover)] transition-colors"
                                >
                                    <div className="w-12 h-12 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] flex items-center justify-center shadow-sm border border-[var(--border-subtle)] shrink-0 text-[var(--accent)]">
                                        <topic.icon size={24} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex justify-between items-start">
                                            <h3 className="font-semibold text-[var(--text-primary)] truncate pr-2">
                                                {topic.name}
                                            </h3>
                                            <button
                                                onClick={(e) => handleToggleFollow(e, topic.id)}
                                                className={`
                                                    shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-colors
                                                    ${topic.isFollowed 
                                                        ? 'bg-[var(--accent)] text-white' 
                                                        : 'border border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                                                    }
                                                `}
                                                title={topic.isFollowed ? "Smetti di seguire" : "Segui"}
                                            >
                                                {topic.isFollowed ? <Check size={14} /> : <span className="text-xs font-bold">+</span>}
                                            </button>
                                        </div>
                                        <p className="text-sm text-[var(--text-secondary)] line-clamp-1 mt-0.5">
                                            {topic.description}
                                        </p>
                                        <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)] mt-1">
                                            <Users size={12} />
                                            {topic.followers.toLocaleString()} followers
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Topics;
