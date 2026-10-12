import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as postApi from '../api/postApi';
import * as threadApi from '../api/threadApi';
import monitoring from '../monitoring';

const DEMO_USER_IDS = new Set(['mock-user-id', 'mock-user-1']);

const isDemoPostFlow = (currentUser) => {
  if (DEMO_USER_IDS.has(currentUser?._id)) {
    return true;
  }

  if (typeof window === 'undefined') {
    return false;
  }

  if (window.location.pathname === '/preview-home') {
    return true;
  }

  try {
    return localStorage.getItem('isDemo') === 'true';
  } catch (_error) {
    void _error;
    return false;
  }
};

const buildMockPostFromFormData = (postData, currentUser) => {
  const createdAt = new Date().toISOString();
  const pollRaw = postData.get('poll');
  let parsedPoll = null;

  if (typeof pollRaw === 'string' && pollRaw.trim()) {
    try {
      parsedPoll = JSON.parse(pollRaw);
    } catch (_error) {
      void _error;
    }
  }

  return {
    _id: `demo-post-${Date.now()}`,
    title: String(postData.get('title') || '').trim(),
    content: String(postData.get('content') || '').trim(),
    topic: String(postData.get('postType') || postData.get('topic') || 'general').trim(),
    mediaType: String(postData.get('mediaType') || '').trim() || undefined,
    mediaUrl: String(postData.get('mediaUrl') || '').trim() || undefined,
    integrationSourcePost: String(postData.get('integrationSourcePost') || '').trim() || undefined,
    createdAt,
    updatedAt: createdAt,
    likes: [],
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    bookmarksCount: 0,
    isLikedByMe: false,
    author: {
      _id: currentUser?._id || 'mock-user-id',
      username: currentUser?.username || 'DemoUser',
      name: currentUser?.name || currentUser?.username || 'Demo User',
      profileImage: currentUser?.profileImage || '',
    },
    poll: parsedPoll
      ? {
          ...parsedPoll,
          totalVotes: 0,
          options: Array.isArray(parsedPoll.options)
            ? parsedPoll.options.map((option) => ({
                ...option,
                votes: 0,
              }))
            : [],
        }
      : undefined,
  };
};

export const fetchMainFeedInitial = createAsyncThunk(
  'posts/fetchMainFeedInitial',
  async ({ limit = 10, username } = {}, { rejectWithValue }) => {
    try {
      const data = await postApi.getFeed({ limit, username });
      return { posts: data.posts, nextCursor: data.nextCursor, hasMore: data.hasMore };
    } catch (error) {
      const status = error?.response?.status;
      const apiCode = error?.response?.data?.code;
      const apiMessage = error?.response?.data?.message;

      if (status === 401 || status === 403) {
        return rejectWithValue({
          code: apiCode || 'AUTH_REQUIRED',
          message: apiMessage || 'Authentication required',
        });
      }

      if (status === 503) {
        return rejectWithValue({
          code: apiCode || 'SERVICE_UNAVAILABLE',
          message: apiMessage || 'Service temporarily unavailable',
        });
      }

      monitoring.captureException(error, { context: 'fetchMainFeedInitial' });
      return rejectWithValue({
        code: apiCode || 'FETCH_MAIN_FEED_ERROR',
        message: apiMessage || error.message || 'Unknown error',
      });
    }
  },
);

export const fetchMainFeedMore = createAsyncThunk(
  'posts/fetchMainFeedMore',
  async ({ limit = 10, cursor, username } = {}, { rejectWithValue }) => {
    try {
      const data = await postApi.getFeed({ limit, cursor, username });
      return { posts: data.posts, nextCursor: data.nextCursor, hasMore: data.hasMore };
    } catch (error) {
      const status = error?.response?.status;
      const apiCode = error?.response?.data?.code;
      const apiMessage = error?.response?.data?.message;

      if (status === 401 || status === 403) {
        return rejectWithValue({
          code: apiCode || 'AUTH_REQUIRED',
          message: apiMessage || 'Authentication required',
        });
      }

      if (status === 503) {
        return rejectWithValue({
          code: apiCode || 'SERVICE_UNAVAILABLE',
          message: apiMessage || 'Service temporarily unavailable',
        });
      }

      monitoring.captureException(error, { context: 'fetchMainFeedMore' });
      return rejectWithValue({
        code: apiCode || 'FETCH_MAIN_FEED_MORE_ERROR',
        message: apiMessage || error.message || 'Unknown error',
      });
    }
  },
);

