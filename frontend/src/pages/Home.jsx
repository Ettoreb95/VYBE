import React from 'react';
import useCurrentUser from '../hooks/useCurrentUser';
import CreatePost from '../components/Feed/CreatePost';
import PostFeed from '../components/Feed/PostFeed';

const Home = ({ initialFeedType = 'subscribed_engagement' }) => {
  const { currentUser } = useCurrentUser();

  return (
    <div className="space-y-6">
      {/* Feed Header Removed as per legacy design which has tabs in PostFeed */}
      
      {currentUser && (
        <CreatePost />
      )}

      <PostFeed initialFeedType={initialFeedType} />
    </div>
  );
};

export default Home;
