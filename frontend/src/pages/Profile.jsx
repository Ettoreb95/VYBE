import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useCurrentUser from '../hooks/useCurrentUser';
import { getUserProfile, followUser, unfollowUser, getFollowers, getFollowing } from '../api/userApi';
import { getAllPosts } from '../api/postApi';
import PostItem from '../components/Feed/PostItem';
import UserListModal from '../components/UserListModal';

const Profile = () => {
  const { currentUser, loading: authLoading } = useCurrentUser();
  const { username } = useParams();
  
  const [profileUser, setProfileUser] = useState(null);
  const [stats, setStats] = useState({ postsCount: 0, followersCount: 0, followingCount: 0 });
  const [isFollowing, setIsFollowing] = useState(false);
  const [userPosts, setUserPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [followLoading, setFollowLoading] = useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalUsers, setModalUsers] = useState([]);
  const [modalLoading, setModalLoading] = useState(false);

  // Determine which user to show
  // If username is present, use it. If not, use currentUser's username.
  const targetUsername = username || (currentUser ? currentUser.username : null);
  const isOwnProfile = currentUser && targetUsername === currentUser.username;

  useEffect(() => {
    const fetchProfileData = async () => {
      if (authLoading) return;
      
      // Mock Data for Demo User
      if (targetUsername === 'DemoUser') {
          setLoading(true);
          setTimeout(() => {
              setProfileUser({
                  _id: 'mock-user-1',
                  username: 'DemoUser',
                  name: 'Utente Demo',
                  bio: 'Questo è un profilo demo per testare l\'interfaccia.',
                  profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DemoUser',
                  coverImage: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?ixlib=rb-1.2.1&auto=format&fit=crop&w=1000&q=80',
                  followers: [],
                  following: [],
                  createdAt: new Date().toISOString()
              });
              setStats({ postsCount: 5, followersCount: 42, followingCount: 12 });
              setIsFollowing(false);
              setUserPosts([
                  {
                      _id: 'demo-post-1',
                      content: 'Benvenuto nel mio profilo demo! Qui puoi vedere come appaiono i post.',
                      author: {
                          _id: 'mock-user-1',
                          username: 'DemoUser',
                          profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DemoUser'
                      },
                      createdAt: new Date().toISOString(),
                      likes: [],
                      comments: [],
                      likesCount: 10,
                      commentsCount: 2,
                      isLikedByMe: false
                  }
              ]);
              setLoading(false);
          }, 500);
          return;
      }

      if (!targetUsername) {
           setLoading(false);
           return;
      }

      setLoading(true);
      setError(null);
      try {
        const data = await getUserProfile(targetUsername);
        setProfileUser(data.user);
        setStats(data.stats);
        setIsFollowing(data.isFollowing);

        // Fetch posts for this user
        const posts = await getAllPosts(targetUsername);
        setUserPosts(posts.posts);
        
        // Update post count from actual posts if mismatch (optional, but good for consistency)
        setStats(prev => ({ ...prev, postsCount: posts.posts.length }));

      } catch (err) {
        console.error("Error fetching profile:", err);
        setError("Impossibile caricare il profilo.");
      } finally {
        setLoading(false);
      }
    };

    fetchProfileData();
  }, [targetUsername, authLoading]);

  const handleFollow = async () => {
      if (!currentUser || followLoading) return;
      
      setFollowLoading(true);
      try {
          if (isFollowing) {
              await unfollowUser(profileUser._id);
              setIsFollowing(false);
              setStats(prev => ({ ...prev, followersCount: prev.followersCount - 1 }));
          } else {
              await followUser(profileUser._id);
              setIsFollowing(true);
              setStats(prev => ({ ...prev, followersCount: prev.followersCount + 1 }));
          }
      } catch (error) {
          console.error("Follow/Unfollow error", error);
          // Ideally show a toast notification
      } finally {
          setFollowLoading(false);
      }
  };

  const handleShowFollowers = async () => {
      setModalTitle('Follower');
      setModalOpen(true);
      setModalLoading(true);
      try {
          const data = await getFollowers(profileUser._id);
          setModalUsers(data.users);
      } catch (error) {
          console.error("Error fetching followers", error);
      } finally {
          setModalLoading(false);
      }
  };
  
  const handleShowFollowing = async () => {
      setModalTitle('Seguiti');
      setModalOpen(true);
      setModalLoading(true);
      try {
          const data = await getFollowing(profileUser._id);
          setModalUsers(data.users);
      } catch (error) {
          console.error("Error fetching following", error);
      } finally {
          setModalLoading(false);
      }
  };

  if (authLoading || (loading && !profileUser)) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--accent)]"></div>
      </div>
    );
  }

  if (error) {
    return (
        <div className="flex justify-center items-center h-screen text-[var(--text-secondary)]">
            {error}
        </div>
    );
  }

  if (!profileUser) {
    return (
      <div className="flex flex-col items-center justify-center h-screen text-[var(--text-secondary)]">
        <p className="mb-4">Profilo non trovato o accesso negato.</p>
        <Link to="/" className="px-4 py-2 bg-[var(--accent)] text-white rounded-[var(--radius-md)] hover:bg-[var(--accent-hover)] transition-colors">
          Torna alla Home
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Profile Header Card */}
      <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] overflow-hidden mb-6 border border-[var(--border-subtle)]">
        {/* Cover Photo Placeholder */}
        <div className="h-32 bg-[var(--bg-elevated)] relative overflow-hidden">
            <div className="absolute inset-0 bg-[var(--accent-soft)] opacity-20"></div>
        </div>
        
        <div className="px-6 pb-6 relative">
          {/* Avatar & Actions Row */}
          <div className="flex justify-between items-end -mt-12 mb-4">
            <div className="relative">
              <div className="h-24 w-24 rounded-full border-4 border-[var(--bg-surface)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
                {profileUser.profileImage ? (
                  <img 
                    src={profileUser.profileImage} 
                    alt={profileUser.username} 
                    className="h-full w-full object-cover" 
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-secondary)] text-3xl font-bold uppercase">
                    {profileUser.username?.[0] || 'U'}
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex space-x-3 mb-1">
              {isOwnProfile ? (
                  <Link 
                    to="/settings" 
                    className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] shadow-sm transition-colors flex items-center gap-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Impostazioni
                  </Link>
              ) : (
                  <button 
                    onClick={handleFollow}
                    disabled={followLoading}
                    className={`px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold shadow-sm transition-colors ${
                        isFollowing 
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)]' 
                        : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
                    }`}
                  >
                      {followLoading ? '...' : (isFollowing ? 'Non seguire più' : 'Segui')}
                  </button>
              )}
            </div>
          </div>

          {/* User Info */}
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{profileUser.name || profileUser.username}</h1>
            <p className="text-[var(--text-secondary)]">@{profileUser.username}</p>
            {profileUser.profession && (
              <p className="text-[var(--accent)] mt-1 font-medium">{profileUser.profession}</p>
            )}
          </div>

          {/* Bio */}
          {profileUser.bio && (
            <div className="mt-4 text-[var(--text-primary)] max-w-2xl">
              <p>{profileUser.bio}</p>
            </div>
          )}

          {/* Stats */}
          <div className="mt-6 flex space-x-8 border-t border-[var(--border-subtle)] pt-4">
            <div className="text-center cursor-pointer hover:bg-[var(--bg-hover)] rounded-[var(--radius-md)] p-2 transition-colors">
              <span className="block text-xl font-bold text-[var(--text-primary)]">{stats.postsCount}</span>
              <span className="text-sm text-[var(--text-secondary)]">Post</span>
            </div>
            <div 
              onClick={handleShowFollowers}
              className="text-center cursor-pointer hover:bg-[var(--bg-hover)] rounded-[var(--radius-md)] p-2 transition-colors"
            >
              <span className="block text-xl font-bold text-[var(--text-primary)]">{stats.followersCount}</span>
              <span className="text-sm text-[var(--text-secondary)]">Follower</span>
            </div>
            <div 
              onClick={handleShowFollowing}
              className="text-center cursor-pointer hover:bg-[var(--bg-hover)] rounded-[var(--radius-md)] p-2 transition-colors"
            >
              <span className="block text-xl font-bold text-[var(--text-primary)]">{stats.followingCount}</span>
              <span className="text-sm text-[var(--text-secondary)]">Seguiti</span>
            </div>
          </div>
        </div>
      </div>

      <UserListModal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title={modalTitle} 
        users={modalUsers} 
        loading={modalLoading} 
      />

      {/* Content Area */}
      <div className="space-y-6">
          <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4">Post Recenti</h2>
          {userPosts.length > 0 ? (
              userPosts.map(post => (
                  <PostItem key={post._id} post={post} />
              ))
          ) : (
            <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8 text-center text-[var(--text-muted)]">
                <p>Nessun post pubblicato ancora.</p>
            </div>
          )}
      </div>
    </div>
  );
};

export default Profile;