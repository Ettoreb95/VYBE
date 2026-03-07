import React, { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';

const ExploreHeader = ({ 
    activeTab = 'trend', 
    onTabChange, 
    onFilterClick
}) => {
    const { t } = useLanguage();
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
                        {t('explore.title')}
                    </h1>
                    <p className="text-[14px] text-[var(--text-secondary)] font-medium">
                        {t('explore.subtitle')}
                    </p>
                </div>
            </div>
        </header>
    );
};

export default ExploreHeader;
