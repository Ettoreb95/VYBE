import React, { useState, useEffect, useCallback, useRef } from 'react';

/**
 * ActivityIndicator Component
 * 
 * Displays a visual indicator in the bottom-right corner that changes color based on user activity.
 * - Green: Activity detected (navigation, scroll, click, etc.)
 * - Yellow: "New Thread" mode (Do Not Disturb)
 * - Gray: Idle
 */
const ActivityIndicator = () => {
    const [status, setStatus] = useState('idle'); // 'idle', 'active', 'dnd'
    const statusRef = useRef('idle');
    const frameRef = useRef(null);
    const idleTimeoutRef = useRef(null);
    const lastActivityRef = useRef(0);

    // Update state with requestAnimationFrame to prevent lag
    const updateStatus = useCallback((newStatus) => {
        if (statusRef.current === newStatus) return;
        
        // DND mode overrides automatic 'active' updates
        if (statusRef.current === 'dnd' && newStatus === 'active') return;

        if (frameRef.current) cancelAnimationFrame(frameRef.current);

        frameRef.current = requestAnimationFrame(() => {
            statusRef.current = newStatus;
            setStatus(newStatus);
        });
    }, []);

    // Expose public method globally
    useEffect(() => {
        window.setActivityIndicatorState = (newState) => {
            if (['idle', 'active', 'dnd'].includes(newState)) {
                // If manually setting DND, we allow it.
                // If manually setting active/idle, we allow it (unless currently in DND and setting active via auto-logic, but this is manual)
                // We trust manual calls override or respect logic as needed. 
                // To be safe, if setting 'dnd', we force it.
                // If setting 'active' or 'idle', we allow it, effectively exiting DND if we were in it.
                updateStatus(newState);
                
                // If manually setting active, restart idle timer
                if (newState === 'active') {
                    resetIdleTimer();
                }
            } else {
                console.warn('[ActivityIndicator] Invalid state:', newState);
            }
        };

        return () => {
            delete window.setActivityIndicatorState;
        };
    }, [updateStatus, resetIdleTimer]);

    const resetIdleTimer = useCallback(() => {
        if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
        
        // Auto-revert to idle after 2 seconds of inactivity (if not in DND)
        idleTimeoutRef.current = setTimeout(() => {
            if (statusRef.current !== 'dnd') {
                updateStatus('idle');
            }
        }, 2000);
    }, [updateStatus]);

    // Event handler for user activity
    const handleActivity = useCallback(() => {
        // Debounce/Throttle logic: 300ms
        const now = Date.now();
        if (now - lastActivityRef.current < 300) return;
        lastActivityRef.current = now;

        if (statusRef.current !== 'dnd') {
            updateStatus('active');
            resetIdleTimer();
        }
    }, [updateStatus, resetIdleTimer]);

    // Setup event listeners
    useEffect(() => {
        const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
        
        // Add listeners with passive option for performance
        events.forEach(event => window.addEventListener(event, handleActivity, { passive: true }));

        // MutationObserver for DOM changes
        const observer = new MutationObserver(handleActivity);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true });

        return () => {
            events.forEach(event => window.removeEventListener(event, handleActivity));
            observer.disconnect();
            if (frameRef.current) cancelAnimationFrame(frameRef.current);
            if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
        };
    }, [handleActivity]);

    // Determine visual properties based on state
    const getColorClass = () => {
        switch (status) {
            case 'dnd': return 'bg-yellow-400 border-yellow-200'; // Yellow for New Thread
            case 'active': return 'bg-green-500 border-white';    // Green for Activity
            default: return 'bg-gray-400 border-gray-200';        // Gray for Idle
        }
    };

    const getLabel = () => {
        switch (status) {
            case 'dnd': return 'Modalità Non Disturbare: Scrittura nuovo thread in corso';
            case 'active': return 'Attività rilevata';
            default: return 'Inattivo';
        }
    };

    return (
        <div 
            className={`fixed bottom-4 right-4 w-6 h-6 rounded-full shadow-lg border-2 transition-colors duration-200 z-50 ${getColorClass()}`}
            role="status"
            aria-live="polite"
            aria-label={getLabel()}
            title={getLabel()}
        />
    );
};

export default ActivityIndicator;
