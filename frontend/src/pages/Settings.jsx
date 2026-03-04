import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import useCurrentUser from '../hooks/useCurrentUser';
import ProfileForm from '../components/Settings/ProfileForm';
import PrivacySettings from '../components/Settings/PrivacySettings';
import NotificationSettings from '../components/Settings/NotificationSettings';
import UiPreferences from '../components/Settings/UiPreferences';
import AccountSecurity from '../components/Settings/AccountSecurity';
import LanguageSettings from '../components/Settings/LanguageSettings';

const Settings = () => {
  const { currentUser, loading } = useCurrentUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'profile');

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  if (loading) return (
    <div className="space-y-6 animate-pulse p-6">
      <div className="h-8 w-48 bg-[var(--bg-elevated)] rounded" />
      <div className="flex flex-col md:flex-row gap-6">
        <div className="w-full md:w-64 h-64 bg-[var(--bg-elevated)] rounded-lg" />
        <div className="flex-1 h-64 bg-[var(--bg-elevated)] rounded-lg" />
      </div>
    </div>
  );

  if (!currentUser) return <div className="p-8 text-center">Accedi per visualizzare le impostazioni.</div>;

  const tabs = [
    { 
      id: 'profile', 
      label: 'Profilo', 
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
      )
    },
    { 
      id: 'privacy', 
      label: 'Privacy', 
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
        </svg>
      )
    },
    { 
      id: 'notifications', 
      label: 'Notifiche', 
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
        </svg>
      )
    },
    { 
      id: 'preferences', 
      label: 'Preferenze', 
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
      )
    },
    { 
      id: 'language', 
      label: 'Lingua',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="2" y1="12" x2="22" y2="12"></line>
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
        </svg>
      )
    },
    { 
      id: 'account', 
      label: 'Account e Sicurezza', 
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          <path d="m9 12 2 2 4-4"></path>
        </svg>
      )
    },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'profile': return <ProfileForm />;
      case 'privacy': return <PrivacySettings />;
      case 'notifications': return <NotificationSettings />;
      case 'preferences': return <UiPreferences />;
      case 'language': return <LanguageSettings />;
      case 'account': return <AccountSecurity />;
      default: return <ProfileForm />;
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-4 md:mb-8">Impostazioni</h1>
      
      {/* Mobile Tabs */}
      <div className="flex overflow-x-auto gap-2 pb-2 md:hidden scrollbar-hide">
        {tabs.map(tab => (
          <button 
            key={tab.id} 
            onClick={() => handleTabChange(tab.id)}
            className={`flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-full text-sm font-medium transition-colors border border-transparent ${
              activeTab === tab.id 
                ? 'bg-[var(--accent)] text-white shadow-md' 
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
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
                  ${activeTab === tab.id 
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]' 
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'}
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
          <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] min-h-[500px]">
             {renderContent()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
