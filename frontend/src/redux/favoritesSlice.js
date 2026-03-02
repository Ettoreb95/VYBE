import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as favoritesApi from '../api/favoritesApi';

// Async Thunks
export const fetchFavorites = createAsyncThunk(
    'favorites/fetchFavorites',
    async (_, { rejectWithValue }) => {
        try {
            const data = await favoritesApi.getFavorites();
            return data.items;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const removeFavorite = createAsyncThunk(
    'favorites/removeFavorite',
    async (postId, { rejectWithValue }) => {
        try {
            await favoritesApi.removeFavorite(postId);
            return postId;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const addFavorite = createAsyncThunk(
    'favorites/addFavorite',
    async (postId, { rejectWithValue }) => {
        try {
            const data = await favoritesApi.addFavorite(postId);
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

const favoritesSlice = createSlice({
    name: 'favorites',
    initialState: {
        items: [],
        loading: false,
        error: null,
        sortBy: 'data', // 'data' | 'autore' | 'topic' | 'titolo'
        sortDir: 'desc' // 'asc' | 'desc'
    },
    reducers: {
        setSortBy: (state, action) => {
            state.sortBy = action.payload;
        },
        setSortDir: (state, action) => {
            state.sortDir = action.payload;
        }
    },
    extraReducers: (builder) => {
        builder
            // fetchFavorites
            .addCase(fetchFavorites.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchFavorites.fulfilled, (state, action) => {
                state.loading = false;
                state.items = action.payload;
            })
            .addCase(fetchFavorites.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // removeFavorite
            .addCase(removeFavorite.fulfilled, (state, action) => {
                state.items = state.items.filter(item => item.post._id !== action.payload);
            })
            // addFavorite
            .addCase(addFavorite.fulfilled, (state, action) => {
                state.items.unshift(action.payload);
            });
    }
});

export const { setSortBy, setSortDir } = favoritesSlice.actions;
export default favoritesSlice.reducer;
