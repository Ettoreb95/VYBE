import React from 'react';

const AccountSecurity = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">Account & Security</h2>
        <p className="text-[var(--text-secondary)] mb-6">Manage your password and account access.</p>
      </div>

      <div className="space-y-6">
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <h3 className="font-medium text-[var(--text-primary)] mb-4">Change Password</h3>
          <form className="space-y-4 max-w-md">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">Current Password</label>
              <input 
                type="password" 
                className="mt-1 block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">New Password</label>
              <input 
                type="password" 
                className="mt-1 block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">Confirm New Password</label>
              <input 
                type="password" 
                className="mt-1 block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all" 
              />
            </div>
            <button 
              type="button" 
              className="px-4 py-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)]"
            >
              Update Password
            </button>
          </form>
        </div>

        <div className="border-b border-[var(--border-subtle)] pb-6">
          <h3 className="font-medium text-[var(--text-primary)] mb-2">Two-Factor Authentication</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-4">Add an extra layer of security to your account.</p>
          <button 
            type="button" 
            className="px-4 py-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)]"
          >
            Enable 2FA
          </button>
        </div>

        <div>
          <h3 className="font-medium text-[var(--error)] mb-2">Delete Account</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-4">Permanently delete your account and all of your content.</p>
          <button 
            type="button" 
            className="px-4 py-2 border border-[var(--error)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--error)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)]"
          >
            Delete Account
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountSecurity;
