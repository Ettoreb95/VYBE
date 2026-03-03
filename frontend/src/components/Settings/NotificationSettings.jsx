import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetSettingsUpdateStatus } from '../../redux/userSlice';
import ToggleSwitch from './ToggleSwitch';

const SectionHeader = ({ title }) => (
  <h3 className="text-md font-semibold text-[var(--text-primary)] mt-6 mb-2">{title}</h3>
);

const NotificationSettings = () => {
  const dispatch = useDispatch();
  const { currentUser, settingsUpdateStatus } = useSelector((state) => state.user);
  
  const notifications = currentUser?.notificationSettings || { 
    browserPush: true, mobilePush: false,
    emailWeekly: false, emailSecurity: true,
    likes: false, comments: false, mentions: true,
    newFollowers: false, followRequests: true, followedPosts: false
  };

  const allMuted = Object.values(notifications).every(val => val === false);

  const handleToggle = (field, value) => {
    dispatch(updateUserSettings({ notificationSettings: { [field]: value } }));
  };

  const handleMuteAll = (shouldMute) => {
      if (shouldMute) {
          dispatch(updateUserSettings({ 
              notificationSettings: { 
                  browserPush: false, mobilePush: false, 
                  emailWeekly: false, emailSecurity: false, 
                  likes: false, comments: false, mentions: false, 
                  newFollowers: false, followRequests: false, followedPosts: false 
              } 
          }));
      } else {
          // Restore sensible defaults
           dispatch(updateUserSettings({ 
              notificationSettings: { 
                  browserPush: true, mobilePush: true, 
                  emailWeekly: false, emailSecurity: true, 
                  likes: true, comments: true, mentions: true, 
                  newFollowers: true, followRequests: true, followedPosts: true 
              } 
          }));
      }
  };

  useEffect(() => {
    return () => {
      dispatch(resetSettingsUpdateStatus());
    };
  }, [dispatch]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">Notification Preferences</h2>
        <p className="text-[var(--text-secondary)] mb-6">Choose how you want to be notified.</p>
      </div>

      <div className="space-y-1">
        <div className="border-2 border-[var(--accent-soft)] rounded-lg p-3 mb-4">
             <ToggleSwitch
                label="🔕 Muta tutte le notifiche"
                description="Disattiva istantaneamente tutte le notifiche."
                checked={allMuted}
                onChange={handleMuteAll}
             />
        </div>

        <SectionHeader title="Push Notifications" />
        <ToggleSwitch
          label="Browser Push Notifications"
          description="Receive notifications in your browser."
          checked={notifications.browserPush}
          onChange={(val) => handleToggle('browserPush', val)}
        />
        <ToggleSwitch
          label="Mobile Push Notifications"
          description="Receive notifications on your mobile device."
          checked={notifications.mobilePush}
          onChange={(val) => handleToggle('mobilePush', val)}
        />

        <SectionHeader title="Email Notifications" />
        <ToggleSwitch
          label="Weekly Digest"
          description="Get a weekly summary of activity."
          checked={notifications.emailWeekly}
          onChange={(val) => handleToggle('emailWeekly', val)}
        />
        <ToggleSwitch
          label="Security Alerts"
          description="Important updates about your account security."
          checked={notifications.emailSecurity}
          onChange={(val) => handleToggle('emailSecurity', val)}
        />

        <SectionHeader title="Activity Notifications" />
        <ToggleSwitch
          label="Likes"
          checked={notifications.likes}
          onChange={(val) => handleToggle('likes', val)}
        />
        <ToggleSwitch
          label="Comments"
          checked={notifications.comments}
          onChange={(val) => handleToggle('comments', val)}
        />
        <ToggleSwitch
          label="Mentions"
          checked={notifications.mentions}
          onChange={(val) => handleToggle('mentions', val)}
        />
        <ToggleSwitch
          label="New Followers"
          checked={notifications.newFollowers}
          onChange={(val) => handleToggle('newFollowers', val)}
        />
        <ToggleSwitch
          label="Follow Requests"
          checked={notifications.followRequests}
          onChange={(val) => handleToggle('followRequests', val)}
        />
         <ToggleSwitch
          label="Posts from followed users"
          checked={notifications.followedPosts}
          onChange={(val) => handleToggle('followedPosts', val)}
        />
      </div>
    </div>
  );
};

export default NotificationSettings;
