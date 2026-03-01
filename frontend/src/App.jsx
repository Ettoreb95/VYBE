import React, { useEffect } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchCurrentUser } from './redux/userSlice';
import useSocket from './hooks/useSocket';

// Styles
import './styles/global.css';
import './styles/tokens.css';

// Components
import Header from './components/Layout/Header';
import Sidebar from './components/layout/Sidebar';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Profile from './pages/Profile';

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

// 3. Layout protetto: <Sidebar> + <Header> + <Outlet>
const ProtectedLayout = () => {
  // 5. Socket.IO: inizializza quando auth.user presente
  useSocket();

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] font-body selection:bg-[var(--accent-soft)]">
      <Header />
      
      <div className="pt-[72px] max-w-[1440px] mx-auto px-4 flex gap-6 min-h-[calc(100vh-72px)]">
        {/* Left Sidebar - Sticky */}
        {/* Hidden on mobile (handled by Sidebar CSS/JS mostly, but layout needs to allow space) */}
        {/* Sidebar component handles its own responsive width (60px mobile / 240px desktop) */}
        <Sidebar />
        
        {/* Main Content */}
        <main className="flex-1 min-w-0 pb-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

// Placeholder for FollowingFeedPage until dedicated component is built or Home/PostFeed updated
const FollowingFeedPage = () => {
  return <Home initialFeedType="following" />;
};

// --- Main App Component ---

const App = () => {
  const dispatch = useDispatch();
  
  // 4. useEffect al mount: dispatcha fetchMe()
  useEffect(() => {
    dispatch(fetchCurrentUser());
  }, [dispatch]);

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={
        <PublicRoute>
          <Login />
        </PublicRoute>
      } />
      <Route path="/signup" element={
        <PublicRoute>
          <Signup />
        </PublicRoute>
      } />

      {/* Protected Routes */}
      <Route element={
        <PrivateRoute>
          <ProtectedLayout />
        </PrivateRoute>
      }>
        <Route path="/" element={<Home />} />
        <Route path="/profile/:username" element={<Profile />} />
        <Route path="/feed/following" element={<FollowingFeedPage />} />
        {/* Add more protected routes here as needed */}
      </Route>

      {/* Catch-all Redirect */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
