import { configureStore } from '@reduxjs/toolkit';
import userReducer from './userSlice';
import postReducer from './postSlice';
import threadReducer from './threadSlice';
import messagesReducer from './messagesSlice';

const store = configureStore({
    reducer: {
        user: userReducer,
        posts: postReducer,
        threads: threadReducer,
        messages: messagesReducer,
    },
});

export default store;
