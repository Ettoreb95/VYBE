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

export const fetchMorePosts = createAsyncThunk(
    'posts/fetchMorePosts',
    async ({ feedType, page }, { rejectWithValue }) => {
        try {
            // feedType: 'all' | 'following'
            const limit = 20;
            // Se postApi supporta paginazione, usiamola.
            // Altrimenti, per ora manteniamo la logica esistente ma strutturata per future implementazioni.
            // NOTA: Poiché postApi.js non sembra esporre parametri di paginazione espliciti nelle funzioni attuali,
            // assumeremo che le chiamate esistenti restituiscano tutto o che dovremo modificare postApi in futuro.
            // Tuttavia, il vincolo è "Non modificare i file in frontend/src/api/".
            // Quindi, useremo le funzioni esistenti, ma questo thunk prepara il terreno per la paginazione lato Redux.
            
            // Se il backend supporta query params (es. ?page=2), axios li accetterebbe se passati.
            // Ma le funzioni in postApi.js sono hardcoded o accettano solo username.
            // Per rispettare i vincoli, chiamiamo le funzioni esistenti. 
            // Se il backend non supporta paginazione, questo caricherà sempre la prima pagina (o tutto).
            
            // TODO: In futuro, aggiornare postApi per accettare { page, limit }
            
            let data;
            if (feedType === 'following') {
                data = await postApi.getFollowingPosts(); // Idealmente: getFollowingPosts(page, limit)
            } else {
                data = await postApi.getAllPosts(); // Idealmente: getAllPosts(null, page, limit)
            }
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
        page: 1,
        hasMore: true,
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
                    state.posts = []; // Reset posts only on full reload/switch feed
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
            })
            .addCase(fetchFollowingPosts.rejected, (state, action) => {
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
                    newPost => !state.posts.some(existingPost => existingPost._id === newPost._id)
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
                // Aggiorna tutti i post che hanno questo ID (nel caso ci siano duplicati visuali o riferimenti multipli)
                state.posts = state.posts.map(post => 
                    post._id === postId ? { ...post, likes } : post
                );
            });
    },
});

export const { resetCreateStatus } = postSlice.actions;
export default postSlice.reducer;
