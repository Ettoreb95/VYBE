import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserSettings, resetUpdateStatus } from '../../redux/userSlice';

const SelectSetting = ({ label, description, value, options, onChange }) => (
  <div className="flex flex-col md:flex-row md:items-center justify-between border-b last:border-0 pb-4 mb-4 last:mb-0">
    <div className="mb-2 md:mb-0 pr-4">
      <h3 className="font-medium text-gray-900">{label}</h3>
      <p className="text-sm text-gray-500">{description}</p>
    </div>
    <select 
      value={value} 
      onChange={(e) => onChange(e.target.value)}
      className="mt-1 block w-full md:w-48 pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
    >
      {options.map(opt => (
        <option key={opt} value={opt}>{opt}</option>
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
      dispatch(resetUpdateStatus());
    };
  }, [dispatch]);

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">Privacy Settings</h2>
      <p className="text-gray-600 mb-6">Manage who can see your content and interact with you.</p>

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
      
      {updateStatus === 'loading' && <p className="text-blue-500 text-sm mt-4">Saving changes...</p>}
      {updateStatus === 'succeeded' && <p className="text-green-500 text-sm mt-4">Privacy settings updated.</p>}
      {updateStatus === 'failed' && <p className="text-red-500 text-sm mt-4">Error updating settings.</p>}
    </div>
  );
};

export default PrivacySettings;
