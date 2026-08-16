import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { changePassword, deleteAccount, logoutAllDevices } from '../../redux/userSlice';
import { useToast } from '../../components/ToastProvider';
import { useLanguage } from '../../contexts/LanguageContext';
import TwoFactorSetup from './TwoFactorSetup';
import {
  getSecurityQuestionsStatus,
  setSecurityQuestions as setSecurityQuestionsApi,
  disableSecurityQuestions as disableSecurityQuestionsApi,
} from '../../api/userApi';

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

  const questionOptions = useMemo(
    () => [
      { id: 'birth_city', label: 'In quale città sei nato?' },
      { id: 'first_pet', label: 'Nome del tuo primo animale domestico?' },
      { id: 'first_school', label: 'Nome della tua prima scuola?' },
      { id: 'favorite_teacher', label: 'Nome del tuo insegnante preferito?' },
      { id: 'childhood_nickname', label: 'Qual era il tuo soprannome da bambino?' },
      { id: 'first_job', label: 'Qual è stato il tuo primo lavoro?' },
    ],
    [],
  );

  const [sqLoading, setSqLoading] = useState(false);
  const [sqEnabled, setSqEnabled] = useState(false);
  const [sqCount, setSqCount] = useState(0);
  const [sqPassword, setSqPassword] = useState('');
  const [sqQ1, setSqQ1] = useState('birth_city');
  const [sqA1, setSqA1] = useState('');
  const [sqQ2, setSqQ2] = useState('first_pet');
  const [sqA2, setSqA2] = useState('');

  const loadSqStatus = useCallback(async () => {
    try {
      setSqLoading(true);
      const res = await getSecurityQuestionsStatus();
      const enabled = Boolean(res?.data?.enabled);
      const count = Number(res?.data?.questionsCount || 0);
      setSqEnabled(enabled);
      setSqCount(count);
    } catch (_err) {
      void _err;
    } finally {
      setSqLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser?._id) {
      loadSqStatus();
    }
  }, [currentUser?._id, loadSqStatus]);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      addToast(t('accountSecurity.passwordMismatch'), 'error');
      return;
    }
    if (newPassword.length < 8) {
      addToast(t('accountSecurity.passwordLength'), 'error');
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

  const handleSetSecurityQuestions = async (e) => {
    e.preventDefault();
    const currentPasswordValue = String(sqPassword || '');
    if (!currentPasswordValue) {
      addToast(t('accountSecurity.currentPassword') || 'Password attuale obbligatoria', 'error');
      return;
    }
    if (!sqA1.trim() || !sqA2.trim()) {
      addToast('Inserisci le risposte', 'error');
      return;
    }
    if (sqQ1 === sqQ2) {
      addToast('Seleziona due domande diverse', 'error');
      return;
    }
    try {
      setSqLoading(true);
      await setSecurityQuestionsApi({
        currentPassword: currentPasswordValue,
        questions: [
          { questionId: sqQ1, answer: sqA1 },
          { questionId: sqQ2, answer: sqA2 },
        ],
      });
      addToast(t('common.success'), 'success');
      setSqPassword('');
      setSqA1('');
      setSqA2('');
      await loadSqStatus();
    } catch (err) {
      addToast(err?.response?.data?.message || err.message || t('common.error'), 'error');
    } finally {
      setSqLoading(false);
    }
  };

  const handleDisableSecurityQuestions = async () => {
    const currentPasswordValue = String(sqPassword || '');
    if (!currentPasswordValue) {
      addToast(t('accountSecurity.currentPassword') || 'Password attuale obbligatoria', 'error');
      return;
    }
    try {
      setSqLoading(true);
      await disableSecurityQuestionsApi({ currentPassword: currentPasswordValue });
      addToast(t('common.success'), 'success');
      setSqPassword('');
      setSqA1('');
      setSqA2('');
      await loadSqStatus();
    } catch (err) {
      addToast(err?.response?.data?.message || err.message || t('common.error'), 'error');
    } finally {
      setSqLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold mb-2 text-[var(--text-primary)]">
          {t('settings.tabs.account')}
        </h2>
        <p className="text-[var(--text-secondary)] mb-6">{t('accountSecurity.subtitle')}</p>
      </div>

      <div className="space-y-6">
        {/* Change Password */}
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <h3 className="font-medium text-[var(--text-primary)] mb-4">
            {t('accountSecurity.changePassword')}
          </h3>
          <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">
                {t('accountSecurity.currentPassword')}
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
                {t('accountSecurity.newPassword')}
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
                {t('accountSecurity.confirmPassword')}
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

        <div className="border-b border-[var(--border-subtle)] pb-6">
          <h3 className="font-medium text-[var(--text-primary)] mb-2">Recupero account</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            Configura domande di sicurezza per recuperare l&apos;accesso senza email.
          </p>
          <div className="text-xs text-[var(--text-secondary)] mb-4">
            Stato: {sqLoading ? '…' : sqEnabled ? `Attivo (${sqCount})` : 'Non configurato'}
          </div>
          <form onSubmit={handleSetSecurityQuestions} className="space-y-4 max-w-md" noValidate>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">
                Password attuale
              </label>
              <input
                type="password"
                value={sqPassword}
                onChange={(e) => setSqPassword(e.target.value)}
                className="mt-1 block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-[var(--text-secondary)]">
                Domanda 1
              </label>
              <select
                value={sqQ1}
                onChange={(e) => setSqQ1(e.target.value)}
                className="block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
              >
                {questionOptions.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={sqA1}
                onChange={(e) => setSqA1(e.target.value)}
                className="block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
                placeholder={t('accountSecurity.securityQuestions.answerPlaceholder')}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-[var(--text-secondary)]">
                Domanda 2
              </label>
              <select
                value={sqQ2}
                onChange={(e) => setSqQ2(e.target.value)}
                className="block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
              >
                {questionOptions.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={sqA2}
                onChange={(e) => setSqA2(e.target.value)}
                className="block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
                placeholder={t('accountSecurity.securityQuestions.answerPlaceholder')}
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={sqLoading}
                className="px-4 py-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)] disabled:opacity-50"
              >
                Salva
              </button>
              <button
                type="button"
                disabled={sqLoading || !sqEnabled}
                onClick={handleDisableSecurityQuestions}
                className="px-4 py-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)] disabled:opacity-50"
              >
                Disattiva
              </button>
            </div>
          </form>
        </div>

        {/* Active Sessions */}
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <h3 className="font-medium text-[var(--text-primary)] mb-2">
            {t('accountSecurity.sessions')}
          </h3>
          <button
            type="button"
            onClick={handleLogoutAll}
            className="px-4 py-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-all shadow-[var(--shadow-sm)]"
          >
            {t('accountSecurity.logoutAll')}
          </button>
        </div>

        {/* Delete Account */}
        <div>
          <h3 className="font-medium text-[var(--error)] mb-2">{t('common.delete')}</h3>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            {t('accountSecurity.deleteAccountDesc')}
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
              {t('accountSecurity.deleteAccountWarning')}
            </p>
            <div className="mb-6">
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                {t('accountSecurity.deleteConfirmation')}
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
