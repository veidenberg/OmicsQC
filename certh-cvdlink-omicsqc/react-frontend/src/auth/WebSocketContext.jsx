//We build, we checked, we don't use that
//saving it for later use
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';

const WebSocketContext = createContext(null);

export function WebSocketProvider({ children }) {
    const { keycloak, user } = useAuth();
    const wsRef = useRef(null);
    const [lastMessage, setLastMessage] = useState(null);

    useEffect(() => {
        const token = keycloak?.token;
        console.log('WS effect fired, token:', !!token, 'user:', !!user);
        if (!token || !user) return;

        const ws = new WebSocket(`wss://${window.location.host}/api/v1/ws?token=${token}`);
        wsRef.current = ws;

        ws.onopen = () => {
            ws.send(JSON.stringify({ type: 'auth', token }));
        };
        ws.onmessage = (e) => setLastMessage(JSON.parse(e.data));
        ws.onclose = () => {
            console.log('WebSocket disconnected');
            wsRef.current = null;
        };

        return () => ws.close();
    }, [user]);

    return (
        <WebSocketContext.Provider value={{ lastMessage }}>
            {children}
        </WebSocketContext.Provider>
    );
}

export function useWS() {
    return useContext(WebSocketContext);
}