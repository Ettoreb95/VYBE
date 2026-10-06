import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { updateProfile, uploadProfileImage } from '../../api/userApi';
import { useToast } from '../ToastProvider';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const EditProfileModal = ({ isOpen, onClose, initialUser, onLocalSave, onUpdated }) => {
  const { addToast } = useToast();
  const { t } = useLanguage();
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && initialUser) {
      setUsername(initialUser.username || '');
      setBio(initialUser.bio || '');
      setPreview(initialUser.profileImage || '');
      setAvatarFile(null);
    }
  }, [isOpen, initialUser]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const onSelectAvatar = (e) => {
    const f = e.target.files?.[0];
    if (f) {
      setAvatarFile(f);
      const url = URL.createObjectURL(f);
      setPreview(url);
    }
  };

  const onSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const isDemoProfile =
        initialUser?._id === 'mock-user-1' ||
        initialUser?._id === 'mock-user-id' ||
        initialUser?.username === 'DemoUser';

      if (isDemoProfile) {
        const nextUser = {
          ...initialUser,
          username: username || initialUser.username,
          bio,
          profileImage: preview || initialUser.profileImage || '',
        };

        try {
          localStorage.setItem('vybe_demo_profile', JSON.stringify(nextUser));
        } catch (_err) {
          void _err;
        }

        onLocalSave?.(nextUser);
        addToast(t('settings.saved'), 'success');
        onClose();
        return;
      }

      if (avatarFile) {
        const fd = new FormData();
        fd.append('profileImage', avatarFile);
        await uploadProfileImage(fd);
      }
      const payload = {};
      if (username && username !== initialUser.username) payload.username = username;
      if (bio !== initialUser.bio) payload.bio = bio;
      if (Object.keys(payload).length > 0) {
        await updateProfile(payload);
      }
      addToast(t('settings.saved'), 'success');
      onUpdated();
      onClose();
    } catch {
      addToast(t('common.error'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="z-[120]" style={{ position: 'fixed', inset: 0, zIndex: 120 }}>
      <button
        type="button"
        aria-label={t('common.cancel') || 'Chiudi'}
        className="h-full w-full bg-black/60 backdrop-blur-sm"
        style={{ position: 'absolute', inset: 0 }}
        onClick={onClose}
      />
      <div
        className="p-4"
        style={{
          position: 'fixed',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-modal-title"
          className="relative z-[121] w-full max-w-lg overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-[var(--shadow-modal)]"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] p-4">
            <h2
              id="edit-profile-modal-title"
              className="text-lg font-bold text-[var(--text-primary)]"
            >
              {t('profile.editProfile') || 'Modifica profilo'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
          <div className="max-h-[calc(100vh-8rem)] overflow-y-auto p-4 space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full overflow-hidden bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                {preview ? (
                  <img src={preview} alt="avatar" className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-[var(--text-secondary)]">
                    U
                  </div>
                )}
              </div>
              <label className="px-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer">
                {t('profile.changeAvatar') || 'Cambia avatar'}
                <input type="file" accept="image/*" onChange={onSelectAvatar} className="hidden" />
              </label>
            </div>

            <div>
              <label className="block text-sm text-[var(--text-secondary)] mb-1">@username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 rounded-[var(--radius-md)] bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                maxLength={24}
              />
            </div>

            <div>
              <label className="block text-sm text-[var(--text-secondary)] mb-1">
                {t('profile.bio') || 'Bio'}
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 rounded-[var(--radius-md)] bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                maxLength={150}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] p-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="px-4 py-2 rounded-[var(--radius-md)] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
            >
              {saving ? '...' : t('common.save') || 'Salva'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default EditProfileModal;

EditProfileModal.propTypes = {
  initialUser: PropTypes.any,
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
  onLocalSave: PropTypes.func,
  onUpdated: PropTypes.func,
};
