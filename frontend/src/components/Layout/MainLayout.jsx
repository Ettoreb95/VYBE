import React, { Suspense, lazy } from 'react';
import Header from './Header';
import Footer from './Footer';
import LeftSidebar from './LeftSidebar';
import BackToTop from './BackToTop';
import BottomNav from './BottomNav';
import useCurrentUser from '../../hooks/useCurrentUser';
import useSocket from '../../hooks/useSocket';
import { config } from '../../config';
import PropTypes from 'prop-types';

const PageAnalyzer = lazy(() => import('../Dev/PageAnalyzer'));

const MainLayout = ({ children }) => {
  const { currentUser: _currentUser } = useCurrentUser();

  // Inizializza socket e ottieni utenti online
  const { onlineUsers: _onlineUsers } = useSocket();

  // Layout Principale (Home/Profile/etc) - 2 Colonne (Left Sidebar + Main Content)
  // Header Sticky Top + 2 Colonne
  return (
    <div className="min-h-screen bg-[var(--bg-base)] flex flex-col transition-colors duration-300">
      <Header />

      <div className="w-full flex-grow pt-[var(--header-height)]">
        <div className="mx-auto grid min-h-[calc(100vh-var(--header-height))] w-full max-w-[1200px] grid-cols-1 gap-4 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(220px,260px)_minmax(0,1fr)] lg:gap-6 lg:px-6">
          {/* Left Sidebar - Sticky */}
          <aside className="hidden md:block lg:sticky lg:top-[var(--header-offset)] lg:max-h-[calc(100vh-var(--header-offset)-1rem)] lg:overflow-y-auto lg:pb-4 lg:self-start no-scrollbar">
            <LeftSidebar />
          </aside>
          {/* Main Content - Fluid */}
          <main className="w-full min-w-0 pb-[var(--page-bottom-safe)] md:pb-10">{children}</main>
        </div>
      </div>

      <Footer />

      {/* Back to Top Button */}
      <BackToTop />

      {/* Page Analyzer (Dev Tool) */}
      {config.enablePageAnalyzer && (
        <Suspense fallback={null}>
          <PageAnalyzer />
        </Suspense>
      )}

      {/* Mobile Bottom Navigation */}
      <BottomNav />
    </div>
  );
};

export default MainLayout;

MainLayout.propTypes = {
  children: PropTypes.node,
};
