import React, { useRef, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { MOCK_TOPICS } from '../../data/mockTopics';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import PropTypes from 'prop-types';

const TopicQuickNav = ({ currentTopicId }) => {
    const scrollContainerRef = useRef(null);
    const location = useLocation();
    
    // Preserve search params when navigating
    const getLinkTo = (topicId) => {
        const params = new URLSearchParams(location.search);
        // We might want to keep the search query? 
        // User said: "mantenimento dello stato della barra (testo ricercato, filtri applicati)"
        // So yes, we keep 'q' and maybe others.
        return `/topics/${topicId}?${params.toString()}`;
    };

    const scroll = (direction) => {
        if (scrollContainerRef.current) {
            const scrollAmount = 300;
            scrollContainerRef.current.scrollBy({
                left: direction === 'left' ? -scrollAmount : scrollAmount,
                behavior: 'smooth'
            });
        }
    };

    // Auto-scroll to active item on mount
    useEffect(() => {
        if (scrollContainerRef.current && currentTopicId) {
            const activeElement = document.getElementById(`nav-topic-${currentTopicId}`);
            if (activeElement) {
                const container = scrollContainerRef.current;
                const scrollLeft = activeElement.offsetLeft - container.offsetWidth / 2 + activeElement.offsetWidth / 2;
                container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
            }
        }
    }, [currentTopicId]);

    return (
        <div className="relative group">
            {/* Scroll Buttons (Desktop) */}
            <button 
                onClick={() => scroll('left')}
                className="absolute left-0 top-1/2 -translate-y-1/2 z-10 p-1 bg-[var(--bg-surface)]/80 backdrop-blur-sm border border-[var(--border-subtle)] rounded-full shadow-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] opacity-0 group-hover:opacity-100 transition-opacity hidden md:flex items-center justify-center"
                aria-label="Scorri a sinistra"
            >
                <ChevronLeft size={16} />
            </button>
            
            <button 
                onClick={() => scroll('right')}
                className="absolute right-0 top-1/2 -translate-y-1/2 z-10 p-1 bg-[var(--bg-surface)]/80 backdrop-blur-sm border border-[var(--border-subtle)] rounded-full shadow-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] opacity-0 group-hover:opacity-100 transition-opacity hidden md:flex items-center justify-center"
                aria-label="Scorri a destra"
            >
                <ChevronRight size={16} />
            </button>

            {/* Scrollable List */}
            <div 
                ref={scrollContainerRef}
                className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-2 px-1 mask-linear-fade"
            >
                <NavLink 
                    to={`/topics${location.search}`}
                    className={({ isActive }) => `
                        flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all flex-shrink-0
                        ${isActive && !currentTopicId
                            ? 'bg-[var(--text-primary)] text-[var(--bg-app)]' 
                            : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-medium)]'
                        }
                    `}
                >
                    All Topics
                </NavLink>

                <div className="w-px h-6 bg-[var(--border-subtle)] mx-1 flex-shrink-0" />

                {MOCK_TOPICS.map(topic => (
                    <NavLink
                        key={topic.id}
                        id={`nav-topic-${topic.id}`}
                        to={getLinkTo(topic.id)}
                        className={({ isActive }) => `
                            flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all flex-shrink-0
                            ${isActive || currentTopicId === topic.id
                                ? 'bg-[var(--accent)] text-white shadow-sm' 
                                : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-medium)]'
                            }
                        `}
                    >
                        <span>{topic.emoji}</span>
                        <span>{topic.name}</span>
                    </NavLink>
                ))}
            </div>
        </div>
    );
};

export default TopicQuickNav;

TopicQuickNav.propTypes = {
  currentTopicId: PropTypes.any,
};
