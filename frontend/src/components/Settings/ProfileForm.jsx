import React, { useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { updateUserProfile } from '../../redux/userSlice';
import { checkUsernameAvailability } from '../../api/userApi';
import { debounce } from 'lodash'; // Assume lodash is available or implement simple debounce

// Schema validation
const profileSchema = yup.object().shape({
  name: yup.string().required('Name is required').min(2, 'Name too short'),
  username: yup.string().required('Username is required').min(3, 'Username too short'),
  bio: yup.string().max(160, 'Bio must be less than 160 characters'),
  profession: yup.string(),
  gender: yup.string().oneOf(['Male', 'Female', 'Other', 'Prefer not to say'], 'Invalid gender'),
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
          setError('username', { type: 'manual', message: 'Username taken' });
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

  const onSubmit = (data) => {
    if (!usernameAvailable) return;
    dispatch(updateUserProfile(data));
  };

  const handleUsernameChange = (e) => {
    const value = e.target.value;
    checkAvailability(value);
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">Edit Profile</h2>
      
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Avatar Upload Placeholder - Needs react-dropzone/cropper implementation */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700">Profile Picture</label>
          <div className="mt-1 flex items-center space-x-4">
            <div className="h-16 w-16 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
              {currentUser?.profileImage ? (
                <img src={currentUser.profileImage} alt="Profile" className="h-full w-full object-cover" />
              ) : (
                <span className="text-gray-500 text-2xl">?</span>
              )}
            </div>
            <button type="button" className="px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50">
              Change
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Name</label>
          <input 
            type="text" 
            {...register('name')} 
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
          />
          {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Username</label>
          <div className="relative">
            <input 
              type="text" 
              {...register('username')} 
              onChange={(e) => {
                register('username').onChange(e);
                handleUsernameChange(e);
              }}
              className={`mt-1 block w-full border rounded-md shadow-sm p-2 ${!usernameAvailable ? 'border-red-500' : 'border-gray-300'}`}
            />
            {checkingUsername && <span className="absolute right-3 top-3 text-xs text-gray-400">Checking...</span>}
          </div>
          {errors.username && <p className="text-red-500 text-xs mt-1">{errors.username.message}</p>}
          {!errors.username && !usernameAvailable && <p className="text-red-500 text-xs mt-1">Username is already taken</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Bio</label>
          <textarea 
            {...register('bio')} 
            rows="3"
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
          ></textarea>
          {errors.bio && <p className="text-red-500 text-xs mt-1">{errors.bio.message}</p>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Profession</label>
            <input 
              type="text" 
              {...register('profession')} 
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Gender</label>
            <select 
              {...register('gender')} 
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>
        </div>

        <div className="pt-4">
          <button 
            type="submit" 
            disabled={updateStatus === 'loading'}
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none disabled:opacity-50"
          >
            {updateStatus === 'loading' ? 'Saving...' : 'Save Changes'}
          </button>
          {updateError && <p className="text-red-500 text-sm mt-2 text-center">{typeof updateError === 'string' ? updateError : 'Update failed'}</p>}
          {updateStatus === 'succeeded' && <p className="text-green-500 text-sm mt-2 text-center">Profile updated successfully!</p>}
        </div>
      </form>
    </div>
  );
};

export default ProfileForm;
