import { createSlice } from '@reduxjs/toolkit';

const initialState = {
    conversations: [],        // lista conversazioni
    activeConversationId: null,
    messages: {},             // { conversationId: [...messages] }
    unreadCount: 0,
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
        setUnreadCount: (state, action) => {
            state.unreadCount = action.payload;
        },
        addMessage: (state, action) => {
            const { conversationId, message } = action.payload;
            if (!state.messages[conversationId]) {
                state.messages[conversationId] = [];
            }
            state.messages[conversationId].push(message);
        },
        setConversations: (state, action) => {
            state.conversations = action.payload;
        },
        clearMessages: (state) => {
            state.messages = {};
            state.activeConversationId = null;
            state.conversations = [];
            state.unreadCount = 0;
            state.error = null;
        }
    }
});

export const {
    setActiveConversation,
    setUnreadCount,
    addMessage,
    setConversations,
    clearMessages
} = messagesSlice.actions;

export default messagesSlice.reducer;
