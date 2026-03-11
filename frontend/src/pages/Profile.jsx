import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import useCurrentUser from '../hooks/useCurrentUser';
import { getUserProfile, followUser, unfollowUser, getFollowers, getFollowing } from '../api/userApi';
import { getAllPosts } from '../api/postApi';
import UserListModal from '../components/UserListModal';
import { useToast } from '../components/ToastProvider';
import { useLanguage } from '../contexts/LanguageContext';
import {
  ProfileHeader,
  ProfileTabs,
  ProfilePostsTab,
  ProfileMediaTab,
  ProfileLikesTab,
  ProfileSkeleton,
  ProfileThreadsTab
} from '../components/Profile';
import EditProfileModal from '../components/Profile/EditProfileModal';
import { blockUser as apiBlockUser } from '../api/userApi';

const Profile = () => {
  const { t } = useLanguage();
  const { currentUser, loading: authLoading } = useCurrentUser();
  const { username } = useParams();
  const { addToast } = useToast();
  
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

  // Tab State
  const [activeTab, setActiveTab] = useState('posts');

  // Determine which user to show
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
                  profileImage: null,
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
                          profileImage: null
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
        
        // Update post count from actual posts
        setStats(prev => ({ ...prev, postsCount: posts.posts.length }));

      } catch (err) {
        console.error("Error fetching profile:", err);
        setError(t('profile.loadError'));
      } finally {
        setLoading(false);
      }
    };

    fetchProfileData();
  }, [targetUsername, authLoading, t]);

  const handleFollow = async () => {
      if (!currentUser || followLoading) return;
      
      setFollowLoading(true);
      try {
          if (isFollowing) {
              await unfollowUser(profileUser._id);
              setIsFollowing(false);
              setStats(prev => ({ ...prev, followersCount: prev.followersCount - 1 }));
              addToast(t('profile.unfollowed', { username: profileUser.username }), 'success');
          } else {
              await followUser(profileUser._id);
              setIsFollowing(true);
              setStats(prev => ({ ...prev, followersCount: prev.followersCount + 1 }));
              addToast(t('profile.followed', { username: profileUser.username }), 'success');
          }
      } catch (error) {
          console.error("Follow/Unfollow error", error);
          addToast(t('common.error'), 'error');
      } finally {
          setFollowLoading(false);
      }
  };

  const [editOpen, setEditOpen] = useState(false);
  const handleEditUpdated = async () => {
    try {
      const data = await getUserProfile(targetUsername);
      setProfileUser(data.user);
    } catch (_err) {
      void _err;
    }
  };

  const handleBlock = async (targetId) => {
    try {
      await apiBlockUser(targetId);
      addToast(t('profile.userBlocked') || 'Utente bloccato', 'success');
    } catch (_err) {
      void _err;
      addToast(t('common.error'), 'error');
    }
  };

  const handleShowFollowers = async () => {
      setModalTitle(t('profile.followers'));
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
      setModalTitle(t('profile.following'));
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

  const handleShowPosts = () => {
    // Optional: could open a modal with post stats or similar
    // For now, we just switch to the posts tab
    setActiveTab('posts');
  };

  if (authLoading || (loading && !profileUser)) {
    return <ProfileSkeleton />;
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
        <p className="mb-4">{t('profile.notFound')}</p>
        <Link to="/" className="px-4 py-2 bg-[var(--accent)] text-white rounded-[var(--radius-md)] hover:bg-[var(--accent-hover)] transition-colors">
          {t('common.backHome')}
        </Link>
      </div>
    );
  }

  const isPrivate = profileUser?.privacySettings?.accountVisibility === 'Private' && !isOwnProfile && !isFollowing;
  const threadsCount = userPosts.filter(p => Array.isArray(p.targetThreads) && p.targetThreads.length > 0).length;
  const mediaCount = userPosts.filter(p => (p.mediaType === 'image' || p.mediaType === 'video') && p.mediaUrl).length;
  const likedPosts = [];

  return (
    <div className="space-y-6">
      <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] overflow-hidden border border-[var(--border-subtle)]">
        <ProfileHeader 
          profileUser={profileUser}
          stats={stats}
          isOwnProfile={isOwnProfile}
          isFollowing={isFollowing}
          followLoading={followLoading}
          onFollow={handleFollow}
          onShowFollowers={handleShowFollowers}
          onShowFollowing={handleShowFollowing}
          onShowPosts={handleShowPosts}
          onEditProfile={() => setEditOpen(true)}
          onBlock={handleBlock}
        />
      </div>

      {!isPrivate && (
        <>
          <ProfileTabs 
            activeTab={activeTab} 
            onTabChange={setActiveTab} 
            tabCounts={{ 
              posts: userPosts.length, 
              threads: threadsCount,
              likes: likedPosts.length,
              media: mediaCount
            }} 
          />

          {activeTab === 'posts' && <ProfilePostsTab posts={userPosts} isOwnProfile={isOwnProfile} />}
          {activeTab === 'threads' && <ProfileThreadsTab posts={userPosts} />}
          {activeTab === 'likes' && <ProfileLikesTab likedPosts={likedPosts} />}
          {activeTab === 'media' && <ProfileMediaTab posts={userPosts} />}
        </>
      )}

      {isPrivate && (
        <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8 text-center">
          <p className="text-[var(--text-primary)] font-semibold">Profilo privato</p>
          <p className="text-[var(--text-secondary)] mt-1">Segui @{profileUser.username} per vedere i contenuti.</p>
        </div>
      )}

      <UserListModal 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title={modalTitle} 
        users={modalUsers} 
        loading={modalLoading} 
      />

      <EditProfileModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        initialUser={profileUser}
        onUpdated={handleEditUpdated}
      />
    </div>
  );
};

export default Profile;
