import React, { useEffect, useState } from 'react';
import { updateProfile, uploadProfileImage } from '../../api/userApi';
import { useToast } from '../ToastProvider';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const EditProfileModal = ({ isOpen, onClose, initialUser, onUpdated }) => {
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
      <div className="relative bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] shadow-[var(--shadow-modal)] w-full max-w-lg overflow-hidden border border-[var(--border-subtle)]">
        <div className="flex items-center justify-between p-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {t('profile.editProfile') || 'Modifica profilo'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-full"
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
        <div className="p-4 space-y-4">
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
        <div className="flex justify-end gap-2 p-4 border-t border-[var(--border-subtle)]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={onSave}
            disabled={saving}
            className="px-4 py-2 rounded-[var(--radius-md)] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
          >
            {saving ? '...' : t('common.save') || 'Salva'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditProfileModal;

EditProfileModal.propTypes = {
  initialUser: PropTypes.any,
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
  onUpdated: PropTypes.func,
};
