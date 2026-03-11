import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserProfile, updateProfileImage } from '../../redux/userSlice';
import { checkUsernameAvailability } from '../../api/userApi';
import { debounce } from 'lodash';
import { countries } from '../../data/countries';
import { useLanguage } from '../../contexts/LanguageContext';

const ProfileForm = () => {
  const dispatch = useDispatch();
  const { currentUser, updateStatus, updateError } = useSelector((state) => state.user);
  const [usernameAvailable, setUsernameAvailable] = useState(true);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const { t } = useLanguage();

  const profileSchema = useMemo(
    () =>
      yup.object().shape({
        name: yup
          .string()
          .required(t('profileForm.validation.nameRequired', 'Nome obbligatorio'))
          .min(2, t('profileForm.validation.nameMin', 'Nome troppo corto'))
          .matches(
            /^[a-zA-Z\s]+$/,
            t('profileForm.validation.lettersOnly', 'Solo lettere e spazi'),
          ),
        surname: yup
          .string()
          .required(t('profileForm.validation.surnameRequired', 'Cognome obbligatorio'))
          .min(2, t('profileForm.validation.surnameMin', 'Cognome troppo corto'))
          .matches(
            /^[a-zA-Z\s]+$/,
            t('profileForm.validation.lettersOnly', 'Solo lettere e spazi'),
          ),
        age: yup
          .number()
          .typeError(t('profileForm.validation.ageNumber', 'Età deve essere un numero'))
          .required(t('profileForm.validation.ageRequired', 'Età obbligatoria'))
          .min(16, t('profileForm.validation.ageMin', 'Devi avere almeno 16 anni'))
          .max(120, t('profileForm.validation.ageMax', 'Età non valida'))
          .integer(t('profileForm.validation.ageInteger', 'Età deve essere un numero intero')),
        country: yup
          .string()
          .required(t('profileForm.validation.countryRequired', 'Nazione obbligatoria'))
          .length(2, t('profileForm.validation.countryInvalid', 'Codice nazione non valido')),
        sex: yup
          .string()
          .required(t('profileForm.validation.sexRequired', 'Sesso obbligatorio'))
          .oneOf(['M', 'F', 'O'], t('profileForm.validation.sexInvalid', 'Sesso non valido')),
        username: yup
          .string()
          .required(t('profileForm.validation.usernameRequired', 'Username obbligatorio'))
          .min(3, t('profileForm.validation.usernameMin', 'Username troppo corto')),
        bio: yup.string().max(160, t('profileForm.validation.bioMax', 'Bio massimo 160 caratteri')),
        profession: yup.string(),
        // Legacy or optional
        gender: yup.string(),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
    clearErrors,
  } = useForm({
    resolver: yupResolver(profileSchema),
    defaultValues: {
      name: currentUser?.name || '',
      surname: currentUser?.surname || '',
      age: currentUser?.age || '',
      country: currentUser?.country || '',
      sex: currentUser?.sex || '',
      username: currentUser?.username || '',
      bio: currentUser?.bio || '',
      profession: currentUser?.profession || '',
      gender: currentUser?.gender || 'Prefer not to say',
    },
  });

  const checkAvailabilityDebounced = useMemo(
    () =>
      debounce(async (username) => {
        if (!username || username === currentUser?.username) {
          setUsernameAvailable(true);
          return;
        }
        setCheckingUsername(true);
        try {
          const result = await checkUsernameAvailability(username);
          setUsernameAvailable(result.available);
          if (!result.available) {
            setError('username', {
              type: 'manual',
              message: t('profileForm.validation.usernameTaken', 'Username già in uso'),
            });
          } else {
            clearErrors('username');
          }
        } catch (error) {
          console.error('Error checking username:', error);
        } finally {
          setCheckingUsername(false);
        }
      }, 500),
    [currentUser?.username, setError, clearErrors, t],
  );

  useEffect(() => {
    return () => {
      checkAvailabilityDebounced.cancel && checkAvailabilityDebounced.cancel();
    };
  }, [checkAvailabilityDebounced]);

  const fileInputRef = useRef(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file type and size
      const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        alert(t('profileForm.invalidFormat', 'Formato non valido. Usa JPG, PNG, GIF o WEBP.'));
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        // 5MB
        alert(t('profileForm.fileTooLarge', 'File troppo grande. Massimo 5MB.'));
        return;
      }

      setUploadingImage(true);
      try {
        const formData = new FormData();
        formData.append('profileImage', file);
        await dispatch(updateProfileImage(formData)).unwrap();
      } catch (error) {
        console.error('Error uploading image:', error);
        alert(t('common.error'));
      } finally {
        setUploadingImage(false);
        // Reset input value to allow re-selecting same file
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const onSubmit = (data) => {
    if (!usernameAvailable) return;
    dispatch(updateUserProfile(data));
  };

  const handleUsernameChange = (e) => {
    const value = e.target.value;
    checkAvailabilityDebounced(value);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4">
        {t('profile.editProfile')}
      </h2>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Avatar Upload Placeholder */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-[var(--text-secondary)]">
            {t('profileForm.profilePhoto', 'Foto Profilo')}
          </label>
          <div className="mt-1 flex items-center space-x-4">
            <div className="h-16 w-16 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center overflow-hidden relative">
              {currentUser?.profileImage ? (
                <img
                  src={currentUser.profileImage}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-[var(--text-muted)] text-2xl font-bold">?</span>
              )}
              {uploadingImage && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              className="hidden"
              accept="image/jpeg,image/png,image/gif,image/webp"
            />
            <button
              type="button"
              onClick={handleUploadClick}
              disabled={uploadingImage}
              className="px-3 py-2 border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-50"
            >
              {uploadingImage ? t('common.loading') : t('common.edit')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)]">
              {t('profileForm.name', 'Nome')}
            </label>
            <input
              type="text"
              {...register('name')}
              className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.name ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
            />
            {errors.name && (
              <p className="text-[var(--error)] text-xs mt-1">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)]">
              {t('profileForm.surname', 'Cognome')}
            </label>
            <input
              type="text"
              {...register('surname')}
              className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.surname ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
            />
            {errors.surname && (
              <p className="text-[var(--error)] text-xs mt-1">{errors.surname.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)]">
              {t('profileForm.age', 'Età')}
            </label>
            <input
              type="number"
              {...register('age')}
              className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.age ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
            />
            {errors.age && <p className="text-[var(--error)] text-xs mt-1">{errors.age.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)]">
              {t('profileForm.sex', 'Sesso')}
            </label>
            <select
              {...register('sex')}
              className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.sex ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
            >
              <option value="">{t('profileForm.select', 'Seleziona')}</option>
              <option value="M">{t('profileForm.male', 'Maschile')}</option>
              <option value="F">{t('profileForm.female', 'Femminile')}</option>
              <option value="O">{t('profileForm.other', 'Altro')}</option>
            </select>
            {errors.sex && <p className="text-[var(--error)] text-xs mt-1">{errors.sex.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)]">
              {t('profileForm.country', 'Nazione')}
            </label>
            <select
              {...register('country')}
              className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.country ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
            >
              <option value="">{t('profileForm.select', 'Seleziona')}</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.country && (
              <p className="text-[var(--error)] text-xs mt-1">{errors.country.message}</p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-secondary)]">
            {t('auth.username')}
          </label>
          <div className="relative">
            <input
              type="text"
              {...register('username')}
              onChange={(e) => {
                register('username').onChange(e);
                handleUsernameChange(e);
              }}
              className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.username ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
            />
            {checkingUsername && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="w-4 h-4 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
          </div>
          {errors.username && (
            <p className="text-[var(--error)] text-xs mt-1">{errors.username.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-secondary)]">
            {t('profile.bio')}
          </label>
          <textarea
            {...register('bio')}
            rows="3"
            className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.bio ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
          ></textarea>
          {errors.bio && <p className="text-[var(--error)] text-xs mt-1">{errors.bio.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-secondary)]">
            {t('profileForm.profession', 'Professione')}
          </label>
          <input
            type="text"
            {...register('profession')}
            className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.profession ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
          />
        </div>

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={updateStatus === 'loading' || !usernameAvailable || checkingUsername}
            className="px-6 py-2 bg-[var(--accent)] text-white font-bold rounded-[var(--radius-md)] hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent)] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[var(--shadow-md)]"
          >
            {updateStatus === 'loading' ? t('common.loading') : t('common.save')}
          </button>
        </div>

        {updateStatus === 'succeeded' && (
          <p className="text-[var(--success)] text-sm text-center">{t('common.success')}</p>
        )}
        {updateError && (
          <p className="text-[var(--error)] text-sm text-center">
            {updateError.message || t('common.error')}
          </p>
        )}
      </form>
    </div>
  );
};

export default ProfileForm;
