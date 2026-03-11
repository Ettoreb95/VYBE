import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { changePassword, deleteAccount, logoutAllDevices } from '../../redux/userSlice';
import { useToast } from '../../components/ToastProvider';
import { useLanguage } from '../../contexts/LanguageContext';
import TwoFactorSetup from './TwoFactorSetup';

const AccountSecurity = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentUser } = useSelector((state) => state.user);
  const { addToast } = useToast();
  const { t } = useLanguage();

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Delete Account State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      addToast(t('accountSecurity.passwordMismatch', 'Le password non coincidono'), 'error');
      return;
    }
    if (newPassword.length < 8) {
      addToast(
        t('accountSecurity.passwordLength', 'La password deve avere almeno 8 caratteri'),
        'error',
      );
      return;
    }
    try {
      await dispatch(changePassword({ currentPassword, newPassword })).unwrap();
      addToast(t('common.success'), 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      addToast(err.message || t('common.error'), 'error');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== currentUser?.username) return;
    try {
      await dispatch(deleteAccount()).unwrap();
      navigate('/login');
    } catch (err) {
      addToast(err.message || t('common.error'), 'error');
    }
  };

  const handleLogoutAll = async () => {
    try {
      await dispatch(logoutAllDevices()).unwrap();
      addToast(t('common.success'), 'success');
      // Typically logoutAllDevices might invalidate current token too, so navigate to login
      navigate('/login');
    } catch (err) {
      addToast(err.message || t('common.error'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">
          {t('settings.tabs.account')}
        </h2>
        <p className="text-[var(--text-secondary)] mb-6">
          {t('accountSecurity.subtitle', "Gestisci la tua password e l'accesso all'account.")}
        </p>
      </div>

      <div className="space-y-6">
        {/* Change Password */}
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <h3 className="font-medium text-[var(--text-primary)] mb-4">
            {t('accountSecurity.changePassword', 'Cambia Password')}
          </h3>
          <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">
                {t('accountSecurity.currentPassword', 'Password Attuale')}
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">
                {t('accountSecurity.newPassword', 'Nuova Password')}
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">
                {t('accountSecurity.confirmPassword', 'Conferma Nuova Password')}
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)]"
            >
              {t('common.save')}
            </button>
          </form>
        </div>

        {/* 2FA */}
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <TwoFactorSetup />
        </div>

        {/* Active Sessions */}
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <h3 className="font-medium text-[var(--text-primary)] mb-2">
            {t('accountSecurity.sessions', 'Sessioni attive')}
          </h3>
          <button
            type="button"
            onClick={handleLogoutAll}
            className="px-4 py-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)]"
          >
            {t('accountSecurity.logoutAll', 'Disconnetti tutti i dispositivi')}
          </button>
        </div>

        {/* Delete Account */}
        <div>
          <h3 className="font-medium text-[var(--error)] mb-2">{t('common.delete')}</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            {t(
              'accountSecurity.deleteAccountDesc',
              'Elimina permanentemente il tuo account e tutti i tuoi contenuti.',
            )}
          </p>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="px-4 py-2 border border-[var(--error)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--error)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)]"
          >
            {t('common.delete')}
          </button>
        </div>
      </div>

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-xl max-w-md w-full border border-[var(--border-subtle)]">
            <h3 className="text-xl font-bold text-[var(--error)] mb-4">{t('common.delete')}</h3>
            <p className="text-[var(--text-secondary)] mb-4">
              {t(
                'accountSecurity.deleteAccountWarning',
                'Questa azione è irreversibile. Tutti i tuoi dati, post e follower verranno eliminati permanentemente.',
              )}
            </p>
            <div className="mb-6">
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                {t('accountSecurity.deleteConfirmation', 'Digita il tuo username per confermare')}
              </label>
              <input
                type="text"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder={currentUser?.username}
                className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] p-2 text-[var(--text-primary)] focus:outline-none focus:border-[var(--error)]"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirm !== currentUser?.username}
                className="px-4 py-2 bg-[var(--error)] text-white rounded-[var(--radius-md)] font-bold hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountSecurity;
