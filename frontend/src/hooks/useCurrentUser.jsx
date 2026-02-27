import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchCurrentUser } from '../redux/userSlice';

const useCurrentUser = () => {
  const dispatch = useDispatch();
  const { currentUser, loading, error, isInitialized } = useSelector((state) => state.user);

  useEffect(() => {
    // Only fetch if not initialized and not already loading
    if (!isInitialized && !loading && !currentUser) {
        dispatch(fetchCurrentUser());
    }
  }, [dispatch, currentUser, loading, isInitialized]);

  return { currentUser, loading, error, isInitialized };
};

export default useCurrentUser;
