import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as threadApi from '../api/threadApi';

export const fetchSubscribedThreads = createAsyncThunk(
    'threads/fetchSubscribed',
    async (page, { rejectWithValue }) => {
        try {
            const data = await threadApi.getSubscribedThreads(page);
            return { threads: data.threads, hasMore: data.hasMore, page };
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const fetchFriendThreads = createAsyncThunk(
    'threads/fetchFriends',
    async (page, { rejectWithValue }) => {
        try {
            const data = await threadApi.getFriendThreads(page);
            return { threads: data.threads, hasMore: data.hasMore, page };
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const markRead = createAsyncThunk(
    'threads/markRead',
    async (threadId, { rejectWithValue }) => {
        try {
            await threadApi.markThreadAsRead(threadId);
            return threadId;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

export const hideThread = createAsyncThunk(
    'threads/hide',
    async (threadId, { rejectWithValue }) => {
        try {
            await threadApi.hideThread(threadId);
            return threadId;
        } catch (error) {
            return rejectWithValue(error.response?.data || error.message);
        }
    }
);

const threadSlice = createSlice({
    name: 'threads',
    initialState: {
        subscribed: {
            threads: [],
            page: 1,
            hasMore: true,
            loading: false,
            error: null
        },
        friends: {
            threads: [],
            page: 1,
            hasMore: true,
            loading: false,
            error: null
        },
        activeTab: 'subscribed' // 'subscribed' | 'friends'
    },
    reducers: {
        setActiveTab: (state, action) => {
            state.activeTab = action.payload;
        },
        handleThreadUpdate: (state, action) => {
            const { threadId, lastActivityAt, lastComment } = action.payload;
            
            // Helper to update list
            const updateList = (listKey) => {
                const list = state[listKey].threads;
                const index = list.findIndex(t => t._id === threadId);
                
                if (index !== -1) {
                    // Update existing thread
                    const thread = list[index];
                    thread.lastActivityAt = lastActivityAt;
                    thread.isUnread = true; // Mark unread on update
                    thread.lastComment = lastComment;
                    
                    // Move to top
                    list.splice(index, 1);
                    list.unshift(thread);
                } else {
                    // New thread (or not in list yet)
                    // If subscribed list, we might want to add it if user is subscribed?
                    // But we don't have full thread data here.
                    // For now, only update if present.
                    // If friends list, same.
                }
            };

            updateList('subscribed');
            updateList('friends');
        }
    },
    extraReducers: (builder) => {
        builder
            // Subscribed
            .addCase(fetchSubscribedThreads.pending, (state) => {
                state.subscribed.loading = true;
                state.subscribed.error = null;
            })
            .addCase(fetchSubscribedThreads.fulfilled, (state, action) => {
                state.subscribed.loading = false;
                const { threads, hasMore, page } = action.payload;
                if (page === 1) {
                    state.subscribed.threads = threads;
                } else {
                    // Filter duplicates
                    const newThreads = threads.filter(t => !state.subscribed.threads.some(existing => existing._id === t._id));
                    state.subscribed.threads = [...state.subscribed.threads, ...newThreads];
                }
                state.subscribed.hasMore = hasMore;
                state.subscribed.page = page;
            })
            .addCase(fetchSubscribedThreads.rejected, (state, action) => {
                state.subscribed.loading = false;
                state.subscribed.error = action.payload;
            })

            // Friends
            .addCase(fetchFriendThreads.pending, (state) => {
                state.friends.loading = true;
                state.friends.error = null;
            })
            .addCase(fetchFriendThreads.fulfilled, (state, action) => {
                state.friends.loading = false;
                const { threads, hasMore, page } = action.payload;
                if (page === 1) {
                    state.friends.threads = threads;
                } else {
                    const newThreads = threads.filter(t => !state.friends.threads.some(existing => existing._id === t._id));
                    state.friends.threads = [...state.friends.threads, ...newThreads];
                }
                state.friends.hasMore = hasMore;
                state.friends.page = page;
            })
            .addCase(fetchFriendThreads.rejected, (state, action) => {
                state.friends.loading = false;
                state.friends.error = action.payload;
            })

            // Mark Read
            .addCase(markRead.fulfilled, (state, action) => {
                const threadId = action.payload;
                
                const updateUnread = (listKey) => {
                    const thread = state[listKey].threads.find(t => t._id === threadId);
                    if (thread) {
                        thread.isUnread = false;
                    }
                };

                updateUnread('subscribed');
                updateUnread('friends');
            })
            // Hide
            .addCase(hideThread.fulfilled, (state, action) => {
                const threadId = action.payload;
                state.subscribed.threads = state.subscribed.threads.filter(t => t._id !== threadId);
                state.friends.threads = state.friends.threads.filter(t => t._id !== threadId);
            });
    }
});

export const { setActiveTab, handleThreadUpdate } = threadSlice.actions;
export default threadSlice.reducer;
