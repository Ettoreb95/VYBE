import React, { useState, useCallback, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserProfile, updateProfileImage } from '../../redux/userSlice';
import { checkUsernameAvailability } from '../../api/userApi';
import { debounce } from 'lodash';
import { countries } from '../../data/countries';

// Schema validation
export const profileSchema = yup.object().shape({
  name: yup.string().required('Nome obbligatorio').min(2, 'Nome troppo corto').matches(/^[a-zA-Z\s]+$/, 'Solo lettere e spazi'),
  surname: yup.string().required('Cognome obbligatorio').min(2, 'Cognome troppo corto').matches(/^[a-zA-Z\s]+$/, 'Solo lettere e spazi'),
  age: yup.number().typeError('Età deve essere un numero').required('Età obbligatoria').min(16, 'Devi avere almeno 16 anni').max(120, 'Età non valida').integer('Età deve essere un numero intero'),
  country: yup.string().required('Nazione obbligatoria').length(2, 'Codice nazione non valido'),
  sex: yup.string().required('Sesso obbligatorio').oneOf(['M', 'F', 'O'], 'Sesso non valido'),
  username: yup.string().required('Username obbligatorio').min(3, 'Username troppo corto'),
  bio: yup.string().max(160, 'Bio massimo 160 caratteri'),
  profession: yup.string(),
  // Legacy or optional
  gender: yup.string()
});

const ProfileForm = () => {
  const dispatch = useDispatch();
  const { currentUser, updateStatus, updateError } = useSelector((state) => state.user);
  const [usernameAvailable, setUsernameAvailable] = useState(true);
  const [checkingUsername, setCheckingUsername] = useState(false);

  const { register, handleSubmit, formState: { errors }, watch, setError, clearErrors } = useForm({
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
    }
  });

  const checkAvailability = useCallback(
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
          setError('username', { type: 'manual', message: 'Username già in uso' });
        } else {
          clearErrors('username');
        }
      } catch (error) {
        console.error("Error checking username:", error);
      } finally {
        setCheckingUsername(false);
      }
    }, 500),
    [currentUser, setError, clearErrors]
  );

  const fileInputRef = useRef(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file type and size
      const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        alert('Formato non valido. Usa JPG, PNG, GIF o WEBP.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) { // 5MB
        alert('File troppo grande. Massimo 5MB.');
        return;
      }

      setUploadingImage(true);
      try {
        const formData = new FormData();
        formData.append('profileImage', file);
        await dispatch(updateProfileImage(formData)).unwrap();
      } catch (error) {
        console.error("Error uploading image:", error);
        alert('Errore durante il caricamento dell\'immagine.');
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
    checkAvailability(value);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4">Modifica Profilo</h2>
      
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Avatar Upload Placeholder */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-[var(--text-secondary)]">Foto Profilo</label>
          <div className="mt-1 flex items-center space-x-4">
            <div className="h-16 w-16 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center overflow-hidden relative">
              {currentUser?.profileImage ? (
                <img src={currentUser.profileImage} alt="Profile" className="h-full w-full object-cover" />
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
              {uploadingImage ? 'Caricamento...' : 'Cambia'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">Nome</label>
              <input 
                type="text" 
                {...register('name')} 
                className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.name ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
              />
              {errors.name && <p className="text-[var(--error)] text-xs mt-1">{errors.name.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">Cognome</label>
              <input 
                type="text" 
                {...register('surname')} 
                className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.surname ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
              />
              {errors.surname && <p className="text-[var(--error)] text-xs mt-1">{errors.surname.message}</p>}
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">Età</label>
              <input 
                type="number" 
                {...register('age')} 
                className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.age ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
              />
              {errors.age && <p className="text-[var(--error)] text-xs mt-1">{errors.age.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">Sesso</label>
              <select 
                {...register('sex')} 
                className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.sex ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
              >
                <option value="">Seleziona</option>
                <option value="M">Maschile</option>
                <option value="F">Femminile</option>
                <option value="O">Altro</option>
              </select>
              {errors.sex && <p className="text-[var(--error)] text-xs mt-1">{errors.sex.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)]">Nazione</label>
              <select 
                {...register('country')} 
                className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.country ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all`}
              >
                <option value="">Seleziona</option>
                {countries.map((c) => (
                    <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
              {errors.country && <p className="text-[var(--error)] text-xs mt-1">{errors.country.message}</p>}
            </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-secondary)]">Username</label>
          <div className="relative">
            <input 
              type="text" 
              {...register('username')} 
              onChange={(e) => {
                register('username').onChange(e);
                handleUsernameChange(e);
              }}
              className={`mt-1 block w-full bg-[var(--bg-elevated)] border rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] transition-all ${!usernameAvailable || errors.username ? 'border-[var(--error)] focus:border-[var(--error)]' : 'border-[var(--border-subtle)] focus:border-[var(--accent)]'}`}
            />
            {checkingUsername && <span className="absolute right-3 top-3 text-xs text-[var(--text-muted)]">Verifica...</span>}
          </div>
          {errors.username && <p className="text-[var(--error)] text-xs mt-1">{errors.username.message}</p>}
          {!errors.username && !usernameAvailable && <p className="text-[var(--error)] text-xs mt-1">Username già in uso</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-secondary)]">Bio</label>
          <textarea 
            {...register('bio')} 
            rows="3"
            className={`mt-1 block w-full bg-[var(--bg-elevated)] border ${errors.bio ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all resize-none`}
          ></textarea>
          {errors.bio && <p className="text-[var(--error)] text-xs mt-1">{errors.bio.message}</p>}
        </div>

        <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)]">Professione</label>
            <input 
              type="text" 
              {...register('profession')} 
              className="mt-1 block w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-sm p-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] transition-all"
            />
        </div>

        <div className="pt-4">
          <button 
            type="submit" 
            disabled={updateStatus === 'loading'}
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-[var(--radius-md)] shadow-[var(--shadow-sm)] text-sm font-bold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] disabled:opacity-50 transition-all"
          >
            {updateStatus === 'loading' ? 'Salvataggio...' : 'Salva Modifiche'}
          </button>
          {updateError && <p className="text-[var(--error)] text-sm mt-2 text-center">{typeof updateError === 'string' ? updateError : 'Aggiornamento fallito'}</p>}
          {updateStatus === 'succeeded' && <p className="text-[var(--success)] text-sm mt-2 text-center">Profilo aggiornato con successo!</p>}
        </div>
      </form>
    </div>
  );
};

export default ProfileForm;