export const fetchSubscribedByEngagement = createAsyncThunk(
  'posts/fetchSubscribedByEngagement',
  async ({ page = 1, limit = 50 }, { rejectWithValue }) => {
    try {
      const data = await threadApi.getSubscribedThreadsByEngagement(page, limit);
      return { posts: data.threads, hasMore: data.hasMore, page };
    } catch (error) {
      monitoring.captureException(error, { context: 'fetchSubscribedByEngagement' });
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const fetchFriendsContent = createAsyncThunk(
  'posts/fetchFriendsContent',
  async ({ page = 1, limit = 100, timeRange = 'all' }, { rejectWithValue }) => {
    try {
      const data = await threadApi.getFriendsContent(page, limit, timeRange);
      return { posts: data.threads, hasMore: data.hasMore, page };
    } catch (error) {
      monitoring.captureException(error, { context: 'fetchFriendsContent' });
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const fetchAllPosts = createAsyncThunk(
  'posts/fetchAllPosts',
  async (_, { rejectWithValue }) => {
    try {
      const data = await postApi.getAllPosts();
      return data.posts;
    } catch (error) {
      monitoring.captureException(error, { context: 'fetchAllPosts' });
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const fetchFollowingPosts = createAsyncThunk(
  'posts/fetchFollowingPosts',
  async (_, { rejectWithValue }) => {
    try {
      const data = await postApi.getFollowingPosts();
      return data.posts;
    } catch (error) {
      monitoring.captureException(error, { context: 'fetchFollowingPosts' });
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const fetchTopPosts = createAsyncThunk(
  'posts/fetchTopPosts',
  async (_, { rejectWithValue }) => {
    try {
      const data = await postApi.getTopPosts();
      return data.posts;
    } catch (error) {
      monitoring.captureException(error, { context: 'fetchTopPosts' });
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const fetchMorePosts = createAsyncThunk(
  'posts/fetchMorePosts',
  async ({ feedType, page, timeRange }, { rejectWithValue }) => {
    try {
      // feedType: 'all' | 'following' | 'top' | 'subscribed_engagement' | 'friends_content'
      const limit = 20;

      // Se feedType è 'top', per ora non supportiamo paginazione (limitato a 20 lato backend)
      if (feedType === 'top') {
        return [];
      }

      let data;
      if (feedType === 'following') {
        data = await postApi.getFollowingPosts();
      } else if (feedType === 'subscribed_engagement') {
        // Using new API with pagination
        const result = await threadApi.getSubscribedThreadsByEngagement(page, limit);
        return result.threads; // Correct structure
      } else if (feedType === 'friends_content') {
        const result = await threadApi.getFriendsContent(page, limit, timeRange);
        return result.threads;
      } else {
        data = await postApi.getAllPosts();
      }
      return data.posts;
    } catch (error) {
      monitoring.captureException(error, { context: 'fetchMorePosts' });
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const createPost = createAsyncThunk(
  'posts/createPost',
  async (postData, { rejectWithValue, getState }) => {
    const currentUser = getState()?.user?.currentUser;

    if (isDemoPostFlow(currentUser)) {
      return buildMockPostFromFormData(postData, currentUser);
    }

    try {
      const data = await postApi.createPost(postData);
      return data.post;
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

export const toggleLike = createAsyncThunk(
  'posts/toggleLike',
  async (postId, { rejectWithValue }) => {
    try {
      const data = await postApi.likePost(postId);
      return { postId, likes: data.likes };
    } catch (error) {
      return rejectWithValue(error.response?.data || error.message);
    }
  },
);

const postSlice = createSlice({
  name: 'posts',
  initialState: {
    posts: [],
    loading: false,
    initialLoading: false,
    isRefreshing: false,
    currentFeed: 'all', // 'all' | 'following' | 'top'
    page: 1,
    hasMore: true,
    nextCursor: null,
    error: null,
    createStatus: 'idle', // idle, loading, succeeded, failed
    createError: null,
    feedCache: {
      top: null,
      following: null,
      all: null,
      subscribed_engagement: null,
      friends_content: null,
    },
  },
  reducers: {
    setPosts: (state, action) => {
      state.posts = action.payload;
      state.loading = false;
      state.error = null;
    },
    resetCreateStatus: (state) => {
      state.createStatus = 'idle';
      state.createError = null;
    },
    restoreFromCache: (state, action) => {
      const { feedType } = action.payload;
      if (state.feedCache[feedType]) {
        state.posts = state.feedCache[feedType].data;
        state.currentFeed = feedType;
        state.hasMore = state.feedCache[feedType].hasMore;
        state.page = state.feedCache[feedType].page;
        state.loading = false;
        state.error = null;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Main Feed (cursor-based)
      .addCase(fetchMainFeedInitial.pending, (state) => {
        state.initialLoading = true;
        state.loading = true;
        state.isRefreshing = false;
        state.error = null;
        state.posts = [];
        state.hasMore = true;
        state.nextCursor = null;
        state.currentFeed = 'all';
      })
      .addCase(fetchMainFeedInitial.fulfilled, (state, action) => {
        state.initialLoading = false;
        state.loading = false;
        state.posts = action.payload.posts || [];
        state.nextCursor = action.payload.nextCursor || null;
        state.hasMore = !!action.payload.hasMore;
        state.error = null;
      })
      .addCase(fetchMainFeedInitial.rejected, (state, action) => {
        state.initialLoading = false;
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchMainFeedMore.pending, (state) => {
        state.isRefreshing = true;
      })
      .addCase(fetchMainFeedMore.fulfilled, (state, action) => {
        state.isRefreshing = false;
        const incoming = action.payload.posts || [];
        const newPosts = incoming.filter(
          (p) => !state.posts.some((existing) => existing._id === p._id),
        );
        state.posts = [...state.posts, ...newPosts];
        state.nextCursor = action.payload.nextCursor || null;
        state.hasMore = !!action.payload.hasMore && newPosts.length > 0;
      })
      .addCase(fetchMainFeedMore.rejected, (state, action) => {
        state.isRefreshing = false;
        state.error = action.payload;
      })
      // Fetch All Posts
      .addCase(fetchAllPosts.pending, (state) => {
        if (state.posts.length > 0 && state.currentFeed === 'all') {
          state.isRefreshing = true;
          state.loading = false;
        } else {
          state.loading = true;
          state.isRefreshing = false;
          state.posts = []; // Reset posts only on full reload/switch feed
        }
        state.error = null;
        state.currentFeed = 'all';
        state.page = 1;
        state.hasMore = true;
      })
      .addCase(fetchAllPosts.fulfilled, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.posts = action.payload;
        state.error = null;
        // Se riceviamo meno post del limit (es. 20), hasMore = false
        if (action.payload.length < 20) {
          state.hasMore = false;
        }
      })
      .addCase(fetchAllPosts.rejected, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.error = action.payload;
      })

      // Fetch Following Posts
      .addCase(fetchFollowingPosts.pending, (state) => {
        if (state.posts.length > 0 && state.currentFeed === 'following') {
          state.isRefreshing = true;
          state.loading = false;
        } else {
          state.loading = true;
          state.isRefreshing = false;
          state.posts = [];
        }
        state.error = null;
        state.currentFeed = 'following';
        state.page = 1;
        state.hasMore = true;
      })
      .addCase(fetchFollowingPosts.fulfilled, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.posts = action.payload;
        state.error = null;
        if (action.payload.length < 20) {
          state.hasMore = false;
        }
        // Cache
        state.feedCache.following = {
          data: action.payload,
          page: 1,
          hasMore: state.hasMore,
          timestamp: Date.now(),
        };
      })
      .addCase(fetchFollowingPosts.rejected, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.error = action.payload;
      })

      // Subscribed by Engagement
      .addCase(fetchSubscribedByEngagement.pending, (state) => {
        if (state.posts.length > 0 && state.currentFeed === 'subscribed_engagement') {
          state.isRefreshing = true;
          state.loading = false;
        } else {
          state.loading = true;
          state.isRefreshing = false;
          state.posts = [];
        }
        state.error = null;
        state.currentFeed = 'subscribed_engagement';
        state.page = 1;
        state.hasMore = true;
      })
      .addCase(fetchSubscribedByEngagement.fulfilled, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.posts = action.payload.posts;
        state.error = null;
        state.hasMore = action.payload.hasMore;
        state.page = action.payload.page;

        // Cache
        state.feedCache.subscribed_engagement = {
          data: action.payload.posts,
          page: action.payload.page,
          hasMore: action.payload.hasMore,
          timestamp: Date.now(),
        };
      })
      .addCase(fetchSubscribedByEngagement.rejected, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.error = action.payload;
      })

      // Friends Content
      .addCase(fetchFriendsContent.pending, (state) => {
        if (state.posts.length > 0 && state.currentFeed === 'friends_content') {
          state.isRefreshing = true;
          state.loading = false;
        } else {
          state.loading = true;
          state.isRefreshing = false;
          state.posts = [];
        }
        state.error = null;
        state.currentFeed = 'friends_content';
        state.page = 1;
        state.hasMore = true;
      })
      .addCase(fetchFriendsContent.fulfilled, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.posts = action.payload.posts;
        state.error = null;
        state.hasMore = action.payload.hasMore;
        state.page = action.payload.page;

        // Cache
        state.feedCache.friends_content = {
          data: action.payload.posts,
          page: action.payload.page,
          hasMore: action.payload.hasMore,
          timestamp: Date.now(),
        };
      })
      .addCase(fetchFriendsContent.rejected, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.error = action.payload;
      })

      // Fetch Top Posts (Per te)
      .addCase(fetchTopPosts.pending, (state) => {
        if (state.posts.length > 0 && state.currentFeed === 'top') {
          state.isRefreshing = true;
          state.loading = false;
        } else {
          state.loading = true;
          state.isRefreshing = false;
          state.posts = [];
        }
        state.error = null;
        state.currentFeed = 'top';
        state.page = 1;
        state.hasMore = false; // Backend limit 20, no pagination yet
      })
      .addCase(fetchTopPosts.fulfilled, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.posts = action.payload;
        state.error = null;
        state.hasMore = false;
        // Cache the top posts
        state.feedCache.top = {
          data: action.payload,
          page: 1,
          hasMore: false,
          timestamp: Date.now(),
        };
      })
      .addCase(fetchTopPosts.rejected, (state, action) => {
        state.loading = false;
        state.isRefreshing = false;
        state.error = action.payload;
      })

      // Fetch More Posts (Infinite Scroll)
      .addCase(fetchMorePosts.pending, (state) => {
        state.isRefreshing = true;
      })
      .addCase(fetchMorePosts.fulfilled, (state, action) => {
        state.isRefreshing = false;
        // Filtra duplicati basati su _id
        const newPosts = action.payload.filter(
          (newPost) => !state.posts.some((existingPost) => existingPost._id === newPost._id),
        );
        state.posts = [...state.posts, ...newPosts];
        state.page += 1;
        if (action.payload.length < 20) {
          state.hasMore = false;
        }
      })
      .addCase(fetchMorePosts.rejected, (state, action) => {
        state.isRefreshing = false;
        state.error = action.payload;
      })

      // Create Post
      .addCase(createPost.pending, (state) => {
        state.createStatus = 'loading';
        state.createError = null;
      })
      .addCase(createPost.fulfilled, (state, action) => {
        state.createStatus = 'succeeded';
        state.posts.unshift(action.payload); // Add new post to top
      })
      .addCase(createPost.rejected, (state, action) => {
        state.createStatus = 'failed';
        state.createError = action.payload;
      })

      // Toggle Like
      .addCase(toggleLike.fulfilled, (state, action) => {
        const { postId, likes } = action.payload;

        const updatePost = (post) => {
          if (post._id !== postId) return post;
          return {
            ...post,
            likes,
            likesCount: likes.length,
          };
        };

        state.posts = state.posts.map(updatePost);

        // Update cache to keep UI consistent when switching back
        if (state.feedCache.top) {
          state.feedCache.top.data = state.feedCache.top.data.map(updatePost);
        }
        if (state.feedCache.following) {
          state.feedCache.following.data = state.feedCache.following.data.map(updatePost);
        }
        if (state.feedCache.all) {
          state.feedCache.all.data = state.feedCache.all.data.map(updatePost);
        }
        if (state.feedCache.subscribed_engagement) {
          state.feedCache.subscribed_engagement.data =
            state.feedCache.subscribed_engagement.data.map(updatePost);
        }
        if (state.feedCache.friends_content) {
          state.feedCache.friends_content.data =
            state.feedCache.friends_content.data.map(updatePost);
        }
      });
  },
});

export const { resetCreateStatus, restoreFromCache, setPosts } = postSlice.actions;

export const changeFeedType = (payload) => (dispatch, getState) => {
  const { posts } = getState();

  // Handle both string payload (legacy) and object payload
  const feedType = typeof payload === 'string' ? payload : payload.feedType;
  const timeRange = typeof payload === 'object' ? payload.timeRange : undefined;

  // Stale-While-Revalidate strategy (skip cache if timeRange changes for friends_content)
  const shouldSkipCache = feedType === 'friends_content' && timeRange;

  if (!shouldSkipCache && posts.feedCache[feedType]) {
    dispatch(restoreFromCache({ feedType }));
  }

  // Always fetch fresh data (revalidate)
  if (feedType === 'top') {
    dispatch(fetchTopPosts());
  } else if (feedType === 'following') {
    dispatch(fetchFollowingPosts());
  } else if (feedType === 'subscribed_engagement') {
    dispatch(fetchSubscribedByEngagement({ page: 1 }));
  } else if (feedType === 'friends_content') {
    dispatch(fetchFriendsContent({ page: 1, timeRange: timeRange || 'all' }));
  } else {
    dispatch(fetchAllPosts());
  }
};

export default postSlice.reducer;
