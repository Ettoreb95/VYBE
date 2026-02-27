import React from 'react';

const AccountSecurity = () => {
  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">Account & Security</h2>
      <p className="text-gray-600 mb-6">Manage your password and account access.</p>

      <div className="space-y-6">
        <div className="border-b pb-6">
          <h3 className="font-medium text-gray-900 mb-4">Change Password</h3>
          <form className="space-y-4 max-w-md">
            <div>
              <label className="block text-sm font-medium text-gray-700">Current Password</label>
              <input type="password" className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">New Password</label>
              <input type="password" className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Confirm New Password</label>
              <input type="password" className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2" />
            </div>
            <button type="button" className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
              Update Password
            </button>
          </form>
        </div>

        <div className="border-b pb-6">
          <h3 className="font-medium text-gray-900 mb-2">Two-Factor Authentication</h3>
          <p className="text-sm text-gray-500 mb-4">Add an extra layer of security to your account.</p>
          <button type="button" className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
            Enable 2FA
          </button>
        </div>

        <div>
          <h3 className="font-medium text-red-600 mb-2">Delete Account</h3>
          <p className="text-sm text-gray-500 mb-4">Permanently delete your account and all of your content.</p>
          <button type="button" className="px-4 py-2 border border-red-300 rounded-md text-sm font-medium text-red-700 bg-white hover:bg-red-50">
            Delete Account
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountSecurity;
