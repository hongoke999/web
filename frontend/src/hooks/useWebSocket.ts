import { useEffect, useRef, useState } from 'react';

export const useWebSocket = (url: string | null) => {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<any>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Helper to rewrite /ws -> /api/ws and preserve host/query
  const normalizeWsUrl = (raw: string): string => {
    try {
      const parsed = new URL(raw);
      if (parsed.pathname === '/ws' || parsed.pathname.startsWith('/ws/')) {
        parsed.pathname = parsed.pathname.replace(/^\/ws/, '/api/ws');
      }
      return parsed.toString();
    } catch {
      if (raw.startsWith('/ws')) {
        const loc = window.location;
        const protocol = loc.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${protocol}//${loc.host}/api${raw}`;
      }
      return raw;
    }
  };

  useEffect(() => {
    if (!url) return;

    const connect = () => {
      try {
        const finalUrl = normalizeWsUrl(url);
        const ws = new WebSocket(finalUrl);
        
        ws.onopen = () => {
          setIsConnected(true);
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
          }
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            setLastMessage(data);
          } catch (err) {
            console.error('Error parsing WebSocket message:', err);
          }
        };

        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
        };

        ws.onclose = () => {
          setIsConnected(false);
          // Reconnect after 3 seconds
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, 3000);
        };

        setSocket(ws);
      } catch (error) {
        console.error('Failed to create WebSocket:', error);
      }
    };

    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (socket) {
        socket.close();
      }
    };
  }, [url]);

  const sendMessage = (data: any) => {
    if (socket && isConnected) {
      socket.send(JSON.stringify(data));
    }
  };

  return { socket, isConnected, lastMessage, sendMessage };
};