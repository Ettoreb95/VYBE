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

const UiPreferences = () => {
  const dispatch = useDispatch();
  const { currentUser, updateStatus } = useSelector((state) => state.user);
  const prefs = currentUser?.uiPrefs || { darkMode: 'System', vibration: false, linkPreview: true };

  const handlePrefChange = (field, value) => {
    dispatch(updateUserSettings({ uiPrefs: { [field]: value } }));
  };

  useEffect(() => {
    return () => {
      dispatch(resetUpdateStatus());
    };
  }, [dispatch]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">Interface Preferences</h2>
        <p className="text-[var(--text-secondary)] mb-6">Customize your VYBE experience.</p>
      </div>

      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div className="mb-2 md:mb-0">
            <h3 className="font-medium text-[var(--text-primary)]">Appearance</h3>
            <p className="text-sm text-[var(--text-secondary)]">Choose your preferred theme.</p>
          </div>
          <div className="flex items-center space-x-4 text-[var(--text-primary)]">
            <label className="inline-flex items-center cursor-pointer">
              <input 
                type="radio" 
                className="form-radio text-[var(--accent)] focus:ring-[var(--accent-soft)] bg-[var(--bg-elevated)] border-[var(--border-subtle)]" 
                name="darkMode" 
                value="Off" 
                checked={prefs.darkMode === 'Off'} 
                onChange={() => handlePrefChange('darkMode', 'Off')}
              />
              <span className="ml-2">Light</span>
            </label>
            <label className="inline-flex items-center cursor-pointer">
              <input 
                type="radio" 
                className="form-radio text-[var(--accent)] focus:ring-[var(--accent-soft)] bg-[var(--bg-elevated)] border-[var(--border-subtle)]" 
                name="darkMode" 
                value="On" 
                checked={prefs.darkMode === 'On'} 
                onChange={() => handlePrefChange('darkMode', 'On')}
              />
              <span className="ml-2">Dark</span>
            </label>
            <label className="inline-flex items-center cursor-pointer">
              <input 
                type="radio" 
                className="form-radio text-[var(--accent)] focus:ring-[var(--accent-soft)] bg-[var(--bg-elevated)] border-[var(--border-subtle)]" 
                name="darkMode" 
                value="System" 
                checked={prefs.darkMode === 'System'} 
                onChange={() => handlePrefChange('darkMode', 'System')}
              />
              <span className="ml-2">System</span>
            </label>
          </div>
        </div>

        <ToggleSwitch
          label="Haptic Feedback"
          description="Vibrate on interactions (mobile only)."
          checked={prefs.vibration}
          onChange={(val) => handlePrefChange('vibration', val)}
        />
        
        <ToggleSwitch
          label="Link Previews"
          description="Show previews for links in posts and comments."
          checked={prefs.linkPreview}
          onChange={(val) => handlePrefChange('linkPreview', val)}
        />
      </div>

      {updateStatus === 'loading' && <p className="text-[var(--accent)] text-sm mt-4">Saving preferences...</p>}
      {updateStatus === 'succeeded' && <p className="text-[var(--success)] text-sm mt-4">Preferences updated.</p>}
      {updateStatus === 'failed' && <p className="text-[var(--error)] text-sm mt-4">Error updating preferences.</p>}
    </div>
  );
};

export default UiPreferences;
