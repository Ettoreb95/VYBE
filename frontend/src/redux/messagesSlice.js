import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as messagesApi from '../api/messages';
import monitoring from '../monitoring';

export const fetchConversations = createAsyncThunk(
    'messages/fetchConversations',
    async (_, { rejectWithValue }) => {
        try {
            const data = await messagesApi.getConversations();
            return data.conversations || data;
        } catch (error) {
            monitoring.captureException(error, { context: 'fetchConversations' });
            return rejectWithValue({
                code: error.response?.data?.code || 'FETCH_CONVERSATIONS_ERROR',
                message: error.response?.data?.message || error.message
            });
        }
    }
);

export const openConversationWithUser = createAsyncThunk(
    'messages/openConversationWithUser',
    async ({ userId }, { rejectWithValue }) => {
        try {
            const data = await messagesApi.openConversationWithUser(userId);
            return data;
        } catch (error) {
            monitoring.captureException(error, { context: 'openConversationWithUser' });
            return rejectWithValue({
                code: error.response?.data?.code || 'OPEN_CONVERSATION_ERROR',
                message: error.response?.data?.message || error.message
            });
        }
    }
);

export const fetchOlderMessages = createAsyncThunk(
    'messages/fetchOlderMessages',
    async ({ conversationId, page }, { rejectWithValue }) => {
        try {
            const data = await messagesApi.getConversationMessages(conversationId, page);
            return { conversationId, messages: data.messages || data, page, hasMore: data.hasMore ?? ((data.messages || data)?.length >= 20) };
        } catch (error) {
            monitoring.captureException(error, { context: 'fetchOlderMessages' });
            return rejectWithValue({
                code: error.response?.data?.code || 'FETCH_MESSAGES_ERROR',
                message: error.response?.data?.message || error.message
            });
        }
    }
);

export const sendMessage = createAsyncThunk(
    'messages/sendMessage',
    async ({ conversationId, text, files }, { rejectWithValue }) => {
        try {
            const data = await messagesApi.sendMessage({ conversationId, text, files });
            return { conversationId, message: data.message || data };
        } catch (error) {
            return rejectWithValue({
                code: error.response?.data?.code || 'SEND_MESSAGE_ERROR',
                message: error.response?.data?.message || error.message
            });
        }
    }
);

export const markConversationRead = createAsyncThunk(
    'messages/markConversationRead',
    async ({ conversationId }, { rejectWithValue }) => {
        try {
            const data = await messagesApi.markConversationRead(conversationId);
            return { conversationId, updated: data };
        } catch (error) {
            return rejectWithValue({
                code: error.response?.data?.code || 'MARK_READ_ERROR',
                message: error.response?.data?.message || error.message
            });
        }
    }
);

const initialState = {
    conversations: [],
    activeConversationId: null,
    messagesById: {},
    unreadTotal: 0,
    isLoading: false,
    error: null
};

