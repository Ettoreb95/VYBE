import React from 'react';
import BackToTop from './BackToTop';
import Footer from './Footer';
import PageAnalyzer from '../Dev/PageAnalyzer';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const PublicLayout = ({ children }) => {
    const { t } = useLanguage();
    return (
        <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-base)] transition-colors duration-300 font-sans">
            {/* Left Column - Desktop Only */}
            <div className="hidden lg:flex lg:w-1/2 bg-[var(--accent)] relative overflow-hidden items-center justify-center">
                {/* Decorative Pattern - SVG Circles/Waves */}
                <svg className="absolute inset-0 w-full h-full text-white opacity-10 pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <circle cx="0" cy="0" r="30" fill="currentColor" />
                    <circle cx="100" cy="100" r="30" fill="currentColor" />
                    <circle cx="50" cy="50" r="20" fill="none" stroke="currentColor" strokeWidth="0.5" />
                    <path d="M0 80 Q 25 60 50 80 T 100 80" stroke="currentColor" strokeWidth="0.5" fill="none" />
                    <path d="M0 20 Q 25 40 50 20 T 100 20" stroke="currentColor" strokeWidth="0.5" fill="none" />
                </svg>
                
                <div className="relative z-10 text-center px-12">
                    <h1 className="text-8xl font-extrabold text-white tracking-tighter mb-6">VYBE</h1>
                    <p className="text-3xl text-white/90 font-light tracking-wide">
                        {t('auth.tagline')}
                    </p>
                </div>
            </div>

            {/* Right Column - Content */}
            <div className="flex-1 flex flex-col bg-[var(--bg-surface)] relative">
                
                {/* Mobile Header (< lg) */}
                <div className="lg:hidden w-full py-8 flex justify-center items-center">
                    <span className="text-3xl font-extrabold tracking-wider text-[var(--accent)]">VYBE</span>
                </div>

                {/* Main Content Area */}
                <main className="flex-grow flex flex-col justify-center">
                    <div className="w-full max-w-md mx-auto px-6 py-12">
                        {children}
                    </div>
                </main>

                <div className="mt-auto">
                    <Footer />
                </div>
            </div>
            
            <BackToTop />
            <PageAnalyzer />
        </div>
    );
};

export default PublicLayout;

PublicLayout.propTypes = {
  children: PropTypes.node,
};
