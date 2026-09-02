import React, { useEffect, Suspense, lazy } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Helmet } from 'react-helmet-async';
import { fetchCurrentUser, setCurrentUser } from './redux/userSlice';
import { SocketProvider } from './hooks/useSocket';
import { ThemeProvider } from './hooks/useTheme';
import { useLanguage } from './contexts/LanguageContext';
import { applyDensity } from './utils/density';
import { applyFeedLayout, getStoredFeedLayout } from './utils/feedLayout';
import { normalizeLanguage } from './utils/normalizeLanguage';
import PropTypes from 'prop-types';

// Styles
import './styles/global.css';
import './styles/tokens.css';

// Components
import MainLayout from './components/Layout/MainLayout';
import PublicLayout from './components/Layout/PublicLayout';
import SimpleLayout from './components/Layout/SimpleLayout';
import ErrorBoundary from './components/ErrorBoundary';
import CookieBanner from './components/CookieBanner';

// Lazy Pages
const TranslationsAdmin = lazy(() => import('./pages/Admin/TranslationsAdmin'));
const AdminLayout = lazy(() => import('./pages/Admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/Admin/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/Admin/AdminUsers'));
const AdminReports = lazy(() => import('./pages/Admin/AdminReports'));
const AnalyticsDashboard = lazy(() => import('./pages/Admin/AnalyticsDashboard'));
const AdminPosts = lazy(() => import('./pages/Admin/AdminPosts'));

