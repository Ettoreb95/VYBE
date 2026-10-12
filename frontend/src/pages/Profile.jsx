import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import useCurrentUser from '../hooks/useCurrentUser';
import {
  getUserProfile,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
} from '../api/userApi';
import { getAllPosts, getSharedPosts, getCommentedPosts } from '../api/postApi';
import UserListModal from '../components/UserListModal';
import { useToast } from '../components/ToastProvider';
import { useLanguage } from '../contexts/LanguageContext';
import {
  ProfileHeader,
  ProfileTabs,
  ProfilePostsTab,
  ProfileLikesTab,
  ProfileSkeleton,
} from '../components/Profile';
import EditProfileModal from '../components/Profile/EditProfileModal';
import { blockUser as apiBlockUser } from '../api/userApi';
import { setCurrentUser } from '../redux/userSlice';

const DEMO_MEDIA_URL =
  'https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=minimal%20editorial%20portrait%20for%20a%20premium%20social%20network%20post%2C%20soft%20glassmorphism%20layers%2C%20warm%20bronze%20and%20neutral%20stone%20palette%2C%20clean%20studio%20lighting%2C%20realistic%20lifestyle%20composition&image_size=square_hd';

const getDemoProfileUser = (storedDemoProfile = {}) => {
  const resolvedUsername = storedDemoProfile?.username || 'DemoUser';
  const resolvedName =
    storedDemoProfile?.name && storedDemoProfile.name !== 'Utente Demo'
      ? storedDemoProfile.name
      : resolvedUsername !== 'DemoUser'
        ? resolvedUsername
        : 'Utente Demo';

  return {
    _id: 'mock-user-1',
    username: resolvedUsername,
    name: resolvedName,
    bio: storedDemoProfile?.bio || "Questo è un profilo demo per testare l'interfaccia.",
    profileImage: storedDemoProfile?.profileImage || null,
    coverImage:
      'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?ixlib=rb-1.2.1&auto=format&fit=crop&w=1000&q=80',
    followers: [],
    following: [],
    createdAt: new Date().toISOString(),
  };
};

const buildDemoProfilePosts = (demoProfileUser = getDemoProfileUser()) => {
  const baseAuthor = {
    _id: 'mock-user-1',
    username: demoProfileUser.username,
    profileImage: demoProfileUser.profileImage,
  };

  return [
    {
      _id: 'demo-post-1',
      title: 'Primo check-in su VYBE',
      content: 'Benvenuto nel mio profilo demo! Qui puoi vedere come appaiono i post.',
      author: baseAuthor,
      createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
      likes: [],
      comments: [],
      likesCount: 10,
      commentsCount: 2,
      isLikedByMe: false,
      topic: 'general',
    },
    {
      _id: 'demo-post-2',
      title: 'Thread sul design system',
      content: 'Sto raccogliendo idee e decisioni rapide per il prossimo thread di prodotto.',
      author: baseAuthor,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
      likes: [],
      comments: [],
      likesCount: 18,
      commentsCount: 4,
      isLikedByMe: false,
      targetThreads: ['demo-thread-design'],
      topic: 'design',
    },
    {
      _id: 'demo-post-3',
      title: 'Moodboard visivo',
      content:
        'Una reference visiva per il feed con materiali morbidi, simmetria e contrasto controllato.',
      author: baseAuthor,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 9).toISOString(),
      likes: [],
      comments: [],
      likesCount: 24,
      commentsCount: 6,
      isLikedByMe: false,
      mediaType: 'image',
      mediaUrl: DEMO_MEDIA_URL,
      topic: 'visual',
    },
    {
      _id: 'demo-post-4',
      title: 'Post apprezzato',
      content:
        'Questo contenuto rappresenta un elemento presente anche nella tab dei like del profilo demo.',
      author: baseAuthor,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 15).toISOString(),
      likes: ['mock-user-1'],
      comments: [],
      likesCount: 33,
      commentsCount: 5,
      isLikedByMe: false,
      likedByProfile: true,
      topic: 'product',
    },
    {
      _id: 'demo-post-5',
      title: 'Thread con allegato',
      content:
        'Un esempio che alimenta sia la vista thread sia la vista media, cosi i badge restano allineati.',
      author: baseAuthor,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
      likes: [],
      comments: [],
      likesCount: 12,
      commentsCount: 1,
      isLikedByMe: false,
      targetThreads: ['demo-thread-media'],
      mediaType: 'image',
      mediaUrl: DEMO_MEDIA_URL,
      topic: 'workflow',
    },
  ];
};

