import React, { Suspense, lazy, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import Footer from './Footer';
import BackToTop from './BackToTop';
import BottomNav from './BottomNav';
import SearchBar from '../SearchBar';
import useCurrentUser from '../../hooks/useCurrentUser';
import useSocket from '../../hooks/useSocket';
import { fetchBookmarks } from '../../redux/bookmarksSlice';
import { config } from '../../config';
import PropTypes from 'prop-types';

const PageAnalyzer = lazy(() => import('../Dev/PageAnalyzer'));

const MainLayout = ({ children }) => {
  const { currentUser } = useCurrentUser();
  const dispatch = useDispatch();

  // Carica i preferiti dal backend quando l'utente è autenticato
  useEffect(() => {
    if (currentUser && currentUser._id && currentUser._id !== 'mock-user-id') {
      dispatch(fetchBookmarks());
    }
  }, [currentUser, dispatch]);

  // Inizializza socket e ottieni utenti online
  const { onlineUsers: _onlineUsers } = useSocket();

  // Layout Principale (Home/Profile/etc) - 2 Colonne (Left Sidebar + Main Content)
  // Header Sticky Top + 2 Colonne
  return (
    <div className="min-h-screen bg-[var(--bg-base)] flex flex-col transition-colors duration-300">
      <div className="w-full flex-grow pt-3 sm:pt-4">
        <div className="flex justify-center w-full px-3 pb-4 sm:px-4 sm:pb-5 md:px-5 lg:px-6">
          {/* Main Content - Fluid */}
          <main className="content-width w-full min-w-0 pb-[calc(var(--page-bottom-safe)+1.5rem)] md:pb-10">
            {/* Entry point di ricerca globale (solo utenti autenticati: l'API è protetta) */}
            {currentUser && (
              <div className="mx-auto mb-5 w-full max-w-xl sm:mb-6">
                <SearchBar />
              </div>
            )}
            {children}
          </main>
        </div>
      </div>

      {!currentUser && <Footer />}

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