const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const ConfirmPending = lazy(() => import('./pages/ConfirmPending'));
const ConfirmExpired = lazy(() => import('./pages/ConfirmExpired'));
const ConfirmInvalid = lazy(() => import('./pages/ConfirmInvalid'));
const Welcome = lazy(() => import('./pages/Welcome'));
const Profile = lazy(() => import('./pages/Profile'));
const Explore = lazy(() => import('./pages/Explore'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Settings = lazy(() => import('./pages/Settings'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const Contact = lazy(() => import('./pages/Contact'));
const Messages = lazy(() => import('./pages/Messages'));
const Favorites = lazy(() => import('./pages/Favorites'));
const TopicDetail = lazy(() => import('./pages/TopicDetail'));
const Topics = lazy(() => import('./pages/Topics'));
const ThreadDetail = lazy(() => import('./pages/ThreadDetail'));
const Search = lazy(() => import('./pages/Search'));
const Offline = lazy(() => import('./pages/Offline'));
const DesignPreview = lazy(() => import('./pages/DesignPreview'));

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
  return (
    <Suspense
      fallback={
        <div className="flex justify-center p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
        </div>
      }
    >
      <Home initialFeedType="following" />
    </Suspense>
  );
};

// --- Main App Component ---

const App = () => {
  const dispatch = useDispatch();
  const { t, setLanguage, loading: languageLoading } = useLanguage();
  const navigate = useNavigate();
  const density = useSelector((state) => state.user?.currentUser?.uiPrefs?.density);
  const feedLayout = useSelector((state) => state.user?.currentUser?.uiPrefs?.feedLayout);
  const preferredLanguage = useSelector((state) => state.user?.currentUser?.uiPrefs?.language);

  // 4. useEffect al mount: dispatcha fetchMe()
  useEffect(() => {
    // Skip fetching user on preview routes to avoid errors
    if (window.location.pathname.startsWith('/preview-')) return;
    dispatch(fetchCurrentUser());
  }, [dispatch]);

  useEffect(() => {
    applyDensity(density || 'comfortable');
  }, [density]);

  useEffect(() => {
    applyFeedLayout(feedLayout || getStoredFeedLayout() || 'card');
  }, [feedLayout]);

  useEffect(() => {
    if (typeof preferredLanguage !== 'string' || !preferredLanguage.trim()) return;
    const next = normalizeLanguage(preferredLanguage) || 'it';
    try {
      setLanguage(next);
    } catch (_err) {
      void _err;
    }
  }, [preferredLanguage, setLanguage]);

  useEffect(() => {
    const handleLogout = () => {
      try {
        localStorage.removeItem('isDemo');
      } catch (_err) {
        void _err;
      }
      dispatch(setCurrentUser(null));
      navigate('/login', { replace: true });
    };
    window.addEventListener('auth:logout', handleLogout);
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, [dispatch, navigate]);

  if (languageLoading) {
    return (
      <ThemeProvider>
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <Helmet>
        <title>{t('common.metaTitle') || 'VYBE'}</title>
        <meta
          name="description"
          content={t('common.metaDescription') || 'Connect, share, and grow with VYBE.'}
        />
      </Helmet>
      <ErrorBoundary>
        <Routes>
          {/* --- Public Routes --- */}
          <Route
            path="/login"
            element={
              <PublicRoute>
                <PublicLayout>
                  <Suspense
                    fallback={
                      <div className="flex justify-center p-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                      </div>
                    }
                  >
                    <Login />
                  </Suspense>
                </PublicLayout>
              </PublicRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicRoute>
                <PublicLayout>
                  <Suspense
                    fallback={
                      <div className="flex justify-center p-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                      </div>
                    }
                  >
                    <Signup />
                  </Suspense>
                </PublicLayout>
              </PublicRoute>
            }
          />
          <Route
            path="/verify-email"
            element={
              <PublicRoute>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <VerifyEmail />
                </Suspense>
              </PublicRoute>
            }
          />
          <Route
            path="/confirm-pending"
            element={
              <PublicRoute>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <ConfirmPending />
                </Suspense>
              </PublicRoute>
            }
          />
          <Route
            path="/confirm-expired"
            element={
              <PublicRoute>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <ConfirmExpired />
                </Suspense>
              </PublicRoute>
            }
          />
          <Route
            path="/confirm-invalid"
            element={
              <PublicRoute>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <ConfirmInvalid />
                </Suspense>
              </PublicRoute>
            }
          />
          <Route
            path="/welcome"
            element={
              <PublicRoute>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Welcome />
                </Suspense>
              </PublicRoute>
            }
          />

          {/* Static Pages */}
          <Route
            path="/privacy"
            element={
              <SimpleLayout>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Privacy />
                </Suspense>
              </SimpleLayout>
            }
          />
          <Route
            path="/terms"
            element={
              <SimpleLayout>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Terms />
                </Suspense>
              </SimpleLayout>
            }
          />
          <Route
            path="/contact"
            element={
              <SimpleLayout>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Contact />
                </Suspense>
              </SimpleLayout>
            }
          />
          <Route
            path="/offline"
            element={
              <SimpleLayout>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Offline />
                </Suspense>
              </SimpleLayout>
            }
          />
          <Route
            path="/design-preview"
            element={
              <SimpleLayout>
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <DesignPreview />
                </Suspense>
              </SimpleLayout>
            }
          />

          {/* Temporary Preview Route */}
          <Route
            path="/preview-explore"
            element={
              <SocketProvider>
                <MainLayout>
                  <Suspense
                    fallback={
                      <div className="flex justify-center p-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                      </div>
                    }
                  >
                    <Explore />
                  </Suspense>
                </MainLayout>
              </SocketProvider>
            }
          />
          <Route
            path="/preview-home"
            element={
              <SocketProvider>
                <MainLayout>
                  <Suspense
                    fallback={
                      <div className="flex justify-center p-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                      </div>
                    }
                  >
                    <Home />
                  </Suspense>
                </MainLayout>
              </SocketProvider>
            }
          />
          <Route
            path="/preview-thread"
            element={
              <SocketProvider>
                <MainLayout>
                  <Suspense
                    fallback={
                      <div className="flex justify-center p-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                      </div>
                    }
                  >
                    <ThreadDetail />
                  </Suspense>
                </MainLayout>
              </SocketProvider>
            }
          />
          <Route
            path="/preview-thread/:postId"
            element={
              <SocketProvider>
                <MainLayout>
                  <Suspense
                    fallback={
                      <div className="flex justify-center p-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                      </div>
                    }
                  >
                    <ThreadDetail />
                  </Suspense>
                </MainLayout>
              </SocketProvider>
            }
          />

          {/* Admin Routes (separate layout) */}
          <Route
            path="/admin/*"
            element={
              <PrivateRoute>
                <AdminRoute>
                  <Suspense
                    fallback={
                      <div className="flex justify-center p-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                      </div>
                    }
                  >
                    <AdminLayout />
                  </Suspense>
                </AdminRoute>
              </PrivateRoute>
            }
          >
            <Route
              index
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <AdminDashboard />
                </Suspense>
              }
            />
            <Route
              path="analytics"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <AnalyticsDashboard />
                </Suspense>
              }
            />
            <Route
              path="users"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <AdminUsers />
                </Suspense>
              }
            />
            <Route
              path="posts"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <AdminPosts />
                </Suspense>
              }
            />
            <Route
              path="reports"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <AdminReports />
                </Suspense>
              }
            />
            <Route
              path="translations"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <TranslationsAdmin />
                </Suspense>
              }
            />
          </Route>

          {/* Protected Routes (Main app) */}
          <Route
            element={
              <PrivateRoute>
                <ProtectedLayout />
              </PrivateRoute>
            }
          >
            <Route
              path="/"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Home />
                </Suspense>
              }
            />
            <Route
              path="/feed"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Home />
                </Suspense>
              }
            />
            <Route
              path="/explore"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Explore />
                </Suspense>
              }
            />
            <Route
              path="/search"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Search />
                </Suspense>
              }
            />
            <Route
              path="/notifications"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Notifications />
                </Suspense>
              }
            />
            <Route
              path="/messages"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Messages />
                </Suspense>
              }
            />
            <Route
              path="/favorites"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Favorites />
                </Suspense>
              }
            />
            <Route
              path="/topics"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Topics />
                </Suspense>
              }
            />
            <Route
              path="/topics/:topicId"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <TopicDetail />
                </Suspense>
              }
            />
            <Route
              path="/thread/:postId"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <ThreadDetail />
                </Suspense>
              }
            />
            <Route
              path="/profile/:username"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Profile />
                </Suspense>
              }
            />
            <Route
              path="/settings"
              element={
                <Suspense
                  fallback={
                    <div className="flex justify-center p-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                  }
                >
                  <Settings />
                </Suspense>
              }
            />
            <Route path="/feed/following" element={<FollowingFeedPage />} />
            {/* Add more protected routes here as needed */}
          </Route>

          {/* Catch-all Redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
      <CookieBanner />
    </ThemeProvider>
  );
};

export default App;

PrivateRoute.propTypes = {
  children: PropTypes.node,
};

AdminRoute.propTypes = {
  children: PropTypes.node,
};

PublicRoute.propTypes = {
  children: PropTypes.node,
};
