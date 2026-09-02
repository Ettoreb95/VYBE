import React, { Suspense, lazy } from 'react';
import BackToTop from './BackToTop';
import Footer from './Footer';
import { config } from '../../config';
import PropTypes from 'prop-types';

const PageAnalyzer = lazy(() => import('../Dev/PageAnalyzer'));

const PublicLayout = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-base)] transition-colors duration-300 font-sans">
      {/* Left Column - Desktop Only */}
      <div className="relative hidden overflow-hidden bg-[var(--accent)] lg:flex lg:w-[48%] lg:items-center lg:justify-center">
        {/* Decorative Pattern - SVG Circles/Waves */}
        <svg
          className="absolute inset-0 w-full h-full text-white opacity-10 pointer-events-none"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <circle cx="0" cy="0" r="30" fill="currentColor" />
          <circle cx="100" cy="100" r="30" fill="currentColor" />
          <circle cx="50" cy="50" r="20" fill="none" stroke="currentColor" strokeWidth="0.5" />
          <path
            d="M0 80 Q 25 60 50 80 T 100 80"
            stroke="currentColor"
            strokeWidth="0.5"
            fill="none"
          />
          <path
            d="M0 20 Q 25 40 50 20 T 100 20"
            stroke="currentColor"
            strokeWidth="0.5"
            fill="none"
          />
        </svg>

        <div className="relative z-10 max-w-xl px-12 text-center">
          <span className="inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-1 text-sm font-semibold uppercase tracking-[0.2em] text-white/90">
            Social Platform
          </span>
          <h1 className="mt-6 text-7xl font-extrabold tracking-tighter text-white xl:text-8xl">
            VYBE
          </h1>
          <p className="mt-6 text-2xl font-light tracking-wide text-white/90 xl:text-3xl">
            Connect. Express. Vibe.
          </p>
          <p className="mt-4 text-base leading-7 text-white/75">
            Uno spazio pulito, leggibile e mobile-first per entrare, registrarti e iniziare a usare
            la piattaforma senza attriti.
          </p>
        </div>
      </div>

      {/* Right Column - Content */}
      <div className="relative flex flex-1 flex-col bg-[var(--bg-surface)]">
        {/* Mobile Header (< lg) */}
        <div className="flex w-full items-center justify-center border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-6 lg:hidden">
          <span className="text-3xl font-extrabold tracking-[0.18em] text-[var(--accent)]">
            VYBE
          </span>
        </div>

        {/* Main Content Area */}
        <main className="flex flex-grow flex-col justify-center px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
          <div className="mx-auto w-full max-w-[560px]">
            <div className="rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-6 shadow-[var(--shadow-card)] sm:px-8 sm:py-8">
              {children}
            </div>
          </div>
        </main>

        <div className="mt-auto">
          <Footer compact />
        </div>
      </div>

      <BackToTop />
      {config.enablePageAnalyzer && (
        <Suspense fallback={null}>
          <PageAnalyzer />
        </Suspense>
      )}
    </div>
  );
};

export default PublicLayout;

PublicLayout.propTypes = {
  children: PropTypes.node,
};
