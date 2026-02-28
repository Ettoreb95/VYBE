import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as postApi from '../api/postApi';

export const fetchAllPosts = createAsyncThunk(
    'posts/fetchAllPosts',
    async (_, { rejectWithValue }) => {
        try {
            const data = await postApi.getAllPosts();
            return data.posts;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const fetchFollowingPosts = createAsyncThunk(
    'posts/fetchFollowingPosts',
    async (_, { rejectWithValue }) => {
        try {
            const data = await postApi.getFollowingPosts();
            return data.posts;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const createPost = createAsyncThunk(
    'posts/createPost',
    async (postData, { rejectWithValue }) => {
        try {
            const data = await postApi.createPost(postData);
            return data.post;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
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
    }
);

const postSlice = createSlice({
    name: 'posts',
    initialState: {
        posts: [],
        loading: false,
        isRefreshing: false,
        currentFeed: 'all', // 'all' | 'following'
        error: null,
        createStatus: 'idle', // idle, loading, succeeded, failed
        createError: null,
    },
    reducers: {
        resetCreateStatus: (state) => {
            state.createStatus = 'idle';
            state.createError = null;
        }
    },
    extraReducers: (builder) => {
        builder
            // Fetch All Posts
            .addCase(fetchAllPosts.pending, (state) => {
                // Se abbiamo già dei post, è un refresh: non mostriamo loading screen ma indicatore di refresh
                if (state.posts.length > 0) {
                    state.isRefreshing = true;
                    state.loading = false;
                } else {
                    // Primo caricamento o lista vuota
                    state.loading = true;
                    state.isRefreshing = false;
                }
                state.error = null;
                state.currentFeed = 'all';
                // NON svuotiamo state.posts qui per evitare il flash
            })
            .addCase(fetchAllPosts.fulfilled, (state, action) => {
                state.loading = false;
                state.isRefreshing = false;
                state.posts = action.payload;
                state.error = null;
            })
            .addCase(fetchAllPosts.rejected, (state, action) => {
                state.loading = false;
                state.isRefreshing = false;
                state.error = action.payload;
                // I post precedenti rimangono visibili in caso di errore
            })

            // Fetch Following Posts
            .addCase(fetchFollowingPosts.pending, (state) => {
                if (state.posts.length > 0) {
                    state.isRefreshing = true;
                    state.loading = false;
                } else {
                    state.loading = true;
                    state.isRefreshing = false;
                }
                state.error = null;
                state.currentFeed = 'following';
            })
            .addCase(fetchFollowingPosts.fulfilled, (state, action) => {
                state.loading = false;
                state.isRefreshing = false;
                state.posts = action.payload;
                state.error = null;
            })
            .addCase(fetchFollowingPosts.rejected, (state, action) => {
                state.loading = false;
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
                const post = state.posts.find(p => p._id === postId);
                if (post) {
                    post.likes = likes;
                }
            });
    },
});

export const { resetCreateStatus } = postSlice.actions;
export default postSlice.reducer;
