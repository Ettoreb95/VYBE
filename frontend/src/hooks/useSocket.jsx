import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { io } from 'socket.io-client';
import { config } from '../config';
import { logoutUser } from '../redux/userSlice';
import { useToast } from '../components/ToastProvider';
import { incrementNotificationCount, setNotificationCount } from '../redux/userSlice';
import PropTypes from 'prop-types';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
    const dispatch = useDispatch();
    const { currentUser } = useSelector(state => state.user);
    const { addToast } = useToast();
    const [onlineUsers, setOnlineUsers] = useState([]);
    const socketRef = useRef(null);

    useEffect(() => {
        // Skip socket connection on preview routes
        if (window.location.pathname.startsWith('/preview-')) return;

        // Handle Demo User - Mock Socket Behavior
        if (currentUser?._id === 'mock-user-1') {
            console.log('Demo User detected: skipping socket connection and using mock data');
            setOnlineUsers(['mock-user-2', 'mock-user-3', 'mock-user-4']); // Mock online users IDs
            return;
        }

        if (!currentUser) {
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
                setOnlineUsers([]);
            }
            return;
        }

        if (socketRef.current) return;

        const socketUrl = config.serverUrl.replace(/\/api(\/v\d+)?$/, '');
        
        const socket = io(socketUrl, {
            withCredentials: true,
            reconnectionAttempts: 5,
            autoConnect: true
        });

        socketRef.current = socket;

        socket.on('connect', () => {
            console.log('Socket connected:', socket.id);
        });

        socket.on('getOnlineUsers', (users) => {
            setOnlineUsers(users);
        });

        socket.on('newNotification', (notification) => {
            addToast(notification.message || 'Nuova notifica', 'info');
            dispatch(incrementNotificationCount());
        });
        
        socket.on('notificationRead', (payload) => {
            // payload may contain { count } or just signal to reset
            if (typeof payload?.count === 'number') {
                dispatch(setNotificationCount(payload.count));
            } else {
                dispatch(setNotificationCount(0));
            }
        });
        
        socket.on('connect_error', (err) => {
            console.error('Socket connection error:', err);
            if (err.message && (err.message.includes('Authentication error') || err.message.includes('Token missing'))) {
                console.warn('Socket authentication failed. Logging out...');
                dispatch(logoutUser());
            }
        });

        socket.on('disconnect', () => {
            console.log('Socket disconnected');
        });

        return () => {
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
            }
        };
    }, [currentUser, dispatch, addToast]);

    return (
        <SocketContext.Provider value={{ socket: socketRef.current, onlineUsers }}>
            {children}
        </SocketContext.Provider>
    );
};

export const useSocket = () => {
    return useContext(SocketContext);
};

export default useSocket;

SocketProvider.propTypes = {
  children: PropTypes.node,
};
