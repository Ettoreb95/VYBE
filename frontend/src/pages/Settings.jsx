import React, { useState } from 'react';
import useCurrentUser from '../hooks/useCurrentUser';
import ProfileForm from '../components/Settings/ProfileForm';
import PrivacySettings from '../components/Settings/PrivacySettings';
import NotificationSettings from '../components/Settings/NotificationSettings';
import UiPreferences from '../components/Settings/UiPreferences';
import AccountSecurity from '../components/Settings/AccountSecurity';

const Settings = () => {
  const { currentUser, loading } = useCurrentUser();
  const [activeTab, setActiveTab] = useState('profile');

  if (loading) return <div className="p-8 text-center">Loading settings...</div>;
  if (!currentUser) return <div className="p-8 text-center">Please log in to access settings.</div>;

  const renderContent = () => {
    switch (activeTab) {
      case 'profile': return <ProfileForm />;
      case 'privacy': return <PrivacySettings />;
      case 'notifications': return <NotificationSettings />;
      case 'preferences': return <UiPreferences />;
      case 'account': return <AccountSecurity />;
      default: return <ProfileForm />;
    }
  };

  const tabs = [
    { id: 'profile', label: 'Profile' },
    { id: 'privacy', label: 'Privacy' },
    { id: 'notifications', label: 'Notifications' },
    { id: 'preferences', label: 'Preferences' },
    { id: 'account', label: 'Account & Security' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-8">Impostazioni</h1>
      
      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar Navigation */}
        <div className="w-full md:w-64 flex-shrink-0">
          <nav className="space-y-1 bg-[var(--bg-surface)] p-2 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)]">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  w-full flex items-center px-3 py-2 text-sm font-medium rounded-[var(--radius-md)] transition-colors
                  ${activeTab === tab.id 
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]' 
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'}
                `}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Main Content Area */}
        <div className="flex-1">
          <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)]">
             {renderContent()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
