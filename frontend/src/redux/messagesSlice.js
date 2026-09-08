import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import * as messagesApi from '../api/messages';
import monitoring from '../monitoring';

export const fetchConversations = createAsyncThunk(
  'messages/fetchConversations',
  async (_, { rejectWithValue }) => {
    try {
      const data = await messagesApi.getConversations();
      return data?.data || data?.conversations || [];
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

      monitoring.captureException(error, { context: 'fetchConversations' });
      return rejectWithValue({
        code: apiCode || 'FETCH_CONVERSATIONS_ERROR',
        message: apiMessage || error.message,
      });
    }
  },
);

export const openConversationWithUser = createAsyncThunk(
  'messages/openConversationWithUser',
  async ({ userId }, { rejectWithValue }) => {
    try {
      const convRes = await messagesApi.openConversationWithUser(userId);
      const conversation = convRes?.data || convRes?.conversation || convRes;
      const conversationId = conversation?._id || conversation?.id;
      const listRes = conversationId
        ? await messagesApi.getConversationMessages(conversationId)
        : null;
      const listData = listRes?.data?.data || listRes?.data || {};
      return {
        conversation,
        messages: listData?.messages || [],
        nextCursor: listData?.nextCursor || null,
      };
    } catch (error) {
      monitoring.captureException(error, { context: 'openConversationWithUser' });
      return rejectWithValue({
        code: error.response?.data?.code || 'OPEN_CONVERSATION_ERROR',
        message: error.response?.data?.message || error.message,
      });
    }
  },
);

export const fetchOlderMessages = createAsyncThunk(
  'messages/fetchOlderMessages',
  async ({ conversationId, cursor }, { rejectWithValue }) => {
    try {
      const data = await messagesApi.getConversationMessages(conversationId, cursor);
      const payload = data?.data || {};
      return {
        conversationId,
        messages: payload.messages || [],
        nextCursor: payload.nextCursor || null,
      };
    } catch (error) {
      monitoring.captureException(error, { context: 'fetchOlderMessages' });
      return rejectWithValue({
        code: error.response?.data?.code || 'FETCH_MESSAGES_ERROR',
        message: error.response?.data?.message || error.message,
      });
    }
  },
);

export const sendMessage = createAsyncThunk(
  'messages/sendMessage',
  async ({ conversationId, text, files }, { rejectWithValue, dispatch }) => {
    try {
      dispatch({ type: 'messages/setUploadProgress', payload: { conversationId, progress: 0 } });
      const data = await messagesApi.sendMessage({
        conversationId,
        text,
        files,
        onUploadProgress: (evt) => {
          const total = Number(evt?.total || 0);
          const loaded = Number(evt?.loaded || 0);
          if (!total || total <= 0) return;
          const pct = Math.max(0, Math.min(100, Math.round((loaded / total) * 100)));
          dispatch({
            type: 'messages/setUploadProgress',
            payload: { conversationId, progress: pct },
          });
        },
      });
      return { conversationId, message: data?.data || data?.message || data };
    } catch (error) {
      dispatch({ type: 'messages/clearUploadProgress', payload: { conversationId } });
      return rejectWithValue({
        code: error.response?.data?.code || 'SEND_MESSAGE_ERROR',
        message: error.response?.data?.message || error.message,
      });
    }
  },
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
        message: error.response?.data?.message || error.message,
      });
    }
  },
);

const initialState = {
  conversations: [],
  activeConversationId: null,
  messagesById: {},
  unreadTotal: 0,
  uploadProgressByConversationId: {},
  isLoading: false,
  error: null,
};

