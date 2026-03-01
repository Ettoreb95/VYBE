import { configureStore } from '@reduxjs/toolkit';
import userReducer from './userSlice';
import postReducer from './postSlice';
import threadReducer from './threadSlice';

const store = configureStore({
    reducer: {
        user: userReducer,
        posts: postReducer,
        threads: threadReducer,
    },
});

export default store;