const isPostLikedByProfile = (post, profileUserId) => {
  if (!post || !profileUserId) return false;
  if (post.likedByProfile) return true;
  if (!Array.isArray(post.likes)) return false;

  return post.likes.some((like) => {
    const likeUserId = typeof like === 'object' ? like?._id : like;
    return String(likeUserId) === String(profileUserId);
  });
};

const hasCommentByProfile = (post, profileUser) => {
  if (!post || !profileUser || !Array.isArray(post.comments)) return false;

  return post.comments.some((comment) => {
    const author = comment?.author;
    const authorId = typeof author === 'object' ? author?._id : author;
    const authorUsername = typeof author === 'object' ? author?.username : null;

    return (
      (authorId && String(authorId) === String(profileUser._id)) ||
      (authorUsername && String(authorUsername) === String(profileUser.username))
    );
  });
};

const getStoredDemoProfile = () => {
  try {
    const raw = localStorage.getItem('vybe_demo_profile');
    return raw ? JSON.parse(raw) : null;
  } catch (_err) {
    void _err;
    return null;
  }
};

const isDemoProfileTarget = ({ targetUsername, currentUser }) => {
  const storedDemoProfile = getStoredDemoProfile();
  const storedUsername = storedDemoProfile?.username;
  const currentUsername = currentUser?.username;
  const currentUserId = currentUser?._id;
  const isDemoSession =
    currentUserId === 'mock-user-id' ||
    currentUserId === 'mock-user-1' ||
    currentUsername === 'DemoUser' ||
    currentUsername === storedUsername;

  return {
    isDemoProfile:
      targetUsername === 'DemoUser' ||
      (storedUsername && targetUsername === storedUsername) ||
      (!targetUsername && isDemoSession) ||
      (isDemoSession && targetUsername === currentUsername),
    storedDemoProfile,
  };
};

