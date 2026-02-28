import React from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from '../Navbar';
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
            <div className="min-h-screen bg-background flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="w-full max-w-md space-y-8">
                <div className="text-center">
                    <h1 className="text-4xl font-extrabold text-primary tracking-tight" style={{ fontFamily: 'Inter, sans-serif' }}>VYBE</h1>
                </div>
                    <div className="bg-surface py-8 px-4 shadow-soft rounded sm:px-10">
                        {children}
                    </div>
                </div>
            </div>
        );
    }

    // Layout Principale (Home/Profile/etc) - Simmetrico 3 Colonne
    // Funziona sia per utenti autenticati che ospiti (che vedranno sidebar limitate o vuote)
    return (
        <div className="min-h-screen bg-white">
            {/* Mobile Navbar (Solo su schermi piccoli) */}
            <div className="md:hidden sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
                <Navbar />
            </div>
            
            <div className="flex justify-center max-w-[1280px] mx-auto h-screen">
                {/* Left Sidebar - Fixed Width (275px su XL, 88px su LG/MD) */}
                <header className="hidden md:flex flex-col w-[88px] xl:w-[275px] sticky top-0 h-screen border-r border-gray-100">
                    <div className="h-full overflow-y-auto px-2 xl:px-6 py-4">
                        <LeftSidebar />
                    </div>
                </header>

                {/* Main Content - Fixed Width (600px) */}
                <main className="flex-1 max-w-[600px] w-full min-h-screen border-r border-gray-100 pb-20 md:pb-0">
                    <div className="h-full overflow-y-auto no-scrollbar">
                        {children}
                    </div>
                </main>

                {/* Right Sidebar - Fixed Width (350px) - Visibile solo su schermi grandi */}
                <aside className="hidden lg:flex flex-col w-[350px] sticky top-0 h-screen pl-6 py-4">
                    <div className="h-full overflow-y-auto pr-4">
                        <RightSidebar onlineUsers={onlineUsers} />
                    </div>
                </aside>
            </div>
        </div>
    );
};

export default MainLayout;