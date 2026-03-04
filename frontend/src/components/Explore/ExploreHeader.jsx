import React, { useState } from 'react';
import { Filter } from 'lucide-react';
import ThreadFilter from '../Shared/ThreadFilter';

const ExploreHeader = ({ 
    activeTab = 'trend', 
    onTabChange, 
    onFilterClick,
    onSearch,
    searchValue
}) => {
    // Internal state if no onTabChange is provided (uncontrolled mode fallback)
    const [internalTab, setInternalTab] = useState(activeTab);
    
    const currentTab = onTabChange ? activeTab : internalTab;

    const handleTabClick = (tab) => {
        if (onTabChange) {
            onTabChange(tab);
        } else {
            setInternalTab(tab);
        }
    };

    return (
        <header className="sticky top-[72px] z-40 bg-[var(--bg-base)]/95 backdrop-blur-sm border-b border-[rgba(0,0,0,0.08)] dark:border-[rgba(255,255,255,0.08)] px-6 py-5 transition-all duration-300">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4 md:gap-0">
                
                {/* Left Side: Title & Subtitle */}
                <div className="text-center md:text-left space-y-1">
                    <h1 className="text-[28px] font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                        Esplora
                    </h1>
                    <p className="text-[14px] text-[var(--text-secondary)] font-medium">
                        Scopri nuovi thread e persone affini
                    </p>
                </div>

                {/* Right Side: Controls */}
                <div className="flex items-center gap-4 w-full md:w-auto justify-center md:justify-end">
                    <ThreadFilter 
                        onFilterChange={onSearch} 
                        currentFilter={searchValue}
                        placeholder="Cerca per autore o titolo..." 
                        className="w-full md:w-64"
                    />
                </div>
            </div>
        </header>
    );
};

export default ExploreHeader;
