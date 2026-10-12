import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import useCurrentUser from '../hooks/useCurrentUser';
import { useLanguage } from '../contexts/LanguageContext';
import PrivacySettings from '../components/Settings/PrivacySettings';
import NotificationSettings from '../components/Settings/NotificationSettings';
import UiPreferences from '../components/Settings/UiPreferences';
import TwoFactorSetup from '../components/Settings/TwoFactorSetup';
import {
  changePassword,
  deleteAccount,
  logoutAllDevices,
  updateUserProfile,
} from '../redux/userSlice';
import { checkUsernameAvailability } from '../api/userApi';
import client from '../api/client';

const Settings = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { currentUser, updateStatus } = useSelector((s) => s.user);
  const { loading } = useCurrentUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'account');

  const [email, setEmail] = useState(currentUser?.email || '');
  const [username, setUsername] = useState(currentUser?.username || '');
  const [usernameAvailable, setUsernameAvailable] = useState(true);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const profileAutosaveTimerRef = useRef(null);
  const lastAutosaveKeyRef = useRef('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [accessLogs, setAccessLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [platformSuggestion, setPlatformSuggestion] = useState('');
  const [platformBugReport, setPlatformBugReport] = useState('');

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  useEffect(() => {
    setEmail(currentUser?.email || '');
    setUsername(currentUser?.username || '');
  }, [currentUser]);

  const emailDirty = (email || '') !== (currentUser?.email || '');
  const usernameDirty = (username || '') !== (currentUser?.username || '');
  const canSaveProfile =
    (emailDirty || usernameDirty) &&
    Boolean(email) &&
    Boolean(username) &&
    usernameAvailable &&
    !checkingUsername &&
    updateStatus !== 'loading';

  useEffect(() => {
    if (activeTab !== 'account') return;
    if (!currentUser?._id) return;
    if (!canSaveProfile) return;

    const payload = {};
    if (emailDirty) payload.email = email;
    if (usernameDirty) payload.username = username;
    const key = JSON.stringify(payload);
    if (!key || key === '{}' || key === lastAutosaveKeyRef.current) return;

    if (profileAutosaveTimerRef.current) {
      clearTimeout(profileAutosaveTimerRef.current);
    }

    profileAutosaveTimerRef.current = setTimeout(async () => {
      lastAutosaveKeyRef.current = key;
      try {
        await dispatch(updateUserProfile(payload)).unwrap();
      } catch (_err) {
        void _err;
      }
    }, 500);

    return () => {
      if (profileAutosaveTimerRef.current) {
        clearTimeout(profileAutosaveTimerRef.current);
        profileAutosaveTimerRef.current = null;
      }
    };
  }, [
    activeTab,
    canSaveProfile,
    currentUser?._id,
    dispatch,
    email,
    emailDirty,
    username,
    usernameDirty,
  ]);

  useEffect(() => {
    if (activeTab === 'security') {
      const loadSessions = async () => {
        try {
          setSessionsLoading(true);
          const res = await client.get('/auth/sessions');
          setSessions(res.data?.sessions || []);
        } catch (_e) {
          void _e;
          setSessions([]);
        } finally {
          setSessionsLoading(false);
        }
      };
      const loadLogs = async () => {
        try {
          setLogsLoading(true);
          const res = await client.get('/auth/access-logs');
          setAccessLogs(res.data?.logs || []);
        } catch (_e) {
          void _e;
          setAccessLogs([]);
        } finally {
          setLogsLoading(false);
        }
      };
      loadSessions();
      loadLogs();
    }
  }, [activeTab]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const tabs = useMemo(
    () => [
      {
        id: 'account',
        label: t('settings.tabs.account'),
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
        ),
      },
      {
        id: 'privacy',
        label: t('settings.tabs.privacy'),
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
        ),
      },
      {
        id: 'security',
        label: t('settings.tabs.security'),
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            <path d="m9 12 2 2 4-4"></path>
          </svg>
        ),
      },
      {
        id: 'notifications',
        label: t('settings.tabs.notifications'),
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
        ),
      },
      {
        id: 'appearance',
        label: t('settings.tabs.appearance'),
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="4" y1="21" x2="4" y2="14"></line>
            <line x1="4" y1="10" x2="4" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12" y2="3"></line>
            <line x1="20" y1="21" x2="20" y2="16"></line>
            <line x1="20" y1="12" x2="20" y2="3"></line>
            <line x1="1" y1="14" x2="7" y2="14"></line>
            <line x1="9" y1="8" x2="15" y2="8"></line>
            <line x1="17" y1="16" x2="23" y2="16"></line>
          </svg>
        ),
      },
      {
        id: 'platform',
        label: 'Piattaforma',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="4" width="18" height="14" rx="2"></rect>
            <path d="M8 20h8"></path>
            <path d="M12 18v2"></path>
          </svg>
        ),
      },
      {
        id: 'danger',
        label: t('settings.tabs.danger'),
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
        ),
      },
    ],
    [t],
  );

  if (loading)
    return (
      <div className="space-y-6 animate-pulse p-6">
        <div className="h-8 w-48 bg-[var(--bg-elevated)] rounded" />
        <div className="flex flex-col md:flex-row gap-6">
          <div className="w-full md:w-64 h-64 bg-[var(--bg-elevated)] rounded-lg" />
          <div className="flex-1 h-64 bg-[var(--bg-elevated)] rounded-lg" />
        </div>
      </div>
    );

  if (!currentUser) return <div className="p-8 text-center">{t('settings.loginRequired')}</div>;

  const onUsernameInput = async (val) => {
    setUsername(val);
    if (!val || val === currentUser?.username) {
      setUsernameAvailable(true);
      return;
    }
    setCheckingUsername(true);
    try {
      const result = await checkUsernameAvailability(val);
      setUsernameAvailable(result.available);
    } catch (_err) {
      void _err;
      setUsernameAvailable(true);
    } finally {
      setCheckingUsername(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) return;
    if (!currentPassword || !newPassword) return;
    try {
      await dispatch(changePassword({ currentPassword, newPassword })).unwrap();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (_err) {
      void _err;
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await client.post('/auth/logout-session', { sessionId });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch (_err) {
      void _err;
    }
  };

  const handleLogoutAll = async () => {
    try {
      await dispatch(logoutAllDevices()).unwrap();
      navigate('/login');
    } catch (_err) {
      void _err;
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await dispatch(deleteAccount()).unwrap();
      navigate('/login');
    } catch (_err) {
      void _err;
    }
  };

  const handlePlatformSuggestionSubmit = () => {
    const trimmedSuggestion = platformSuggestion.trim();
    if (!trimmedSuggestion) return;

    const subject = encodeURIComponent('Suggerimento per migliorare VYBE');
    const body = encodeURIComponent(trimmedSuggestion);
    window.location.href = `mailto:support@vybe.com?subject=${subject}&body=${body}`;
  };

  const handlePlatformBugReportSubmit = () => {
    const trimmedBugReport = platformBugReport.trim();
    if (!trimmedBugReport) return;

    const subject = encodeURIComponent('Segnalazione bug VYBE');
    const body = encodeURIComponent(trimmedBugReport);
    window.location.href = `mailto:support@vybe.com?subject=${subject}&body=${body}`;
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'account':
        return (
          <div className="space-y-10">
            <div className="mb-4">
              <h2 className="text-xl font-bold mb-3 text-[var(--text-primary)]">
                {t('settings.account.title')}
              </h2>
              <p className="text-[var(--text-secondary)]">{t('settings.account.subtitle')}</p>
            </div>

            <div className="border-b border-[var(--border-subtle)] pb-10">
              <h3 className="font-medium text-[var(--text-primary)] mb-5">
                {t('settings.account.changeEmail')}
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                }}
                className="space-y-4 max-w-lg"
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('auth.emailPlaceholder')}
                  className="block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm px-4 py-3 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
                />
              </form>
            </div>

            <div className="border-b border-[var(--border-subtle)] pb-10">
              <h3 className="font-medium text-[var(--text-primary)] mb-5">
                {t('settings.account.changeUsername')}
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                }}
                className="space-y-3 max-w-lg"
              >
                <div className="relative">
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => onUsernameInput(e.target.value)}
                    className={`block w-full bg-[var(--bg-elevated)] border ${usernameAvailable ? 'border-[var(--border-subtle)]' : 'border-[var(--error)]'} rounded-[var(--radius-md)] shadow-sm px-4 py-3 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
                  />
                  {checkingUsername && (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2">
                      <div className="w-4 h-4 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  )}
                </div>
                {!usernameAvailable && (
                  <p className="text-[var(--error)] text-sm">
                    {t('settings.account.usernameUnavailable')}
                  </p>
                )}
              </form>
            </div>

            <div>
              <h3 className="font-medium text-[var(--text-primary)] mb-5">
                {t('settings.account.changePassword')}
              </h3>
              <form onSubmit={handlePasswordChange} className="space-y-5 max-w-lg">
                <input
                  type="password"
                  placeholder={t('accountSecurity.currentPassword')}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm px-4 py-3 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
                />
                <input
                  type="password"
                  placeholder={t('accountSecurity.newPassword')}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm px-4 py-3 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
                />
                <input
                  type="password"
                  placeholder={t('accountSecurity.confirmPassword')}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm px-4 py-3 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
                />
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={!currentPassword || !newPassword || newPassword !== confirmPassword}
                    className="px-6 py-3 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)] disabled:opacity-50"
                  >
                    {t('common.save')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      case 'privacy':
        return <PrivacySettings />;
      case 'security':
        return (
          <div className="space-y-12">
            <div className="space-y-6">
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                {t('settings.security.title')}
              </h2>
              <TwoFactorSetup />
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-10">
              <h3 className="font-medium text-[var(--text-primary)] mb-6">
                {t('accountSecurity.sessions')}
              </h3>
              {sessionsLoading ? (
                <div className="text-[var(--text-secondary)]">{t('common.loading')}</div>
              ) : sessions.length === 0 ? (
                <div className="text-[var(--text-secondary)]">
                  {t('settings.security.noActiveSessions')}
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {sessions.map((s) => (
                    <li key={s.id} className="py-4 flex items-center justify-between">
                      <div className="text-[var(--text-primary)]">
                        <div className="font-medium">
                          {s.device || t('settings.security.device')}
                        </div>
                        <div className="text-sm text-[var(--text-secondary)]">
                          {s.ip} • {s.lastActive}
                        </div>
                      </div>
                      <button
                        onClick={() => handleRevokeSession(s.id)}
                        className="px-4 py-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)]"
                      >
                        {t('settings.security.revoke')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-6">
                <button
                  onClick={handleLogoutAll}
                  className="px-5 py-2.5 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)]"
                >
                  {t('accountSecurity.logoutAll')}
                </button>
              </div>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-10">
              <h3 className="font-medium text-[var(--text-primary)] mb-6">
                {t('settings.security.accessLogs')}
              </h3>
              {logsLoading ? (
                <div className="text-[var(--text-secondary)]">{t('common.loading')}</div>
              ) : accessLogs.length === 0 ? (
                <div className="text-[var(--text-secondary)]">
                  {t('settings.security.noRecentAccess')}
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {accessLogs.map((l) => (
                    <li key={l.id} className="py-4">
                      <div className="text-[var(--text-primary)]">
                        {l.date} • {l.ip}
                      </div>
                      <div className="text-sm text-[var(--text-secondary)]">{l.userAgent}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      case 'notifications':
        return <NotificationSettings />;
      case 'appearance':
        return <UiPreferences />;
      case 'platform':
        return (
          <div className="flex flex-col items-center py-2">
            <div className="w-full max-w-xl space-y-8">
              <div className="space-y-1 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                  Risorse
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Accessi rapidi ai documenti essenziali della piattaforma.
                </p>
              </div>

              <div className="flex flex-col gap-3.5">
                <Link
                  to="/privacy"
                  className="flex w-full items-center justify-between rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-4 py-3 text-left text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                      </svg>
                    </span>
                    <span className="text-[var(--text-primary)]">{t('footer.links.privacy')}</span>
                  </span>
                  <span className="text-[var(--text-muted)]" aria-hidden="true">
                    →
                  </span>
                </Link>
                <Link
                  to="/terms"
                  className="flex w-full items-center justify-between rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-4 py-3 text-left text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                        <path d="M14 2v6h6"></path>
                        <path d="M16 13H8"></path>
                        <path d="M16 17H8"></path>
                        <path d="M10 9H8"></path>
                      </svg>
                    </span>
                    <span className="text-[var(--text-primary)]">{t('footer.links.terms')}</span>
                  </span>
                  <span className="text-[var(--text-muted)]" aria-hidden="true">
                    →
                  </span>
                </Link>
                <Link
                  to="/contact"
                  className="flex w-full items-center justify-between rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-4 py-3 text-left text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M22 12h-4l-3 9L9 3l-3 9H2"></path>
                      </svg>
                    </span>
                    <span className="text-[var(--text-primary)]">{t('footer.links.contact')}</span>
                  </span>
                  <span className="text-[var(--text-muted)]" aria-hidden="true">
                    →
                  </span>
                </Link>
              </div>

              <div className="space-y-4">
                <div className="space-y-1 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                    Suggerimenti
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    Invia una proposta concreta su come migliorare la piattaforma.
                  </p>
                </div>

                <div className="space-y-3">
                  <textarea
                    value={platformSuggestion}
                    onChange={(e) => setPlatformSuggestion(e.target.value)}
                    placeholder="Scrivi qui il tuo suggerimento..."
                    className="min-h-[128px] w-full rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
                  />

                  <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
                    <button
                      type="button"
                      onClick={handlePlatformSuggestionSubmit}
                      disabled={!platformSuggestion.trim()}
                      className="rounded-full border border-[var(--accent-soft)] bg-[var(--accent-soft)] px-4 py-2.5 text-sm font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]/80 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Invia suggerimento
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)]">
                    Segnala bug
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    Descrivi un problema tecnico o un comportamento anomalo riscontrato.
                  </p>
                </div>

                <div className="space-y-3">
                  <textarea
                    value={platformBugReport}
                    onChange={(e) => setPlatformBugReport(e.target.value)}
                    placeholder="Spiega cosa non funziona e, se vuoi, aggiungi i passaggi per riprodurlo..."
                    className="min-h-[128px] w-full rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
                  />

                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={handlePlatformBugReportSubmit}
                      disabled={!platformBugReport.trim()}
                      className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Invia segnalazione
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      case 'danger':
        return (
          <div className="space-y-16 pt-6 text-center">
            <h2 className="text-2xl font-bold text-[var(--error)]">{t('settings.tabs.danger')}</h2>
            <div className="space-y-8 max-w-lg mx-auto">
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                {t('settings.danger.subtitle')}
              </p>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Digita{' '}
                <span className="font-semibold text-[var(--text-primary)]">
                  {currentUser?.username}
                </span>{' '}
                per confermare l'eliminazione dell'account.
              </p>
            </div>
            <div className="mx-auto flex max-w-md flex-col items-center space-y-8">
              <input
                type="text"
                placeholder={currentUser?.username}
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                className="w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3.5 text-center text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
              />
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirm !== currentUser?.username}
                className="px-8 py-3.5 bg-[var(--error)] text-white rounded-[var(--radius-md)] font-bold hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                {t('settings.danger.deleteAccount')}
              </button>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-6 md:mb-10">
        {t('settings.title')}
      </h1>

      {/* Mobile Tabs */}
      <div className="overflow-x-auto pb-2 md:hidden scrollbar-hide">
        <div className="grid min-w-full grid-flow-col auto-cols-[minmax(9.5rem,1fr)] gap-2.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-2xl border px-4 py-2.5 text-[15px] font-semibold transition-all shadow-[var(--shadow-sm)] ${
                activeTab === tab.id
                  ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  activeTab === tab.id
                    ? 'bg-[var(--bg-surface)]/80 text-[var(--accent)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                }`}
              >
                {tab.icon}
              </span>
              <span className="whitespace-nowrap leading-none">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar Navigation (Desktop) */}
        <div className="hidden md:block w-64 flex-shrink-0">
          <nav className="space-y-1 bg-[var(--bg-surface)] p-2 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] sticky top-24">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-[var(--radius-md)] transition-colors
                  ${
                    activeTab === tab.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }
                `}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Main Content Area */}
        <div className="flex-1">
          <div
            className={
              activeTab === 'platform' || activeTab === 'danger'
                ? 'min-h-[500px]'
                : 'bg-[var(--bg-surface)] p-8 md:p-10 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] min-h-[500px]'
            }
          >
            {renderContent()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
