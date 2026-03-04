import React, { useState } from 'react';
import { Filter } from 'lucide-react';

const ExploreHeader = ({ 
    activeTab = 'trend', 
    onTabChange, 
    onFilterClick,
    onSearch
}) => {
    // Internal state if no onTabChange is provided (uncontrolled mode fallback)
    const [internalTab, setInternalTab] = useState(activeTab);
    const [searchValue, setSearchValue] = useState('');
    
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
                    <form 
                        onSubmit={(e) => { e.preventDefault(); onSearch?.(searchValue); }} 
                        className="relative w-full md:w-64" 
                    > 
                        <input 
                            type="text" 
                            value={searchValue} 
                            onChange={(e) => { 
                                setSearchValue(e.target.value); 
                                onSearch?.(e.target.value); // live search mentre digita 
                            }} 
                            placeholder="Cerca thread..." 
                            className="w-full pl-4 pr-10 py-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] focus:border-[var(--accent)] transition-all" 
                        /> 
                        <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"> 
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" 
                                viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}> 
                                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/> 
                            </svg> 
                        </button> 
                    </form>
                </div>
            </div>
        </header>
    );
};

export default ExploreHeader;