const messagesSlice = createSlice({
    name: 'messages',
    initialState,
    reducers: {
        setActiveConversation: (state, action) => {
            state.activeConversationId = action.payload;
        },
        receiveSocketMessage: (state, action) => {
            const { conversationId, message } = action.payload;
            if (!state.messagesById[conversationId]) {
                state.messagesById[conversationId] = { items: [], page: 1, hasMore: true, loading: false };
            }
            const exists = state.messagesById[conversationId].items.some(m => (m._id || m.id) === (message._id || message.id));
            if (!exists) {
                state.messagesById[conversationId].items.push(message);
            }
            const conv = state.conversations.find(c => (c._id || c.id) === conversationId);
            if (conv) {
                conv.lastMessage = message.text || message.content || '';
                if (state.activeConversationId !== conversationId) {
                    conv.unreadCount = (conv.unreadCount || 0) + 1;
                    state.unreadTotal += 1;
                }
            }
        },
        setTypingState: (state, action) => {
            const { conversationId, isTyping } = action.payload;
            const conv = state.conversations.find(c => (c._id || c.id) === conversationId);
            if (conv) {
                conv.isTyping = isTyping;
            }
        },
        updateReadReceipts: (state, action) => {
            const { conversationId, messageIds, userId } = action.payload;
            const bucket = state.messagesById[conversationId];
            if (!bucket) return;
            bucket.items = bucket.items.map(m => {
                const id = m._id || m.id;
                if (messageIds.includes(id)) {
                    const readBy = m.readBy || [];
                    if (!readBy.includes(userId)) {
                        return { ...m, readBy: [...readBy, userId] };
                    }
                }
                return m;
            });
        },
        clearMessages: (state) => {
            state.messagesById = {};
            state.activeConversationId = null;
            state.conversations = [];
            state.unreadTotal = 0;
            state.error = null;
        }
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchConversations.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(fetchConversations.fulfilled, (state, action) => {
                state.isLoading = false;
                state.conversations = action.payload.map(c => ({
                    ...c,
                    unreadCount: c.unreadCount || 0
                }));
                state.unreadTotal = state.conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
            })
            .addCase(fetchConversations.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload;
            })
            .addCase(openConversationWithUser.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(openConversationWithUser.fulfilled, (state, action) => {
                state.isLoading = false;
                const conversation = action.payload.conversation || action.payload;
                const conversationId = conversation._id || conversation.id;
                const existing = state.conversations.find(c => (c._id || c.id) === conversationId);
                if (!existing) {
                    state.conversations.unshift(conversation);
                }
                state.activeConversationId = conversationId;
                const initialMessages = action.payload.messages || [];
                if (!state.messagesById[conversationId]) {
                    state.messagesById[conversationId] = { items: [], page: 1, hasMore: true, loading: false };
                }
                if (initialMessages.length > 0) {
                    const unique = initialMessages.filter(im => !state.messagesById[conversationId].items.some(m => (m._id || m.id) === (im._id || im.id)));
                    state.messagesById[conversationId].items = [...unique, ...state.messagesById[conversationId].items];
                    state.messagesById[conversationId].page = 1;
                    state.messagesById[conversationId].hasMore = (action.payload.hasMore ?? (initialMessages.length >= 20));
                }
                const conv = state.conversations.find(c => (c._id || c.id) === conversationId);
                if (conv) {
                    state.unreadTotal -= conv.unreadCount || 0;
                    conv.unreadCount = 0;
                }
            })
            .addCase(openConversationWithUser.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload;
            })
            .addCase(fetchOlderMessages.pending, (state, action) => {
                const { conversationId } = action.meta.arg || {};
                if (!state.messagesById[conversationId]) {
                    state.messagesById[conversationId] = { items: [], page: 1, hasMore: true, loading: false };
                }
                state.messagesById[conversationId].loading = true;
            })
            .addCase(fetchOlderMessages.fulfilled, (state, action) => {
                const { conversationId, messages, page, hasMore } = action.payload;
                const bucket = state.messagesById[conversationId] || { items: [], page: 1, hasMore: true, loading: false };
                const existingIds = new Set(bucket.items.map(m => (m._id || m.id)));
                const deduped = messages.filter(m => !existingIds.has(m._id || m.id));
                bucket.items = [...deduped, ...bucket.items];
                bucket.page = page;
                bucket.hasMore = hasMore;
                bucket.loading = false;
                state.messagesById[conversationId] = bucket;
            })
            .addCase(fetchOlderMessages.rejected, (state, action) => {
                const { conversationId } = action.meta.arg || {};
                if (conversationId && state.messagesById[conversationId]) {
                    state.messagesById[conversationId].loading = false;
                }
                state.error = action.payload;
            })
            .addCase(sendMessage.fulfilled, (state, action) => {
                const { conversationId, message } = action.payload;
                if (!state.messagesById[conversationId]) {
                    state.messagesById[conversationId] = { items: [], page: 1, hasMore: true, loading: false };
                }
                state.messagesById[conversationId].items.push(message);
                const conv = state.conversations.find(c => (c._id || c.id) === conversationId);
                if (conv) {
                    conv.lastMessage = message.text || message.content || '';
                }
            })
            .addCase(sendMessage.rejected, (state, action) => {
                state.error = action.payload;
            })
            .addCase(markConversationRead.fulfilled, (state, action) => {
                const { conversationId } = action.payload;
                const conv = state.conversations.find(c => (c._id || c.id) === conversationId);
                if (conv) {
                    state.unreadTotal -= conv.unreadCount || 0;
                    conv.unreadCount = 0;
                }
            })
            .addCase(markConversationRead.rejected, (state, action) => {
                state.error = action.payload;
            });
    }
});

export const {
    setActiveConversation,
    receiveSocketMessage,
    setTypingState,
    updateReadReceipts,
    clearMessages
} = messagesSlice.actions;

export default messagesSlice.reducer;
