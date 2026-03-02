import React from 'react';
import Footer from './Footer';
import BackToTop from './BackToTop';

const PublicLayout = ({ children }) => {
    return (
        <div className="min-h-screen bg-[var(--bg-base)] flex flex-col transition-colors duration-300">
            <main className="flex-grow flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
                <div className="w-full max-w-md space-y-8">
                    <div className="text-center">
                        <h1 className="text-4xl font-extrabold text-[var(--accent)] tracking-tight" style={{ fontFamily: 'Inter, sans-serif' }}>VYBE</h1>
                    </div>
                    <div className="bg-[var(--bg-surface)] py-8 px-4 shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] sm:px-10 border border-[var(--border-subtle)] transition-colors duration-300">
                        {children}
                    </div>
                </div>
            </main>
            <Footer />
            <BackToTop />
        </div>
    );
};

export default PublicLayout;
