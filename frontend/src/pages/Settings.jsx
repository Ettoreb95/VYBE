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
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Settings</h1>
      
      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar Navigation */}
        <div className="w-full md:w-64 flex-shrink-0">
          <nav className="space-y-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  w-full flex items-center px-3 py-2 text-sm font-medium rounded-md 
                  ${activeTab === tab.id 
                    ? 'bg-blue-50 text-blue-700' 
                    : 'text-gray-900 hover:bg-gray-50 hover:text-gray-900'}
                `}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Main Content Area */}
        <div className="flex-1">
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default Settings;
