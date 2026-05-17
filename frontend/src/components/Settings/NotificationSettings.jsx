import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetSettingsUpdateStatus } from '../../redux/userSlice';
import ToggleSwitch from './ToggleSwitch';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const SectionHeader = ({ title }) => (
  <h3 className="text-md font-semibold text-[var(--text-primary)] mt-6 mb-2">{title}</h3>
);

const NotificationSettings = () => {
  const dispatch = useDispatch();
  const { currentUser, settingsUpdateStatus: _settingsUpdateStatus } = useSelector(
    (state) => state.user,
  );
  const { t } = useLanguage();

  const notifications = currentUser?.notificationSettings || {
    browserPush: true,
    mobilePush: false,
    emailWeekly: false,
    emailSecurity: true,
    likes: false,
    comments: false,
    mentions: true,
    newFollowers: false,
    followRequests: true,
    followedPosts: false,
  };

  const allMuted = Object.values(notifications).every((val) => val === false);

  const handleToggle = (field, value) => {
    dispatch(updateUserSettings({ notificationSettings: { [field]: value } }));
  };

  const handleMuteAll = (shouldMute) => {
    if (shouldMute) {
      dispatch(
        updateUserSettings({
          notificationSettings: {
            browserPush: false,
            mobilePush: false,
            emailWeekly: false,
            emailSecurity: false,
            likes: false,
            comments: false,
            mentions: false,
            newFollowers: false,
            followRequests: false,
            followedPosts: false,
          },
        }),
      );
    } else {
      // Restore sensible defaults
      dispatch(
        updateUserSettings({
          notificationSettings: {
            browserPush: true,
            mobilePush: true,
            emailWeekly: false,
            emailSecurity: true,
            likes: true,
            comments: true,
            mentions: true,
            newFollowers: true,
            followRequests: true,
            followedPosts: true,
          },
        }),
      );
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
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">
          {t('notifications.title')}
        </h2>
        <p className="text-[var(--text-secondary)] mb-6">
          {t('notifications.subtitle', 'Choose how you want to be notified.')}
        </p>
      </div>

      <div className="space-y-1">
        <div className="border-2 border-[var(--accent-soft)] rounded-lg p-3 mb-4">
          <ToggleSwitch
            label={`🔕 ${t('notifications.muteAll', 'Mute all notifications')}`}
            description={t('notifications.muteAllDesc', 'Instantly turn off all notifications.')}
            checked={allMuted}
            onChange={handleMuteAll}
          />
        </div>

        <SectionHeader title={t('notifications.pushTitle', 'Push Notifications')} />
        <ToggleSwitch
          label={t('notifications.browserPush', 'Browser Push Notifications')}
          description={t('notifications.browserPushDesc', 'Receive notifications in your browser.')}
          checked={notifications.browserPush}
          onChange={(val) => handleToggle('browserPush', val)}
        />
        <ToggleSwitch
          label={t('notifications.mobilePush', 'Mobile Push Notifications')}
          description={t(
            'notifications.mobilePushDesc',
            'Receive notifications on your mobile device.',
          )}
          checked={notifications.mobilePush}
          onChange={(val) => handleToggle('mobilePush', val)}
        />

        <SectionHeader title={t('notifications.emailTitle', 'Email Notifications')} />
        <ToggleSwitch
          label={t('notifications.weeklyDigest', 'Weekly Digest')}
          description={t('notifications.weeklyDigestDesc', 'Get a weekly summary of activity.')}
          checked={notifications.emailWeekly}
          onChange={(val) => handleToggle('emailWeekly', val)}
        />
        <ToggleSwitch
          label={t('notifications.securityAlerts', 'Security Alerts')}
          description={t(
            'notifications.securityAlertsDesc',
            'Important updates about your account security.',
          )}
          checked={notifications.emailSecurity}
          onChange={(val) => handleToggle('emailSecurity', val)}
        />

        <SectionHeader title={t('notifications.activityTitle', 'Activity Notifications')} />
        <ToggleSwitch
          label={t('notifications.activity.likes')}
          checked={notifications.likes}
          onChange={(val) => handleToggle('likes', val)}
        />
        <ToggleSwitch
          label={t('notifications.activity.comments')}
          checked={notifications.comments}
          onChange={(val) => handleToggle('comments', val)}
        />
        <ToggleSwitch
          label={t('notifications.types.mention', 'Mentions')}
          checked={notifications.mentions}
          onChange={(val) => handleToggle('mentions', val)}
        />
        <ToggleSwitch
          label={t('profile.followers')}
          checked={notifications.newFollowers}
          onChange={(val) => handleToggle('newFollowers', val)}
        />
        <ToggleSwitch
          label={t('notifications.followRequests', 'Follow Requests')}
          checked={notifications.followRequests}
          onChange={(val) => handleToggle('followRequests', val)}
        />
        <ToggleSwitch
          label={t('notifications.followedPosts', 'Posts from followed users')}
          checked={notifications.followedPosts}
          onChange={(val) => handleToggle('followedPosts', val)}
        />
      </div>
    </div>
  );
};

export default NotificationSettings;

SectionHeader.propTypes = {
  title: PropTypes.string,
};
