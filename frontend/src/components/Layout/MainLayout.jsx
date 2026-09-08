import React, { Suspense, lazy } from 'react';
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
      <div className="w-full flex-grow pt-3 sm:pt-4">
        <div className="mx-auto grid min-h-[100vh] w-full max-w-[1240px] grid-cols-1 gap-4 px-3 pb-4 sm:px-4 sm:pb-5 md:px-5 lg:grid-cols-[236px_minmax(0,var(--content-max-width))] lg:justify-center lg:gap-6 lg:px-6">
          {/* Left Sidebar - Sticky */}
          <aside className="hidden lg:block lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pb-4 lg:self-start no-scrollbar">
            <LeftSidebar />
          </aside>
          {/* Main Content - Fluid */}
          <main className="content-width mx-auto w-full min-w-0 pb-[calc(var(--page-bottom-safe)+1.5rem)] md:pb-10">
            {children}
          </main>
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