const messagesSlice = createSlice({
  name: 'messages',
  initialState,
  reducers: {
    setActiveConversation: (state, action) => {
      state.activeConversationId = action.payload;
    },
    setUploadProgress: (state, action) => {
      const { conversationId, progress } = action.payload || {};
      if (!conversationId) return;
      state.uploadProgressByConversationId[conversationId] = progress;
    },
    clearUploadProgress: (state, action) => {
      const { conversationId } = action.payload || {};
      if (!conversationId) return;
      delete state.uploadProgressByConversationId[conversationId];
    },
    receiveSocketMessage: (state, action) => {
      const { conversationId, message } = action.payload;
      if (!state.messagesById[conversationId]) {
        state.messagesById[conversationId] = {
          items: [],
          nextCursor: null,
          hasMore: true,
          loading: false,
        };
      }
      const exists = state.messagesById[conversationId].items.some(
        (m) => (m._id || m.id) === (message._id || message.id),
      );
      if (!exists) {
        state.messagesById[conversationId].items.push(message);
      }
      const conv = state.conversations.find((c) => (c._id || c.id) === conversationId);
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
      const conv = state.conversations.find((c) => (c._id || c.id) === conversationId);
      if (conv) {
        conv.isTyping = isTyping;
      }
    },
    updateReadReceipts: (state, action) => {
      const { conversationId, messageIds, userId } = action.payload;
      const bucket = state.messagesById[conversationId];
      if (!bucket) return;
      bucket.items = bucket.items.map((m) => {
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
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchConversations.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.isLoading = false;
        state.conversations = action.payload.map((c) => ({
          ...c,
          unreadCount: c.unreadCount || 0,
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
        const existing = state.conversations.find((c) => (c._id || c.id) === conversationId);
        if (!existing) {
          state.conversations.unshift(conversation);
        }
        state.activeConversationId = conversationId;
        const initialMessages = action.payload.messages || [];
        const nextCursor = action.payload.nextCursor || null;
        if (!state.messagesById[conversationId]) {
          state.messagesById[conversationId] = {
            items: [],
            nextCursor: null,
            hasMore: false,
            loading: false,
          };
        }
        if (initialMessages.length > 0) {
          const unique = initialMessages.filter(
            (im) =>
              !state.messagesById[conversationId].items.some(
                (m) => (m._id || m.id) === (im._id || im.id),
              ),
          );
          state.messagesById[conversationId].items = [
            ...unique,
            ...state.messagesById[conversationId].items,
          ];
          state.messagesById[conversationId].nextCursor = nextCursor;
          state.messagesById[conversationId].hasMore = Boolean(nextCursor);
        } else {
          state.messagesById[conversationId].nextCursor = nextCursor;
          state.messagesById[conversationId].hasMore = Boolean(nextCursor);
        }
        const conv = state.conversations.find((c) => (c._id || c.id) === conversationId);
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
          state.messagesById[conversationId] = {
            items: [],
            nextCursor: null,
            hasMore: false,
            loading: false,
          };
        }
        state.messagesById[conversationId].loading = true;
      })
      .addCase(fetchOlderMessages.fulfilled, (state, action) => {
        const { conversationId, messages, nextCursor } = action.payload;
        const bucket = state.messagesById[conversationId] || {
          items: [],
          nextCursor: null,
          hasMore: false,
          loading: false,
        };
        const existingIds = new Set(bucket.items.map((m) => m._id || m.id));
        const deduped = messages.filter((m) => !existingIds.has(m._id || m.id));
        bucket.items = [...deduped, ...bucket.items];
        bucket.nextCursor = nextCursor;
        bucket.hasMore = Boolean(nextCursor);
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
        delete state.uploadProgressByConversationId[conversationId];
        if (!state.messagesById[conversationId]) {
          state.messagesById[conversationId] = {
            items: [],
            nextCursor: null,
            hasMore: false,
            loading: false,
          };
        }
        state.messagesById[conversationId].items.push(message);
        const conv = state.conversations.find((c) => (c._id || c.id) === conversationId);
        if (conv) {
          conv.lastMessage = message.text || message.content || '';
        }
      })
      .addCase(sendMessage.rejected, (state, action) => {
        const conversationId = action.meta?.arg?.conversationId;
        if (conversationId) delete state.uploadProgressByConversationId[conversationId];
        state.error = action.payload;
      })
      .addCase(markConversationRead.fulfilled, (state, action) => {
        const { conversationId } = action.payload;
        const conv = state.conversations.find((c) => (c._id || c.id) === conversationId);
        if (conv) {
          state.unreadTotal -= conv.unreadCount || 0;
          conv.unreadCount = 0;
        }
      })
      .addCase(markConversationRead.rejected, (state, action) => {
        state.error = action.payload;
      });
  },
});

export const {
  setActiveConversation,
  setUploadProgress,
  clearUploadProgress,
  receiveSocketMessage,
  setTypingState,
  updateReadReceipts,
  clearMessages,
} = messagesSlice.actions;

export default messagesSlice.reducer;
