import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetUpdateStatus } from '../../redux/userSlice';

const ToggleSwitch = ({ checked, onChange, label, description }) => (
  <div className="flex items-center justify-between py-4 border-b border-[var(--border-subtle)] last:border-0">
    <div className="pr-4">
      <h3 className="text-sm font-medium text-[var(--text-primary)]">{label}</h3>
      {description && <p className="text-xs text-[var(--text-secondary)]">{description}</p>}
    </div>
    <button
      type="button"
      className={`${
        checked ? 'bg-[var(--accent)]' : 'bg-[var(--bg-elevated)]'
      } relative inline-flex flex-shrink-0 h-6 w-11 border-2 border-transparent rounded-full cursor-pointer transition-colors ease-in-out duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span
        aria-hidden="true"
        className={`${
          checked ? 'translate-x-5' : 'translate-x-0'
        } pointer-events-none inline-block h-5 w-5 rounded-full bg-[var(--text-primary)] shadow transform ring-0 transition ease-in-out duration-200`}
      />
    </button>
  </div>
);

const SectionHeader = ({ title }) => (
  <h3 className="text-md font-semibold text-[var(--text-primary)] mt-6 mb-2">{title}</h3>
);

const NotificationSettings = () => {
  const dispatch = useDispatch();
  const { currentUser, updateStatus } = useSelector((state) => state.user);
  
  const notifications = currentUser?.notificationSettings || { 
    browserPush: true, mobilePush: false,
    emailWeekly: false, emailSecurity: true,
    likes: false, comments: false, mentions: true,
    newFollowers: false, followRequests: true, followedPosts: false
  };

  const handleToggle = (field, value) => {
    dispatch(updateUserSettings({ notificationSettings: { [field]: value } }));
  };

  useEffect(() => {
    return () => {
      dispatch(resetUpdateStatus());
    };
  }, [dispatch]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">Notification Preferences</h2>
        <p className="text-[var(--text-secondary)] mb-6">Choose how you want to be notified.</p>
      </div>

      <div className="space-y-1">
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
          label="Posts from people you follow"
          checked={notifications.followedPosts}
          onChange={(val) => handleToggle('followedPosts', val)}
        />
      </div>

      {updateStatus === 'loading' && <p className="text-[var(--accent)] text-sm mt-4">Saving changes...</p>}
      {updateStatus === 'succeeded' && <p className="text-[var(--success)] text-sm mt-4">Notification settings updated.</p>}
      {updateStatus === 'failed' && <p className="text-[var(--error)] text-sm mt-4">Error updating settings.</p>}
    </div>
  );
};

export default NotificationSettings;
