import { useEffect, useState, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { io } from 'socket.io-client';
import { config } from '../config';
import useCurrentUser from './useCurrentUser';
import { useToast } from '../components/ToastProvider';
import { logoutUser } from '../redux/userSlice';

const useSocket = () => {
    const dispatch = useDispatch();
    const { currentUser } = useCurrentUser();
    const { addToast } = useToast();
    const [onlineUsers, setOnlineUsers] = useState([]);
    const socketRef = useRef(null);

    useEffect(() => {
        // Se non c'è utente, disconnetti e pulisci
        if (!currentUser) {
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
                setOnlineUsers([]);
            }
            return;
        }

        // Se già connesso, non fare nulla (ma aggiorna listener se necessario? no, socketRef è stabile)
        if (socketRef.current) return;

        // Rimuovi /api dall'URL se presente, Socket.IO di solito è sulla root o su path specifico
        // Assumiamo che il backend serva socket.io sulla root o su path default
        const socketUrl = config.serverUrl.replace('/api', '');
        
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

        // Eventi di notifica realtime
        socket.on('newNotification', (notification) => {
            // Esempio: { message: "Tizio ti ha seguito", type: "info" }
            addToast(notification.message || 'Nuova notifica', 'info');
        });
        
        socket.on('connect_error', (err) => {
            console.error('Socket connection error:', err);
            // Se l'errore è di autenticazione (token scaduto o mancante), fai logout
            if (err.message && (err.message.includes('Authentication error') || err.message.includes('Token missing'))) {
                console.warn('Socket authentication failed. Logging out...');
                dispatch(logoutUser());
            }
        });

        socket.on('disconnect', () => {
            console.log('Socket disconnected');
        });

        // Cleanup on unmount or user change
        return () => {
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
            }
        };
    }, [currentUser, addToast, dispatch]);

    return { socket: socketRef.current, onlineUsers };
};

export default useSocket;