const Profile = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentUser, loading: authLoading } = useCurrentUser();
  const { username } = useParams();
  const { addToast } = useToast();

  const [profileUser, setProfileUser] = useState(null);
  const [stats, setStats] = useState({ postsCount: 0, followersCount: 0, followingCount: 0 });
  const [isFollowing, setIsFollowing] = useState(false);
  const [userPosts, setUserPosts] = useState([]);
  const [sharedPosts, setSharedPosts] = useState([]);
  const [sharedLoaded, setSharedLoaded] = useState(false);
  const [commentedPostsFetched, setCommentedPostsFetched] = useState([]);
  const [commentedLoaded, setCommentedLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [followLoading, setFollowLoading] = useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalUsers, setModalUsers] = useState([]);
  const [modalLoading, setModalLoading] = useState(false);

  // Tab State
  const [activeTab, setActiveTab] = useState('published');

  // Determine which user to show
  const targetUsername = username || (currentUser ? currentUser.username : null);
  const { isDemoProfile, storedDemoProfile } = isDemoProfileTarget({
    targetUsername,
    currentUser,
  });
  const effectiveCurrentUsername =
    storedDemoProfile?.username &&
    (currentUser?._id === 'mock-user-id' ||
      currentUser?._id === 'mock-user-1' ||
      currentUser?.username === 'DemoUser' ||
      currentUser?.username === storedDemoProfile.username)
      ? storedDemoProfile.username
      : currentUser?.username;
  const isOwnProfile = currentUser && targetUsername === effectiveCurrentUsername;

  useEffect(() => {
    setActiveTab('published');
    setSharedPosts([]);
    setSharedLoaded(false);
    setCommentedPostsFetched([]);
    setCommentedLoaded(false);
  }, [targetUsername]);

  useEffect(() => {
    const fetchProfileData = async () => {
      if (authLoading) return;

      // Mock Data for Demo User
      if (isDemoProfile) {
        setLoading(true);
        setTimeout(() => {
          const demoProfileUser = getDemoProfileUser(storedDemoProfile);
          const demoPosts = buildDemoProfilePosts(demoProfileUser);

          if (currentUser?._id === 'mock-user-id' || currentUser?._id === 'mock-user-1') {
            dispatch(
              setCurrentUser({
                ...currentUser,
                username: demoProfileUser.username,
                name: demoProfileUser.name,
                bio: demoProfileUser.bio,
                profileImage: demoProfileUser.profileImage,
              }),
            );
          }

          setProfileUser(demoProfileUser);
          setStats({ postsCount: demoPosts.length, followersCount: 42, followingCount: 12 });
          setIsFollowing(false);
          setUserPosts(demoPosts);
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
        setStats((prev) => ({ ...prev, postsCount: posts.posts.length }));
      } catch (err) {
        console.error('Error fetching profile:', err);
        setError(t('profile.loadError'));
      } finally {
        setLoading(false);
      }
    };

    fetchProfileData();
  }, [targetUsername, authLoading, t, currentUser, isDemoProfile, storedDemoProfile, dispatch]);

  // Carica i post condivisi solo quando la tab "Condivisi" è attiva
  useEffect(() => {
    if (activeTab !== 'shared' || sharedLoaded || isDemoProfile) return;
    if (!targetUsername) return;

    let cancelled = false;
    (async () => {
      let backendPosts = [];
      try {
        const data = await getSharedPosts(targetUsername);
        backendPosts = Array.isArray(data.posts) ? data.posts : [];
      } catch (_err) {
        // Backend may fail; still show local preview shares
      }

      // Merge with locally stored preview (mock) shared posts for own profile
      let previewPosts = [];
      if (isOwnProfile && currentUser) {
        try {
          const sharedKey = `vybe_shared_posts_preview:${currentUser._id}`;
          const raw = localStorage.getItem(sharedKey);
          const parsed = raw ? JSON.parse(raw) : [];
          previewPosts = Array.isArray(parsed)
            ? parsed.filter((p) => p && typeof p === 'object' && p._id)
            : [];
        } catch (_err) {
          previewPosts = [];
        }
      }

      if (!cancelled) {
        const existingIds = new Set(backendPosts.map((p) => p._id || p.post?._id));
        const merged = [...previewPosts.filter((p) => !existingIds.has(p._id)), ...backendPosts];
        setSharedPosts(merged);
        setSharedLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTab, sharedLoaded, isDemoProfile, targetUsername, isOwnProfile, currentUser]);

  // Carica i post commentati quando la tab "Interazioni" è attiva
  useEffect(() => {
    if (activeTab !== 'interactions' || commentedLoaded || isDemoProfile) return;
    if (!targetUsername) return;

    let cancelled = false;
    (async () => {
      let backendPosts = [];
      try {
        const data = await getCommentedPosts(targetUsername);
        backendPosts = Array.isArray(data.posts) ? data.posts : [];
      } catch (_err) {
        // Backend may fail; fall back to comments found in userPosts
      }

      if (!cancelled) {
        setCommentedPostsFetched(backendPosts);
        setCommentedLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTab, commentedLoaded, isDemoProfile, targetUsername]);

  const handleFollow = async () => {
    if (!currentUser || followLoading) return;

    setFollowLoading(true);
    try {
      if (isFollowing) {
        await unfollowUser(profileUser._id);
        setIsFollowing(false);
        setStats((prev) => ({ ...prev, followersCount: prev.followersCount - 1 }));
        addToast(t('profile.unfollowed', { username: profileUser.username }), 'success');
      } else {
        await followUser(profileUser._id);
        setIsFollowing(true);
        setStats((prev) => ({ ...prev, followersCount: prev.followersCount + 1 }));
        addToast(t('profile.followed', { username: profileUser.username }), 'success');
      }
    } catch (error) {
      console.error('Follow/Unfollow error', error);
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

  const handleLocalProfileSave = (nextUser) => {
    if (!nextUser || typeof nextUser !== 'object') return;

    const nextDemoProfile = getDemoProfileUser(nextUser);

    setProfileUser((prev) => ({
      ...prev,
      ...nextDemoProfile,
    }));
    setUserPosts((prevPosts) =>
      prevPosts.map((post) => ({
        ...post,
        author:
          post?.author?._id === 'mock-user-1'
            ? {
                ...post.author,
                username: nextDemoProfile.username,
                profileImage: nextDemoProfile.profileImage,
              }
            : post.author,
      })),
    );

    if (currentUser && (isOwnProfile || currentUser.username === targetUsername)) {
      dispatch(
        setCurrentUser({
          ...currentUser,
          username: nextDemoProfile.username ?? currentUser.username,
          name: nextDemoProfile.name ?? currentUser.name,
          bio: nextDemoProfile.bio ?? currentUser.bio,
          profileImage: nextDemoProfile.profileImage ?? currentUser.profileImage,
        }),
      );
    }

    if (nextDemoProfile.username && nextDemoProfile.username !== targetUsername) {
      navigate(`/profile/${nextDemoProfile.username}`);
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
      console.error('Error fetching followers', error);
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
      console.error('Error fetching following', error);
    } finally {
      setModalLoading(false);
    }
  };

  const handleShowPosts = () => {
    // Optional: could open a modal with post stats or similar
    // For now, we just switch to the posts tab
    setActiveTab('published');
  };

  const isPrivate =
    profileUser?.privacySettings?.accountVisibility === 'Private' && !isOwnProfile && !isFollowing;
  const likedPosts = useMemo(() => {
    if (Array.isArray(profileUser?.likedPosts) && profileUser.likedPosts.length > 0) {
      return profileUser.likedPosts.filter(Boolean);
    }

    return userPosts.filter((post) => isPostLikedByProfile(post, profileUser?._id));
  }, [profileUser?._id, profileUser?.likedPosts, userPosts]);
  const commentedPosts = useMemo(() => {
    const postsFromBackend = Array.isArray(commentedPostsFetched) ? commentedPostsFetched : [];

    if (Array.isArray(profileUser?.commentedPosts) && profileUser.commentedPosts.length > 0) {
      const merged = new Map();
      [...postsFromBackend, ...profileUser.commentedPosts].filter(Boolean).forEach((p) => {
        merged.set(p._id, p);
      });
      return Array.from(merged.values());
    }

    // Fallback: posts by this user that they commented on, plus posts from backend
    const fallback = userPosts.filter((post) => hasCommentByProfile(post, profileUser));
    const merged = new Map();
    [...postsFromBackend, ...fallback].filter(Boolean).forEach((p) => {
      merged.set(p._id, p);
    });
    return Array.from(merged.values());
  }, [profileUser, profileUser?.commentedPosts, userPosts, commentedPostsFetched]);
  const interactionPosts = useMemo(() => {
    const uniquePosts = new Map();

    [...likedPosts, ...commentedPosts].filter(Boolean).forEach((post) => {
      uniquePosts.set(post._id, post);
    });

    return Array.from(uniquePosts.values());
  }, [likedPosts, commentedPosts]);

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
        <Link
          to="/"
          className="px-4 py-2 bg-[var(--accent)] text-white rounded-[var(--radius-md)] hover:bg-[var(--accent-hover)] transition-colors"
        >
          {t('common.backHome')}
        </Link>
      </div>
    );
  }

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
          posts={userPosts}
        />
      </div>

      {!isPrivate && (
        <>
          <ProfileTabs
            activeTab={activeTab}
            onTabChange={setActiveTab}
            tabCounts={{
              published: userPosts.length,
              shared: sharedPosts.length,
              interactions: interactionPosts.length,
            }}
          />

          {activeTab === 'published' && (
            <ProfilePostsTab posts={userPosts} isOwnProfile={isOwnProfile} />
          )}
          {activeTab === 'shared' && (
            <ProfilePostsTab posts={sharedPosts} isOwnProfile={isOwnProfile} />
          )}
          {activeTab === 'interactions' && <ProfileLikesTab interactionPosts={interactionPosts} />}
        </>
      )}

      {isPrivate && (
        <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8 text-center">
          <p className="text-[var(--text-primary)] font-semibold">Profilo privato</p>
          <p className="text-[var(--text-secondary)] mt-1">
            Segui @{profileUser.username} per vedere i contenuti.
          </p>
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
        onLocalSave={handleLocalProfileSave}
      />
    </div>
  );
};

export default Profile;
