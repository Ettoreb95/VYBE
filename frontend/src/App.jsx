import React, { useEffect, Suspense, lazy } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Helmet } from 'react-helmet-async';
import { fetchCurrentUser } from './redux/userSlice';
import { SocketProvider } from './hooks/useSocket';
import { ThemeProvider } from './hooks/useTheme';
import { useLanguage } from './contexts/LanguageContext';

// Styles
import './styles/global.css';
import './styles/tokens.css';

// Components
import MainLayout from './components/Layout/MainLayout';
import PublicLayout from './components/Layout/PublicLayout';
import SimpleLayout from './components/Layout/SimpleLayout';
import ErrorBoundary from './components/ErrorBoundary';

// Lazy Pages
const TranslationsAdmin = lazy(() => import('./pages/Admin/TranslationsAdmin'));

import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Profile from './pages/Profile';
import Explore from './pages/Explore';
import Notifications from './pages/Notifications';
import Settings from './pages/Settings';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import Contact from './pages/Contact';
import Messages from './pages/Messages';
import Favorites from './pages/Favorites';
import TopicDetail from './pages/TopicDetail';
import Topics from './pages/Topics';
import ThreadDetail from './pages/ThreadDetail';

// --- Components Helpers ---

// 1. PrivateRoute: redirect /login se non autenticato
const PrivateRoute = ({ children }) => {
  const { currentUser, isInitialized } = useSelector((state) => state.user);
  const location = useLocation();

  // Show loading only on initial app load
  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
      </div>
    );
  }

  if (!currentUser) {
    // Save the attempted location for redirect after login
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

// AdminRoute: redirect / se non admin
const AdminRoute = ({ children }) => {
  const { currentUser } = useSelector((state) => state.user);
  
  if (!currentUser || currentUser.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return children;
};

// 2. PublicRoute: redirect / se già loggato
const PublicRoute = ({ children }) => {
  const { currentUser, isInitialized } = useSelector((state) => state.user);

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
      </div>
    );
  }

  if (currentUser) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// 3. Layout protetto: <MainLayout> + <Outlet>
const ProtectedLayout = () => {
  return (
    <SocketProvider>
      <MainLayout>
        <Outlet />
      </MainLayout>
    </SocketProvider>
  );
};

// Placeholder for FollowingFeedPage until dedicated component is built or Home/PostFeed updated
const FollowingFeedPage = () => {
  return <Home initialFeedType="following" />;
};

// --- Main App Component ---

const App = () => {
  const dispatch = useDispatch();
  const { t } = useLanguage();
  
  // 4. useEffect al mount: dispatcha fetchMe()
  useEffect(() => {
    // Skip fetching user on preview routes to avoid errors
    if (window.location.pathname.startsWith('/preview-')) return;
    dispatch(fetchCurrentUser());
  }, [dispatch]);

  return (
    <ThemeProvider>
      <Helmet>
        <title>{t('common.metaTitle') || 'VYBE'}</title>
        <meta name="description" content={t('common.metaDescription') || 'Connect, share, and grow with VYBE.'} />
      </Helmet>
      <ErrorBoundary>
        <Routes>
          {/* --- Public Routes --- */}
        <Route path="/login" element={
          <PublicRoute>
            <PublicLayout>
              <Login />
            </PublicLayout>
          </PublicRoute>
        } />
        <Route path="/signup" element={
          <PublicRoute>
            <PublicLayout>
              <Signup />
            </PublicLayout>
          </PublicRoute>
        } />
        
        {/* Static Pages */}
        <Route path="/privacy" element={
            <SimpleLayout>
                <Privacy />
            </SimpleLayout>
        } />
        <Route path="/terms" element={
            <SimpleLayout>
                <Terms />
            </SimpleLayout>
        } />
        <Route path="/contact" element={
            <SimpleLayout>
                <Contact />
            </SimpleLayout>
        } />
        
        {/* Temporary Preview Route */}
        <Route path="/preview-explore" element={
            <SocketProvider>
                <MainLayout>
                    <Explore />
                </MainLayout>
            </SocketProvider>
        } />
        <Route path="/preview-home" element={
            <SocketProvider>
                <MainLayout>
                    <Home />
                </MainLayout>
            </SocketProvider>
        } />
        <Route path="/preview-thread" element={
            <SocketProvider>
                <MainLayout>
                    <ThreadDetail />
                </MainLayout>
            </SocketProvider>
        } />
        <Route path="/preview-thread/:postId" element={
            <SocketProvider>
                <MainLayout>
                    <ThreadDetail />
                </MainLayout>
            </SocketProvider>
        } />

        {/* Protected Routes */}
        <Route element={
          <PrivateRoute>
            <ProtectedLayout />
          </PrivateRoute>
        }>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/topics" element={<Topics />} />
          <Route path="/topics/:topicId" element={<TopicDetail />} />
          <Route path="/thread/:postId" element={<ThreadDetail />} />
          <Route path="/profile/:username" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/feed/following" element={<FollowingFeedPage />} />
          <Route path="/admin/translations" element={
            <AdminRoute>
              <Suspense fallback={<div className="flex justify-center p-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div></div>}>
                <TranslationsAdmin />
              </Suspense>
            </AdminRoute>
          } />
          {/* Add more protected routes here as needed */}
        </Route>

        {/* Catch-all Redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  </ThemeProvider>
  );
};

export default App;
