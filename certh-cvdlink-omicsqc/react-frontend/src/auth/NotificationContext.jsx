import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { getUnviewedTasks } from '../services/apiservice';

const NotificationContext = createContext();

export function NotificationProvider({ children }) {
    const { user } = useAuth();
    const [unviewedCount, setUnviewedCount] = useState(0);

    useEffect(() => {
        if (!user) return;

        async function fetchCount() {
            try {
                const req = await getUnviewedTasks()
                //console.log('from notifications',req)
                if (req.success) {
                    setUnviewedCount(req.data)
                } else {
                    console.log('Error fetching notifications data:', req);
                    setUnviewedCount(0)
                }
            } catch (error) {
                console.log('Error fetching notifications data:', error);
                setUnviewedCount(0)
            }
        }
        fetchCount();
        const interval = setInterval(fetchCount, 10000);
        return () => clearInterval(interval);
    }, [user]);

    return (
        <NotificationContext.Provider value={{ unviewedCount, setUnviewedCount }}>
            {children}
        </NotificationContext.Provider>
    );
}

export const useNotifications = () => useContext(NotificationContext);
