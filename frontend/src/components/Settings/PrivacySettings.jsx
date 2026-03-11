import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetSettingsUpdateStatus } from '../../redux/userSlice';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const SelectSetting = ({ label, description, value, options, onChange }) => (
  <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[var(--border-subtle)] last:border-0 pb-4 mb-4 last:mb-0">
    <div className="mb-2 md:mb-0 pr-4">
      <h3 className="font-medium text-[var(--text-primary)]">{label}</h3>
      <p className="text-sm text-[var(--text-secondary)]">{description}</p>
    </div>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="mt-1 block w-full md:w-48 pl-3 pr-10 py-2 text-base bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm rounded-[var(--radius-md)] shadow-sm transition-all"
    >
      {options.map((opt) => {
        const optValue = typeof opt === 'object' ? opt.value : opt;
        const optLabel = typeof opt === 'object' ? opt.label : opt;
        return (
          <option
            key={optValue}
            value={optValue}
            className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            {optLabel}
          </option>
        );
      })}
    </select>
  </div>
);

const PrivacySettings = () => {
  const dispatch = useDispatch();
  const { currentUser, updateStatus } = useSelector((state) => state.user);
  const { t } = useLanguage();

  // Default values based on model schema
  const privacy = currentUser?.privacySettings || {
    postVisibility: 'Everyone',
    commentVisibility: 'Everyone',
    newFollowerNotification: 'Notify',
    tagApproval: 'Allow Always',
    directMessageVisibility: 'Everyone',
    accountVisibility: 'Public',
    followerListVisibility: 'Public',
  };

  const handleChange = (field, value) => {
    dispatch(updateUserSettings({ privacySettings: { [field]: value } }));
  };

  useEffect(() => {
    return () => {
      dispatch(resetSettingsUpdateStatus());
    };
  }, [dispatch]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">{t('privacy.title')}</h2>
        <p className="text-[var(--text-secondary)] mb-6">{t('privacy.subtitle')}</p>
      </div>

      <div className="space-y-2">
        <SelectSetting
          label={t('privacy.publicProfile')}
          description={t('privacy.publicProfileDesc')}
          value={privacy.accountVisibility}
          options={[
            { value: 'Public', label: t('privacy.options.public', 'Public') },
            { value: 'Private', label: t('privacy.options.private', 'Private') },
          ]}
          onChange={(val) => handleChange('accountVisibility', val)}
        />

        <SelectSetting
          label={t('privacy.postVisibility', 'Post Visibility')}
          description={t('privacy.postVisibilityDesc', 'Who can see your posts')}
          value={privacy.postVisibility}
          options={[
            { value: 'Everyone', label: t('privacy.options.everyone', 'Everyone') },
            { value: 'Followers', label: t('profile.followers') },
            { value: 'Only Me', label: t('privacy.options.onlyMe', 'Only Me') },
          ]}
          onChange={(val) => handleChange('postVisibility', val)}
        />

        <SelectSetting
          label={t('privacy.commentVisibility', 'Comment Visibility')}
          description={t('privacy.commentVisibilityDesc', 'Who can comment on your posts')}
          value={privacy.commentVisibility}
          options={[
            { value: 'Everyone', label: t('privacy.options.everyone', 'Everyone') },
            { value: 'Followers', label: t('profile.followers') },
            { value: 'Nobody', label: t('privacy.options.nobody', 'Nobody') },
          ]}
          onChange={(val) => handleChange('commentVisibility', val)}
        />

        <SelectSetting
          label={t('privacy.allowMessages')}
          description={t('privacy.allowMessagesDesc')}
          value={privacy.directMessageVisibility}
          options={[
            { value: 'Everyone', label: t('privacy.options.everyone', 'Everyone') },
            { value: 'Followers', label: t('profile.followers') },
            { value: 'Nobody', label: t('privacy.options.nobody', 'Nobody') },
          ]}
          onChange={(val) => handleChange('directMessageVisibility', val)}
        />

        <SelectSetting
          label={t('privacy.allowFollow')}
          description={t('privacy.allowFollowDesc')}
          value={privacy.followerListVisibility}
          options={[
            { value: 'Public', label: t('privacy.options.public', 'Public') },
            { value: 'Followers', label: t('profile.followers') },
            { value: 'Private', label: t('privacy.options.private', 'Private') },
          ]}
          onChange={(val) => handleChange('followerListVisibility', val)}
        />

        <SelectSetting
          label={t('privacy.tagApproval', 'Tag Approval')}
          description={t(
            'privacy.tagApprovalDesc',
            'Review tags before they appear on your profile',
          )}
          value={privacy.tagApproval}
          options={[
            {
              value: 'Require Approval',
              label: t('privacy.options.requireApproval', 'Require Approval'),
            },
            { value: 'Allow Always', label: t('privacy.options.allowAlways', 'Allow Always') },
          ]}
          onChange={(val) => handleChange('tagApproval', val)}
        />
      </div>

      {updateStatus === 'loading' && (
        <p className="text-[var(--accent)] text-sm mt-4">{t('common.loading')}</p>
      )}
      {updateStatus === 'succeeded' && (
        <p className="text-[var(--success)] text-sm mt-4">{t('common.success')}</p>
      )}
      {updateStatus === 'failed' && (
        <p className="text-[var(--error)] text-sm mt-4">{t('common.error')}</p>
      )}
    </div>
  );
};

export default PrivacySettings;

SelectSetting.propTypes = {
  description: PropTypes.any,
  label: PropTypes.string,
  onChange: PropTypes.func,
  options: PropTypes.array,
  value: PropTypes.any,
};
