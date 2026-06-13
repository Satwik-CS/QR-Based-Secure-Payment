import { useEffect, useRef } from 'react';

/**
 * Custom React hook to establish and maintain a real-time WebSocket connection to the backend.
 * 
 * @param {function} onMessage - Callback function triggered when a new WS event arrives.
 */
export function useWebSocket(onMessage) {
  const wsRef = useRef(null);
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    let reconnectTimeout = null;
    let isMounted = true;

    // Use current page origin and protocol, replacing http/https with ws/wss.
    // Vite config proxies '/ws' requests to ws://localhost:3001
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socketUrl = `${protocol}//${window.location.host}/ws`;

    const connect = () => {
      console.log(`[WEBSOCKET] Attempting connection to: ${socketUrl}`);
      
      const socket = new WebSocket(socketUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        console.log('[WEBSOCKET] Connected to real-time status stream.');
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('[WEBSOCKET MESSAGE RECEIVED]', data);
          if (onMessageRef.current) {
            onMessageRef.current(data);
          }
        } catch (error) {
          console.error('[WEBSOCKET] Failed to parse message JSON:', error.message);
        }
      };

      socket.onclose = (e) => {
        if (!isMounted) return;
        
        console.log(`[WEBSOCKET] Connection closed (code: ${e.code}). Attempting reconnect in 3s...`);
        reconnectTimeout = setTimeout(() => {
          connect();
        }, 3000);
      };

      socket.onerror = (error) => {
        console.error('[WEBSOCKET ERROR] WebSocket encountered an error:', error);
        socket.close(); // Trigger close flow to handle reconnect
      };
    };

    connect();

    return () => {
      isMounted = false;
      if (wsRef.current) {
        // Remove close listener to prevent loop during unmount
        wsRef.current.onclose = null;
        wsRef.current.close();
        console.log('[WEBSOCKET] Disconnected and closed socket.');
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
    };
  }, []);

  // Return send message helper (not needed for this app but good practice)
  const sendMessage = (data) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    } else {
      console.warn('[WEBSOCKET] Cannot send message: WebSocket is not open.');
    }
  };

  return { sendMessage };
}
