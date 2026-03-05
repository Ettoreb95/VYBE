import React, { useEffect, useState } from 'react';
import useCurrentUser from '../hooks/useCurrentUser';
import CreatePost from '../components/Feed/CreatePost';
import PostFeed from '../components/Feed/PostFeed';
import { useDispatch } from 'react-redux';
import { setPosts } from '../redux/postSlice';
import { setCurrentUser } from '../redux/userSlice';
import { useLocation, useNavigate } from 'react-router-dom';

const Home = ({ initialFeedType = 'subscribed_engagement' }) => {
  const { currentUser } = useCurrentUser();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  
  // Get search query from URL
  const searchParams = new URLSearchParams(location.search);
  const searchQuery = searchParams.get('q') || '';
  const [filterText, setFilterText] = useState(searchQuery);

  // Sync URL -> State
  useEffect(() => {
    setFilterText(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    // Check if we are in preview mode or logged in as demo user
    const isDemoUser = currentUser?._id === 'mock-user-1';
    const isPreview = location.pathname === '/preview-home';

    if (isPreview || isDemoUser) {
      // Mock user if needed (only for preview route)
      if (isPreview && !currentUser) {
        dispatch(setCurrentUser({
          _id: 'mock-user-1',
          username: 'PreviewUser',
          profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PreviewUser',
        }));
      }

      // Mock posts
      dispatch(setPosts([
        {
          _id: '1',
          content: 'Benvenuto nella preview di VYBE! Questo è un post simulato per mostrare il layout.',
          author: {
            _id: '2',
            username: 'VYBE Team',
            profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=VYBE'
          },
          createdAt: new Date().toISOString(),
          likes: [],
          comments: [],
          likesCount: 42,
          commentsCount: 5,
          isLikedByMe: false
        },
        {
          _id: '2',
          content: 'Stiamo lavorando duramente per rendere questa piattaforma incredibile. #coding #social',
          author: {
            _id: '3',
            username: 'DevEttore',
            profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Dev'
          },
          createdAt: new Date(Date.now() - 3600000).toISOString(),
          likes: [],
          comments: [],
          likesCount: 128,
          commentsCount: 24,
          isLikedByMe: true
        }
      ]));
    }
  }, [location.pathname, dispatch, currentUser?._id]);

  return (
    <div className="space-y-6">
      {/* Feed Header Removed as per legacy design which has tabs in PostFeed */}
      
      {currentUser && (
        <CreatePost />
      )}

      {/* ThreadFilter removed - handled by Header */}

      <PostFeed 
        initialFeedType={initialFeedType} 
        filterText={filterText}
        onResetFilter={() => {
            setFilterText('');
            navigate(location.pathname, { replace: true });
        }}
      />
    </div>
  );
};

export default Home;
