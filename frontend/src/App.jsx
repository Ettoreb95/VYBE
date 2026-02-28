import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import useCurrentUser from './hooks/useCurrentUser';
import MainLayout from './components/Layout/MainLayout';
import Home from './pages/Home';
import Settings from './pages/Settings';
import Profile from './pages/Profile';
import Search from './pages/Search';
import Login from './pages/Login';
import Signup from './pages/Signup';
import NotFound from './pages/NotFound';
import ErrorBoundary from './components/ErrorBoundary';

import { ToastProvider } from './components/ToastProvider';

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { currentUser, loading, isInitialized } = useCurrentUser();
  
  // Wait for initial auth check to complete
  if (!isInitialized || loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }
  
  if (!currentUser) return <Navigate to="/" replace />;
  
  return children;
};

function App() {
  // Initialize user session
  useCurrentUser();

  return (
    <ToastProvider>
      <Router>
        <MainLayout>
             <ErrorBoundary>
               <Routes>
                 <Route path="/" element={<Home />} />
                 <Route path="/settings" element={
                   <ProtectedRoute>
                     <Settings />
                   </ProtectedRoute>
                 } />
                 <Route path="/profile" element={
                   <ProtectedRoute>
                     <Profile />
                   </ProtectedRoute>
                 } />
                 <Route path="/profile/:username" element={
                   <ProtectedRoute>
                     <Profile />
                   </ProtectedRoute>
                 } />
                 <Route path="/search" element={
                   <ProtectedRoute>
                     <Search />
                   </ProtectedRoute>
                 } />
                 <Route path="/login" element={<Login />} />
                 <Route path="/signup" element={<Signup />} />
                 {/* Placeholder for Login if needed, or redirect to home */}
                 <Route path="*" element={<NotFound />} />
               </Routes>
             </ErrorBoundary>
        </MainLayout>
      </Router>
    </ToastProvider>
  );
}

export default App;
