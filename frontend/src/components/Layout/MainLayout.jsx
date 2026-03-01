import React from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';
import LeftSidebar from './LeftSidebar';
import RightSidebar from './RightSidebar';
import useCurrentUser from '../../hooks/useCurrentUser';
import useSocket from '../../hooks/useSocket';

const MainLayout = ({ children }) => {
    const { currentUser } = useCurrentUser();
    const location = useLocation();
    
    // Inizializza socket e ottieni utenti online
    const { onlineUsers } = useSocket();
    
    // Controlla se siamo in pagine che richiedono layout Auth dedicato (Login/Signup)
    const isAuthPage = ['/login', '/signup'].includes(location.pathname);

    // Layout Auth (Login/Signup) - Centrato e pulito
    if (isAuthPage) {
        return (
            <div className="min-h-screen bg-[var(--bg-base)] flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
                <div className="w-full max-w-md space-y-8">
                    <div className="text-center">
                        <h1 className="text-4xl font-extrabold text-[var(--accent)] tracking-tight" style={{ fontFamily: 'Inter, sans-serif' }}>VYBE</h1>
                    </div>
                    <div className="bg-[var(--bg-surface)] py-8 px-4 shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] sm:px-10 border border-[var(--border-subtle)]">
                        {children}
                    </div>
                </div>
            </div>
        );
    }

    // Layout Principale (Home/Profile/etc) - Simmetrico 3 Colonne
    // Header Sticky Top + 3 Colonne (Left Sidebar, Main Content, Right Sidebar)
    return (
        <div className="min-h-screen bg-[var(--bg-base)]">
            <Header />
            
            <div className="pt-[72px] max-w-[1440px] mx-auto px-4">
                <div className="grid grid-cols-1 md:grid-cols-[88px_1fr] lg:grid-cols-[260px_1fr] xl:grid-cols-[260px_1fr_300px] gap-6 min-h-[calc(100vh-72px)]">
                    
                    {/* Left Sidebar - Sticky */}
                    <aside className="hidden md:block sticky top-[90px] h-[calc(100vh-90px)] overflow-y-auto no-scrollbar pb-4 self-start">
                        <LeftSidebar />
                    </aside>

                    {/* Main Content - Fluid */}
                    <main className="w-full min-w-0 pb-10">
                        {children}
                    </main>

                    {/* Right Sidebar - Sticky - Visible only on XL screens */}
                    <aside className="hidden xl:block sticky top-[90px] h-[calc(100vh-90px)] overflow-y-auto no-scrollbar pb-4 self-start">
                        <RightSidebar onlineUsers={onlineUsers} />
                    </aside>
                </div>
            </div>
        </div>
    );
};

export default MainLayout;