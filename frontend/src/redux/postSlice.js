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
            // Fetch Posts
            .addCase(fetchAllPosts.pending, (state) => {
                state.loading = true;
                state.error = null;
                state.posts = []; // Clear posts to avoid showing stale data
            })
            .addCase(fetchAllPosts.fulfilled, (state, action) => {
                state.loading = false;
                state.posts = action.payload;
            })
            .addCase(fetchAllPosts.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // Fetch Following Posts
            .addCase(fetchFollowingPosts.pending, (state) => {
                state.loading = true;
                state.error = null;
                state.posts = []; // Clear posts to avoid showing stale data
            })
            .addCase(fetchFollowingPosts.fulfilled, (state, action) => {
                state.loading = false;
                state.posts = action.payload;
            })
            .addCase(fetchFollowingPosts.rejected, (state, action) => {
                state.loading = false;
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
