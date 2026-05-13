import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchCurrentUser } from '../redux/userSlice';
import { applyFontSize } from '../utils/fontSize';
import { applyAccentColor } from '../utils/accentColor';
import { applyReduceMotion } from '../utils/reduceMotion';

const useCurrentUser = () => {
  const dispatch = useDispatch();
  const { currentUser, loading, error, isInitialized } = useSelector((state) => state.user);

  useEffect(() => {
    // Only fetch if not initialized and not already loading
    if (!isInitialized && !loading && !currentUser) {
      dispatch(fetchCurrentUser());
    }
  }, [dispatch, currentUser, loading, isInitialized]);

  useEffect(() => {
    applyFontSize(currentUser?.uiPrefs?.fontSize || 'medium');
  }, [currentUser?.uiPrefs?.fontSize]);

  useEffect(() => {
    applyAccentColor(currentUser?.uiPrefs?.accentColor || '#6366f1');
  }, [currentUser?.uiPrefs?.accentColor]);

  useEffect(() => {
    applyReduceMotion(Boolean(currentUser?.uiPrefs?.reduceMotion));
  }, [currentUser?.uiPrefs?.reduceMotion]);

  return { currentUser, loading, error, isInitialized };
};

export default useCurrentUser;
