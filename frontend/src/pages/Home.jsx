import React from 'react';
import useCurrentUser from '../hooks/useCurrentUser';
import CreatePost from '../components/Feed/CreatePost';
import PostFeed from '../components/Feed/PostFeed';

const Home = () => {
  const { currentUser } = useCurrentUser();

  return (
    <div className="space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Bacheca</h1>
      </div>
      
      {currentUser && (
        <CreatePost />
      )}

      <PostFeed />
    </div>
  );
};

export default Home;
