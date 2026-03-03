import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetSettingsUpdateStatus } from '../../redux/userSlice';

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
      {options.map(opt => (
        <option key={opt} value={opt} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">{opt}</option>
      ))}
    </select>
  </div>
);

const PrivacySettings = () => {
  const dispatch = useDispatch();
  const { currentUser, updateStatus } = useSelector((state) => state.user);
  
  // Default values based on model schema
  const privacy = currentUser?.privacySettings || { 
    postVisibility: "Everyone", 
    commentVisibility: "Everyone",
    newFollowerNotification: "Notify",
    tagApproval: "Allow Always",
    directMessageVisibility: "Everyone",
    accountVisibility: "Public",
    followerListVisibility: "Public"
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
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">Privacy Settings</h2>
        <p className="text-[var(--text-secondary)] mb-6">Manage who can see your content and interact with you.</p>
      </div>

      <div className="space-y-2">
        <SelectSetting 
          label="Account Visibility" 
          description="Who can see your profile?"
          value={privacy.accountVisibility} 
          options={["Public", "Private"]}
          onChange={(val) => handleChange('accountVisibility', val)}
        />
        
        <SelectSetting 
          label="Post Visibility" 
          description="Who can see your posts by default?"
          value={privacy.postVisibility} 
          options={["Everyone", "Followers", "Only Me"]}
          onChange={(val) => handleChange('postVisibility', val)}
        />

        <SelectSetting 
          label="Comment Visibility" 
          description="Who can comment on your posts?"
          value={privacy.commentVisibility} 
          options={["Everyone", "Followers", "Nobody"]}
          onChange={(val) => handleChange('commentVisibility', val)}
        />

        <SelectSetting 
          label="Direct Messages" 
          description="Who can send you direct messages?"
          value={privacy.directMessageVisibility} 
          options={["Everyone", "Followers", "Nobody"]}
          onChange={(val) => handleChange('directMessageVisibility', val)}
        />

        <SelectSetting 
          label="Follower List" 
          description="Who can see your followers?"
          value={privacy.followerListVisibility} 
          options={["Public", "Followers", "Private"]}
          onChange={(val) => handleChange('followerListVisibility', val)}
        />
        
        <SelectSetting 
          label="Tag Approval" 
          description="Review posts you're tagged in before they appear on your profile."
          value={privacy.tagApproval} 
          options={["Require Approval", "Allow Always"]}
          onChange={(val) => handleChange('tagApproval', val)}
        />
      </div>
      
      {updateStatus === 'loading' && <p className="text-[var(--accent)] text-sm mt-4">Saving changes...</p>}
      {updateStatus === 'succeeded' && <p className="text-[var(--success)] text-sm mt-4">Privacy settings updated.</p>}
      {updateStatus === 'failed' && <p className="text-[var(--error)] text-sm mt-4">Error updating settings.</p>}
    </div>
  );
};

export default PrivacySettings;
