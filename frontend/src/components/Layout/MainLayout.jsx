import React from 'react';
import Header from './Header';
import Footer from './Footer';
import LeftSidebar from './LeftSidebar';
import BackToTop from './BackToTop';
import BottomNav from './BottomNav';
import PageAnalyzer from '../Dev/PageAnalyzer';
import useCurrentUser from '../../hooks/useCurrentUser';
import useSocket from '../../hooks/useSocket';
import PropTypes from 'prop-types';

const MainLayout = ({ children }) => {
    const { currentUser: _currentUser } = useCurrentUser();
    
    // Inizializza socket e ottieni utenti online
    const { onlineUsers: _onlineUsers } = useSocket();

    // Layout Principale (Home/Profile/etc) - 2 Colonne (Left Sidebar + Main Content)
    // Header Sticky Top + 2 Colonne
    return (
        <div className="min-h-screen bg-[var(--bg-base)] flex flex-col transition-colors duration-300">
            <Header />
            
            <div className="pt-[72px] max-w-[1200px] mx-auto px-4 w-full flex-grow">
                <div className="grid grid-cols-1 md:grid-cols-[88px_1fr] lg:grid-cols-[260px_1fr] gap-6 min-h-[calc(100vh-72px-80px)]"> {/* Adjusted min-h to account for footer approx height */}
                    
                    {/* Left Sidebar - Sticky */}
                    <aside className="hidden md:block sticky top-[90px] h-[calc(100vh-90px)] overflow-y-auto no-scrollbar pb-4 self-start">
                        <LeftSidebar />
                    </aside>

                    {/* Main Content - Fluid */}
                    <main className="w-full min-w-0 pb-24 md:pb-10">
                        {children}
                    </main>
                </div>
            </div>
            
            <Footer />

            {/* Back to Top Button */}
            <BackToTop />

            {/* Page Analyzer (Dev Tool) */}
            <PageAnalyzer />

            {/* Mobile Bottom Navigation */}
            <div className="md:hidden">
                <BottomNav />
            </div>
        </div>
    );
};

export default MainLayout;

MainLayout.propTypes = {
  children: PropTypes.node,
};
