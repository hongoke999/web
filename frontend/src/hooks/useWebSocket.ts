import { useEffect, useRef, useCallback } from 'react';

export interface WebSocketEvent {
  type: string;
  data: any;
  timestamp?: string;
}

export interface UseWebSocketOptions {
  onMessage?: (event: WebSocketEvent) => void;
  onTyping?: (senderId: number, receiverId: number, isTyping: boolean) => void;
  onUserOnline?: (userId: number) => void;
  onUserOffline?: (userId: number) => void;
  onError?: (error: Event) => void;
  onOpen?: () => void;
  onClose?: () => void;
  enabled?: boolean;
}

export const useWebSocket = (token: string | null, options: UseWebSocketOptions = {}) => {
  const {
    onMessage,
    onTyping,
    onUserOnline,
    onUserOffline,
    onError,
    onOpen,
    onClose,
    enabled = true,
  } = options;

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const isManualCloseRef = useRef(false);

  const connect = useCallback(() => {
    if (!token || !enabled) {
      return;
    }

    // Close existing connection if any
    if (wsRef.current) {
      isManualCloseRef.current = false;
      wsRef.current.close();
      wsRef.current = null;
    }

    // Determine WebSocket URL
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsHost = (import.meta as any).env?.MODE === 'development' 
      ? 'localhost:8080' 
      : window.location.host;
    const wsUrl = `${wsProtocol}//${wsHost}/ws?token=${token}`;

    console.log('[WebSocket] Connecting to:', wsUrl.replace(token, 'TOKEN'));

    try {
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log('[WebSocket] Connected successfully');
        reconnectAttemptsRef.current = 0;
        if (onOpen) {
          onOpen();
        }
      };

      ws.onmessage = (event) => {
        try {
          const data: WebSocketEvent = JSON.parse(event.data);
          console.log('[WebSocket] Received event:', data.type, data);

          // Handle different event types
          switch (data.type) {
            case 'new_message':
              if (onMessage) {
                onMessage(data);
              }
              break;

            case 'typing':
              if (onTyping && data.data) {
                const { sender_id, receiver_id, is_typing } = data.data;
                if (sender_id && receiver_id !== undefined) {
                  onTyping(sender_id, receiver_id, is_typing);
                }
              }
              break;

            case 'user_online':
              if (onUserOnline && data.data?.user_id) {
                onUserOnline(data.data.user_id);
              }
              break;

            case 'user_offline':
              if (onUserOffline && data.data?.user_id) {
                onUserOffline(data.data.user_id);
              }
              break;

            case 'message_read':
              // Handle read receipts if needed
              if (onMessage) {
                onMessage(data);
              }
              break;

            default:
              console.log('[WebSocket] Unknown event type:', data.type);
              if (onMessage) {
                onMessage(data);
              }
          }
        } catch (err) {
          console.error('[WebSocket] Error parsing message:', err, event.data);
        }
      };

      ws.onerror = (error) => {
        console.error('[WebSocket] Error:', error);
        if (onError) {
          onError(error);
        }
      };

      ws.onclose = (event) => {
        console.log('[WebSocket] Connection closed:', event.code, event.reason);
        wsRef.current = null;

        if (onClose) {
          onClose();
        }

        // Auto-reconnect if not manually closed and enabled
        if (!isManualCloseRef.current && enabled && token) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000); // Exponential backoff, max 30s
          reconnectAttemptsRef.current++;
          console.log(`[WebSocket] Reconnecting in ${delay}ms (attempt ${reconnectAttemptsRef.current})...`);
          
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, delay);
        }
      };

      wsRef.current = ws;
    } catch (err) {
      console.error('[WebSocket] Connection error:', err);
      if (onError) {
        onError(err as Event);
      }
    }
  }, [token, enabled, onMessage, onTyping, onUserOnline, onUserOffline, onError, onOpen, onClose]);

  const disconnect = useCallback(() => {
    isManualCloseRef.current = true;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  const sendTyping = useCallback((receiverId: string | number, isTyping: boolean) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.warn('[WebSocket] Cannot send typing indicator: connection not open');
      // Fallback: Use HTTP API if WebSocket is not available
      if (isTyping) {
        // Try to send via HTTP API as fallback
        fetch('/api/chat/typing', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({
            receiver_id: receiverId,
            is_typing: isTyping,
          }),
        }).catch(err => console.error('[WebSocket] Fallback HTTP typing failed:', err));
      }
      return;
    }

    try {
      const event = {
        type: 'typing',
        data: {
          receiver_id: receiverId,
          is_typing: isTyping,
        },
      };
      wsRef.current.send(JSON.stringify(event));
      console.log('[WebSocket] Sent typing indicator:', event);
    } catch (err) {
      console.error('[WebSocket] Error sending typing indicator:', err);
    }
  }, [token]);

  // Connect on mount and when token/enabled changes
  useEffect(() => {
    if (token && enabled) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [token, enabled, connect, disconnect]);

  return {
    connected: wsRef.current?.readyState === WebSocket.OPEN,
    sendTyping,
    disconnect,
    reconnect: connect,
  };
};

