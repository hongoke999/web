import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { messagesAPI, usersAPI, connectionsAPI, profileAPI, BACKEND_URL } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';
import { MessageResponse, ChatListResponse, UserResponse, ProfileResponse } from '../../services/api';

const Messages: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedUserId = searchParams.get('user');
  
  const [chats, setChats] = useState<ChatListResponse[]>([]);
  const [selectedChat, setSelectedChat] = useState<number | null>(
    selectedUserId ? parseInt(selectedUserId) : null
  );
  const [messages, setMessages] = useState<MessageResponse[]>([]);
  const [chatUsers, setChatUsers] = useState<Record<number, UserResponse>>({});
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [typing, setTyping] = useState<number | null>(null); // User ID of who is typing (only shows for receiver)
  const [connectedUsers, setConnectedUsers] = useState<number[]>([]);
  const [lastMessages, setLastMessages] = useState<Record<number, string>>({});
  const [currentUserProfile, setCurrentUserProfile] = useState<ProfileResponse | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<Record<number, boolean>>({});
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 5;
  const reconnectDelay = 3000;
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldAutoScrollRef = useRef<boolean>(true); // Track if we should auto-scroll

  useEffect(() => {
    loadChats();
    loadConnections();
    loadCurrentUserProfile();
  }, []);

  const loadCurrentUserProfile = async () => {
    try {
      const profile = await profileAPI.getProfile();
      setCurrentUserProfile(profile);
    } catch (err) {
      console.error('Error loading current user profile:', err);
    }
  };

  const loadConnections = async () => {
    try {
      const connectedIds = await connectionsAPI.getConnections();
      setConnectedUsers(connectedIds || []);
    } catch (err) {
      console.error('Error loading connections:', err);
      setConnectedUsers([]);
    }
  };

  useEffect(() => {
    if (selectedChat) {
      shouldAutoScrollRef.current = true; // Reset auto-scroll when chat changes
      loadMessages(selectedChat, 1);
      loadChatUser(selectedChat);
      // Mark messages as read when viewing the chat
      markMessagesAsRead(selectedChat);
    }
  }, [selectedChat]);

  const markMessagesAsRead = async (otherUserId: number) => {
    try {
      // Get unread messages for this chat
      const response = await messagesAPI.getMessages(otherUserId, 1);
      const unreadMessages = response?.messages?.filter(
        (msg: MessageResponse) => msg.receiver_id === (user?.id || 0) && !msg.read
      ) || [];

      // Immediately update local state to show blue ticks (optimistic update)
      if (unreadMessages.length > 0) {
        setMessages(prev => prev.map(msg => {
          // Mark messages from the other user as read immediately
          if (msg.sender_id === otherUserId && msg.receiver_id === (user?.id || 0) && !msg.read) {
            return { ...msg, read: true, read_at: new Date().toISOString() };
          }
          return msg;
        }));
      }

      // Mark all messages from this user as read on backend (single API call)
      try {
        await messagesAPI.markAsRead(otherUserId);
      } catch (err) {
        console.error('Error marking messages as read:', err);
      }

      // Refresh chat list to update unread counts
      if (unreadMessages.length > 0) {
        loadChats();
        // Refresh messages to get the latest read status from backend
        setTimeout(() => {
          loadMessages(otherUserId, 1, false);
        }, 500);
      }
    } catch (err) {
      console.error('Error marking messages as read:', err);
    }
  };

  // Handle URL parameter for direct navigation to chat
  useEffect(() => {
    const userIdParam = searchParams.get('user');
    if (userIdParam) {
      const userId = parseInt(userIdParam);
      if (!isNaN(userId) && userId !== selectedChat) {
        setSelectedChat(userId);
        navigate(`/messages?user=${userId}`, { replace: true });
      }
    }
  }, [searchParams, navigate]);

  // Check if user is near the bottom of the messages container
  const isNearBottom = (): boolean => {
    if (!messagesContainerRef.current) return true;
    const container = messagesContainerRef.current;
    const threshold = 150; // pixels from bottom
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    return distanceFromBottom < threshold;
  };

  // Track scroll position to determine if user has scrolled up
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      // Update shouldAutoScroll based on scroll position
      shouldAutoScrollRef.current = isNearBottom();
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [selectedChat]);

  // Auto-scroll only if user is near bottom or when chat changes
  useEffect(() => {
    if (messages.length === 0) return;
    
    // Always scroll to bottom when chat changes
    if (shouldAutoScrollRef.current || !messagesContainerRef.current) {
      setTimeout(() => {
        scrollToBottom();
        shouldAutoScrollRef.current = true; // Reset after scrolling
      }, 100);
    }
  }, [messages.length, selectedChat]); // Only trigger on message count change or chat change

  // Real-time WebSocket connection for real-time chat
  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    const BACKEND_WS_URL = BACKEND_URL.replace('http://', 'ws://').replace('https://', 'wss://');
    const wsUrl = `${BACKEND_WS_URL}/ws?token=${token}`;
    
    let isMounted = true;
    let ws: WebSocket | null = null;

    const connectWebSocket = () => {
      try {
        ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('[WebSocket] Connected');
          reconnectAttemptsRef.current = 0;
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
          }
        };

        ws.onmessage = (event) => {
          if (!isMounted) return;
          
          try {
            const data = JSON.parse(event.data);
            
            if (data.type === 'new_message') {
              // Backend sends: { type: "new_message", data: { sender_id, receiver_id, message } }
              const messageData = data.data || data;
              const message = messageData.message || messageData;
              const senderId = message.sender_id || messageData.sender_id;
              const receiverId = message.receiver_id || messageData.receiver_id;
              
              if (receiverId === user.id || senderId === user.id) {
                // Refresh chat list to update order and unread counts
                loadChats();
                
                // If viewing this chat, add message immediately
                if (selectedChat === senderId || selectedChat === receiverId) {
                  setMessages(prev => {
                    // Check if message already exists
                    const exists = prev.some(m => m.id === message.id);
                    if (exists) return prev;
                    return [...prev, message];
                  });
                  // Scroll to bottom
                  setTimeout(() => scrollToBottom(), 100);
                }
              }
            } else if (data.type === 'typing') {
              // Handle typing indicators
              // Backend sends: { type: "typing", data: { sender_id, receiver_id, is_typing } }
              const typingData = data.data || data;
              const senderId = typingData.sender_id || typingData.user_id;
              const receiverId = typingData.receiver_id;
              const isTyping = typingData.is_typing;
              
              console.log('[WebSocket] Typing event received:', {
                senderId,
                receiverId,
                isTyping,
                currentUserId: user.id,
                selectedChat,
                fullData: data
              });
              
              // Only show typing if we're the receiver and viewing this chat
              if (receiverId === user.id && selectedChat === senderId && isTyping) {
                console.log('[WebSocket] Showing typing indicator for user', senderId);
                setTyping(senderId);
              } else if (!isTyping && selectedChat === senderId) {
                console.log('[WebSocket] Clearing typing indicator for user', senderId);
                setTyping(null);
              }
            } else if (data.type === 'user_online' || data.type === 'user_offline') {
              // Handle online status updates
              // Backend sends: { type: "user_online"/"user_offline", data: { user_id } }
              const statusData = data.data || data;
              const userId = statusData.user_id || data.user_id;
              const isOnline = data.type === 'user_online';
              setOnlineUsers(prev => ({ ...prev, [userId]: isOnline }));
            } else if (data.type === 'message_read') {
              // Handle read receipts
              // Backend sends: { type: "message_read", data: { reader_id, sender_id } }
              const readData = data.data || data;
              const readerId = readData.reader_id || readData.user_id;
              if (readerId === selectedChat && user.id) {
                // Mark messages as read if the other user read them
                setMessages(prev => prev.map(msg => {
                  if (msg.sender_id === user.id && msg.receiver_id === readerId && !msg.read) {
                    return { ...msg, read: true, read_at: readData.read_at || data.read_at || new Date().toISOString() };
                  }
                  return msg;
                }));
              }
            }
          } catch (err) {
            console.error('[WebSocket] Error parsing message:', err);
          }
        };

        ws.onerror = (error) => {
          console.error('[WebSocket] Error:', error);
        };

        ws.onclose = () => {
          console.log('[WebSocket] Disconnected');
          wsRef.current = null;
          
          // Attempt to reconnect if component is still mounted
          if (isMounted && reconnectAttemptsRef.current < maxReconnectAttempts) {
            reconnectAttemptsRef.current++;
            console.log(`[WebSocket] Reconnecting (attempt ${reconnectAttemptsRef.current}/${maxReconnectAttempts})...`);
            reconnectTimeoutRef.current = setTimeout(() => {
              if (isMounted) {
                connectWebSocket();
              }
            }, reconnectDelay);
          } else if (reconnectAttemptsRef.current >= maxReconnectAttempts) {
            console.error('[WebSocket] Max reconnection attempts reached');
          }
        };
      } catch (err) {
        console.error('[WebSocket] Connection error:', err);
      }
    };

    connectWebSocket();

    return () => {
      isMounted = false;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
      wsRef.current = null;
    };
  }, [user, selectedChat]);

  const loadChats = async () => {
    try {
      // Get chats with messages from backend
      const chatsData = await messagesAPI.getChats();
      const chatsWithMessages = chatsData || [];
      
      // Get all connected users (even if they haven't messaged yet)
      const connectedUserIds = await connectionsAPI.getConnections();
      
      // Create a map of existing chats by user ID
      const existingChatsMap = new Map<number, ChatListResponse>();
      chatsWithMessages.forEach(chat => {
        existingChatsMap.set(chat.other_user_id, chat);
      });
      
      // Create chat entries for all connected users
      // If a user already has a chat (with messages), use that
      // Otherwise, create a new chat entry without messages
      const allChats: ChatListResponse[] = [];
      
      // Add all connected users
      connectedUserIds.forEach(userId => {
        if (existingChatsMap.has(userId)) {
          // User already has messages, use existing chat
          allChats.push(existingChatsMap.get(userId)!);
        } else {
          // User is connected but no messages yet - create empty chat entry
          allChats.push({
            user_id: user?.id || 0,
            other_user_id: userId,
            unread_count: 0,
            // No last_message_at or last_message_id yet
          });
        }
      });
      
      // Sort chats by most recently active (last_message_at DESC)
      // Chats with messages come first, then chats without messages
      const sortedChats = [...allChats].sort((a, b) => {
        // Chats with messages should come first
        if (a.last_message_at && !b.last_message_at) return -1;
        if (!a.last_message_at && b.last_message_at) return 1;
        // Both have messages, sort by most recent
        if (a.last_message_at && b.last_message_at) {
          return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
        }
        // Neither has messages, sort by user_id as fallback
        return a.other_user_id - b.other_user_id;
      });
      
      setChats(sortedChats);
      
      // Load user info and last messages for each chat
      const userIds = sortedChats.map(c => c.other_user_id);
      const usersData = await Promise.all(
        userIds.map(async (userId) => {
          try {
            const [userData, userProfile] = await Promise.all([
              usersAPI.getUser(userId),
              usersAPI.getUserProfile(userId).catch(() => null),
            ]);
            
            // Get full name from profile if available
            let fullName = userData.name || `User ${userId}`;
            if (userProfile) {
              const profileName = `${userProfile.first_name || ''} ${userProfile.last_name || ''}`.trim();
              if (profileName) {
                fullName = profileName;
              }
            }
            
            // Get avatar URL from userData or profile
            let avatarUrl = userData.avatar_url || userProfile?.avatar_url || '';
            if (avatarUrl && !avatarUrl.startsWith('http')) {
              avatarUrl = `${BACKEND_URL}${avatarUrl}`;
            }
            
            // Create enhanced user response with full name and avatar
            const enhancedUser: UserResponse = {
              ...userData,
              name: fullName,
              avatar_url: avatarUrl,
            };
            
            return [userId, enhancedUser] as [number, UserResponse];
          } catch {
            return null;
          }
        })
      );

      const usersMap: Record<number, UserResponse> = {};
      usersData.forEach(item => {
        if (item) {
          usersMap[item[0]] = item[1];
        }
      });
      setChatUsers(usersMap);

      // Load last message previews for chats with messages
      const lastMessagesMap: Record<number, string> = {};
      await Promise.all(
        sortedChats
          .filter(chat => chat.last_message_at)
          .map(async (chat) => {
            try {
              const response = await messagesAPI.getMessages(chat.other_user_id, 1);
              const messages = response?.messages || [];
              if (messages.length > 0) {
                // Get the last message (most recent)
                const lastMsg = messages[messages.length - 1];
                lastMessagesMap[chat.other_user_id] = lastMsg.content;
              }
            } catch (err) {
              console.error(`Error loading last message for chat ${chat.other_user_id}:`, err);
            }
          })
      );
      setLastMessages(lastMessagesMap);
    } catch (err: any) {
      console.error('Error loading chats:', err);
      
      // If endpoint doesn't exist, show empty state but don't crash
      if (err.response?.status === 404 && err.config?.url?.includes('/api/messages/chats')) {
        console.warn('Messages endpoint not implemented in backend');
        setChats([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadChatUser = async (userId: number) => {
    if (chatUsers[userId]) return;
    try {
      const [userData, userProfile] = await Promise.all([
        usersAPI.getUser(userId),
        usersAPI.getUserProfile(userId).catch(() => null),
      ]);
      
      // Get full name from profile if available
      let fullName = userData.name || `User ${userId}`;
      if (userProfile) {
        const profileName = `${userProfile.first_name || ''} ${userProfile.last_name || ''}`.trim();
        if (profileName) {
          fullName = profileName;
        }
      }
      
      // Get avatar URL from userData or profile
      let avatarUrl = userData.avatar_url || userProfile?.avatar_url || '';
      if (avatarUrl && !avatarUrl.startsWith('http')) {
        avatarUrl = `${BACKEND_URL}${avatarUrl}`;
      }
      
      // Create enhanced user response with full name and avatar
      const enhancedUser: UserResponse = {
        ...userData,
        name: fullName,
        avatar_url: avatarUrl,
      };
      
      setChatUsers(prev => ({ ...prev, [userId]: enhancedUser }));
    } catch (err) {
      console.error('Error loading chat user:', err);
    }
  };

  const loadMessages = async (otherUserId: number, pageNum: number = 1, append: boolean = false) => {
    try {
      const response = await messagesAPI.getMessages(otherUserId, pageNum);
      const messages = response?.messages || [];
      
      // If we're the receiver and viewing this chat, mark received messages as read immediately
      if (otherUserId === selectedChat && user?.id) {
        const receivedMessages = messages.filter(
          (msg: MessageResponse) => msg.receiver_id === (user.id || 0) && !msg.read
        );
        
        // Optimistically mark as read in local state immediately
        if (receivedMessages.length > 0) {
          const updatedMessages = messages.map((msg: MessageResponse) => {
            if (msg.receiver_id === (user.id || 0) && !msg.read) {
              return { ...msg, read: true, read_at: new Date().toISOString() };
            }
            return msg;
          });
          
          if (append) {
            setMessages(prev => {
              const combined = [...updatedMessages, ...prev];
              // Remove duplicates by ID, keeping the most recent version
              const unique = combined.filter((msg, index, self) => 
                index === self.findIndex(m => m.id === msg.id)
              );
              return unique;
            });
          } else {
            setMessages(updatedMessages);
          }
          
          // Mark all messages from this user as read on backend (single API call)
          messagesAPI.markAsRead(otherUserId).catch(err => {
            console.error('Error marking messages as read:', err);
          });
          
          // Refresh chat list to update unread counts
          setTimeout(() => {
            loadChats();
          }, 300);
          
          setHasMore(updatedMessages.length === 50);
          setPage(pageNum);
          return;
        }
      }
      
      if (append) {
        setMessages(prev => {
          const combined = [...messages, ...prev];
          // Remove duplicates by ID
          const unique = combined.filter((msg, index, self) => 
            index === self.findIndex(m => m.id === msg.id)
          );
          return unique;
        });
      } else {
        setMessages(messages);
      }
      setHasMore(messages.length === 50);
      setPage(pageNum);
    } catch (err: any) {
      console.error('Error loading messages:', err);
      
      // If endpoint doesn't exist, show empty messages but don't crash
      if (err.response?.status === 404 && err.config?.url?.includes('/api/messages')) {
        console.warn('Messages endpoint not implemented in backend');
        setMessages([]);
      }
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedChat || sending) return;

    // Check if users are connected before attempting to send
    if (!connectedUsers.includes(selectedChat)) {
      // Refresh connections in case it was just accepted
      await loadConnections();
      
      if (!connectedUsers.includes(selectedChat)) {
        alert(
          '⚠️ Cannot Send Message\n\n' +
          'You must be connected with this user before you can send messages.\n\n' +
          'Please go to the Connections page and accept any pending connection requests,\n' +
          'or send a connection request if you haven\'t already.\n\n' +
          'Once the connection is accepted, you\'ll be able to chat!'
        );
        return;
      }
    }

    try {
      setSending(true);
      const sentMessage = await messagesAPI.sendMessage({
        receiver_id: selectedChat,
        content: newMessage.trim(),
      });
      
      // Debug: Log the sent message
      console.log('Message sent:', {
        message: sentMessage,
        sender_id: sentMessage.sender_id,
        receiver_id: sentMessage.receiver_id,
        content: sentMessage.content,
        contentLength: sentMessage.content?.length || 0,
        currentUserId: user?.id,
        matches: sentMessage.sender_id === (user?.id || 0)
      });
      
      // Add the sent message to the list immediately
      setMessages(prev => {
        // Check if message already exists (avoid duplicates)
        const exists = prev.some(m => m.id === sentMessage.id);
        if (exists) {
          console.log('Message already in list, not adding duplicate');
          return prev;
        }
        console.log('Adding sent message to list');
        return [...prev, sentMessage];
      });
      setNewMessage('');
      
      // Clear typing indicator when message is sent
      clearTypingIndicator();
      
      // Always scroll to bottom when sending a message
      shouldAutoScrollRef.current = true;
      setTimeout(() => {
        scrollToBottom();
      }, 100);
      
      await loadChats(); // Refresh chat list to update order and unread counts
      
      // Refresh messages to get the latest state from backend (ensures consistency)
      setTimeout(() => {
        loadMessages(selectedChat, 1, false);
      }, 300);
      
      if (inputRef.current) {
        inputRef.current.focus();
      }
    } catch (err: any) {
      console.error('Error sending message:', err);
      
      // Provide more helpful error messages based on the actual error
      let errorMsg = 'Failed to send message.';
      
      // Check if endpoint doesn't exist (404 on /api/messages)
      if (err.response?.status === 404) {
        // Check if it's the messages endpoint that's missing
        if (err.config?.url?.includes('/api/messages')) {
          errorMsg = 
            '⚠️ Messaging Feature Not Available\n\n' +
            'The backend message endpoints are not implemented yet.\n\n' +
            'The backend needs to add message handlers and routes for:\n' +
            '- POST /api/messages (send message)\n' +
            '- GET /api/messages/chats (get chat list)\n' +
            '- GET /api/messages/:userId (get messages)\n\n' +
            'Please contact your backend partner to implement these endpoints.';
        } else {
          errorMsg = 'User not found or connection does not exist.';
        }
      } else if (err.response?.status === 403 || err.response?.status === 400) {
        errorMsg = err.response?.data?.error || 
          'Cannot send message. You must be connected with this user.\n\n' +
          'Please check your Connections page to ensure the connection is accepted.';
      } else if (err.response?.data?.error) {
        errorMsg = err.response.data.error;
      } else if (err.code === 'ERR_NETWORK' || err.message?.includes('Network Error')) {
        errorMsg = 
          'Network Error\n\n' +
          'Unable to connect to the backend server.\n' +
          'Please make sure the backend is running.';
      } else {
        errorMsg = 'Failed to send message. Please make sure you are connected with this user.';
      }
      
      // Show error and refresh connections in case status changed
      alert(errorMsg);
      await loadConnections();
    } finally {
      setSending(false);
    }
  };

  const handleTyping = () => {
    // Send typing status via WebSocket API
    if (selectedChat && user?.id && connectedUsers.includes(selectedChat)) {
      console.log('[Typing] Sending typing status to user', selectedChat);
      
      // Send typing status to backend (which broadcasts via WebSocket)
      messagesAPI.sendTyping(selectedChat, true).catch(err => {
        console.error('[Typing] Error sending typing status:', err);
      });
      
      // Clear existing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      // Stop showing "typing" after 2 seconds of inactivity
      typingTimeoutRef.current = setTimeout(() => {
        console.log('[Typing] Auto-clearing typing status after 2s');
        messagesAPI.sendTyping(selectedChat, false).catch(err => {
          console.error('[Typing] Error clearing typing status:', err);
        });
      }, 2000);
    } else {
      console.log('[Typing] Not sending - missing requirements:', {
        selectedChat,
        userId: user?.id,
        isConnected: selectedChat ? connectedUsers.includes(selectedChat) : false
      });
    }
  };

  // Clear typing indicator when message is sent
  const clearTypingIndicator = () => {
    if (selectedChat && user?.id) {
      messagesAPI.sendTyping(selectedChat, false).catch(err => {
        console.error('Error clearing typing status:', err);
      });
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    }
  };

  // Clear typing indicator when chat changes
  useEffect(() => {
    setTyping(null);
  }, [selectedChat]);

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    // Show date and time
    if (days === 0) {
      // Today - show time only
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    } else if (days === 1) {
      // Yesterday
      return `Yesterday ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    } else if (days < 7) {
      // This week - show day and time
      return date.toLocaleDateString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    } else {
      // Older - show date and time
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined }) + 
             ' ' + date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }
  };

  const formatMessageTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) {
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    } else if (days === 1) {
      return 'Yesterday';
    } else if (days < 7) {
      return date.toLocaleDateString('en-US', { weekday: 'short' });
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
    }
  };

  const getChatUser = (chat: ChatListResponse) => {
    return chatUsers[chat.other_user_id] || {
      id: chat.other_user_id,
      name: `User ${chat.other_user_id}`,
      avatar_url: '',
    };
  };

  if (loading && chats.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-warm-white">
        <div className="text-center">
          <div className="text-xl font-semibold mb-2">Loading messages...</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)', display: 'flex', flexDirection: 'column' }}>
      <Header />

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Chat List Sidebar */}
        <div style={{ 
          width: '350px', 
          borderRight: '1px solid rgba(26, 26, 26, 0.1)',
          backgroundColor: 'rgba(255, 255, 255, 0.5)',
          overflowY: 'auto'
        }}>
          <div style={{ padding: '20px', borderBottom: '1px solid rgba(26, 26, 26, 0.1)' }}>
            <h2 className="card-title">Messages</h2>
          </div>
          
          {chats.length === 0 ? (
            <div style={{ padding: '40px 20px', textAlign: 'center' }}>
              <div className="text-4xl mb-4">💬</div>
              <p className="text-gray-600">No conversations yet</p>
              <p className="text-sm text-gray-500 mb-4">Connect with people to start messaging</p>
              <Button 
                variant="primary" 
                size="sm" 
                className="mt-4"
                onClick={() => navigate('/connections')}
              >
                View Connections
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="mt-2"
                onClick={() => navigate('/discover')}
              >
                Discover People
              </Button>
            </div>
          ) : (
            <div>
              {chats.map((chat) => {
                const chatUser = getChatUser(chat);
                return (
                  <div
                    key={chat.other_user_id}
                    onClick={() => {
                      setSelectedChat(chat.other_user_id);
                      navigate(`/messages?user=${chat.other_user_id}`);
                    }}
                    style={{
                      padding: '16px 20px',
                      borderBottom: '1px solid rgba(26, 26, 26, 0.05)',
                      cursor: 'pointer',
                      backgroundColor: selectedChat === chat.other_user_id 
                        ? 'rgba(255, 107, 74, 0.1)' 
                        : 'transparent',
                      transition: 'background-color 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      if (selectedChat !== chat.other_user_id) {
                        e.currentTarget.style.backgroundColor = 'rgba(26, 26, 26, 0.05)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (selectedChat !== chat.other_user_id) {
                        e.currentTarget.style.backgroundColor = 'transparent';
                      }
                    }}
                  >
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <div style={{ position: 'relative', flexShrink: 0 }}>
                        <div className="avatar" style={{ width: '50px', height: '50px', fontSize: '1.2rem' }}>
                          {chatUser.avatar_url ? (
                            <img src={chatUser.avatar_url} alt={chatUser.name} />
                          ) : (
                            (chatUser.name || `U${chatUser.id}`).charAt(0).toUpperCase()
                          )}
                        </div>
                        {/* Online indicator */}
                        <span style={{
                          position: 'absolute',
                          bottom: '2px',
                          right: '2px',
                          width: '12px',
                          height: '12px',
                          borderRadius: '50%',
                          backgroundColor: onlineUsers[chatUser.id] !== false ? 'var(--secondary-mint)' : 'var(--gray-400)',
                          border: '2px solid white',
                          display: 'inline-block'
                        }}></span>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <div style={{ fontWeight: 600, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {chatUser.name || `User ${chatUser.id}`}
                          </div>
                          {chat.last_message_at && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-gray)', flexShrink: 0, marginLeft: '8px' }}>
                              {formatTime(chat.last_message_at)}
                            </div>
                          )}
                        </div>
                        <div style={{ 
                          fontSize: '0.85rem', 
                          color: chat.unread_count > 0 ? 'var(--text-black)' : 'var(--text-gray)',
                          fontWeight: chat.unread_count > 0 ? 600 : 400,
                          overflow: 'hidden', 
                          textOverflow: 'ellipsis', 
                          whiteSpace: 'nowrap' 
                        }}>
                          {lastMessages[chat.other_user_id] 
                            ? lastMessages[chat.other_user_id] 
                            : chat.last_message_at 
                              ? 'Last message...' 
                              : 'No messages yet'}
                        </div>
                      </div>
                      {chat.unread_count > 0 && (
                        <div 
                          className="badge badge-primary" 
                          style={{ 
                            flexShrink: 0,
                            backgroundColor: 'var(--primary-coral)',
                            color: 'white',
                            fontWeight: 600,
                            minWidth: '24px',
                            height: '24px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '12px',
                            fontSize: '0.75rem',
                            padding: '0 8px'
                          }}
                          title={`${chat.unread_count} unread message${chat.unread_count > 1 ? 's' : ''}`}
                        >
                          {chat.unread_count > 99 ? '99+' : chat.unread_count}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Chat View */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          {selectedChat ? (
            <>
              {/* Chat Header */}
              <div style={{
                padding: '16px 20px',
                borderBottom: '1px solid rgba(26, 26, 26, 0.1)',
                backgroundColor: 'rgba(255, 255, 255, 0.9)',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <div 
                  style={{ 
                    position: 'relative',
                    cursor: 'pointer',
                    transition: 'transform 0.2s'
                  }}
                  onClick={() => navigate(`/users/${selectedChat}`)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'scale(1.05)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  <div className="avatar" style={{ width: '40px', height: '40px', fontSize: '1rem' }}>
                    {chatUsers[selectedChat]?.avatar_url ? (
                      <img src={chatUsers[selectedChat].avatar_url} alt={chatUsers[selectedChat]?.name} />
                    ) : (
                      (chatUsers[selectedChat]?.name || `U${selectedChat}`).charAt(0).toUpperCase()
                    )}
                  </div>
                  {/* Online indicator */}
                  <span style={{
                    position: 'absolute',
                    bottom: '0px',
                    right: '0px',
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--secondary-mint)',
                    border: '2px solid white',
                    display: 'inline-block'
                  }}></span>
                </div>
                <div 
                  style={{ 
                    flex: 1,
                    cursor: 'pointer'
                  }}
                  onClick={() => navigate(`/users/${selectedChat}`)}
                >
                  <div style={{ fontWeight: 600 }}>
                    {chatUsers[selectedChat]?.name || `User ${selectedChat}`}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-gray)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--secondary-mint)',
                      display: 'inline-block'
                    }}></span>
                    Online
                  </div>
                </div>
              </div>

              {/* Messages Area */}
              <div 
                ref={messagesContainerRef}
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '20px',
                  backgroundColor: 'var(--warm-white)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}
              >
                {hasMore && messages.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => loadMessages(selectedChat, page + 1, true)}
                    className="mx-auto"
                  >
                    Load Older Messages
                  </Button>
                )}
                
                {messages.length === 0 ? (
                  <div style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'column',
                    gap: '12px',
                    color: 'var(--text-gray)'
                  }}>
                    <div className="text-4xl mb-2">💬</div>
                    <div style={{ fontSize: '1rem', fontWeight: 500 }}>No messages yet</div>
                    <div style={{ fontSize: '0.85rem' }}>Start the conversation by sending a message</div>
                  </div>
                ) : (
                  messages.map((msg, index) => {
                    // Check if this message was sent by the current user
                    // Convert both to numbers for comparison
                    const currentUserId = Number(user?.id || 0);
                    const msgSenderId = Number(msg.sender_id);
                    const isOwn = msgSenderId === currentUserId;
                    
                    // Debug first few messages to see what's happening
                    if (index < 3) {
                      console.log(`Message ${index}:`, {
                        msgId: msg.id,
                        sender_id: msgSenderId,
                        receiver_id: msg.receiver_id,
                        currentUserId: currentUserId,
                        isOwn: isOwn,
                        content: msg.content.substring(0, 20)
                      });
                    }
                    
                    // Check if we should show the name (first message or sender changed from previous)
                    const prevMsg = index > 0 ? messages[index - 1] : null;
                    const showSenderName = !prevMsg || prevMsg.sender_id !== msg.sender_id;
                    
                    // Get sender name and avatar
                    let senderName = 'You';
                    let senderAvatar = '';
                    
                    if (isOwn) {
                      // Get current user's name from profile
                      if (currentUserProfile) {
                        senderName = `${currentUserProfile.first_name || ''} ${currentUserProfile.last_name || ''}`.trim() || 
                                     user?.email?.split('@')[0] || 'You';
                        senderAvatar = currentUserProfile.avatar_url || '';
                      } else {
                        senderName = user?.email?.split('@')[0] || 'You';
                      }
                    } else {
                      // Get other user's name
                      const otherUser = chatUsers[msg.sender_id] || chatUsers[selectedChat];
                      senderName = otherUser?.name || `User ${msg.sender_id}`;
                      senderAvatar = otherUser?.avatar_url || '';
                    }
                    
                    return (
                      <div
                        key={msg.id}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isOwn ? 'flex-end' : 'flex-start',
                          marginBottom: showSenderName ? '16px' : '8px'
                        }}
                      >
                        {/* Sender name and avatar */}
                        {showSenderName && (
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            marginBottom: '4px',
                            paddingLeft: isOwn ? '0' : '8px',
                            paddingRight: isOwn ? '8px' : '0',
                            justifyContent: isOwn ? 'flex-end' : 'flex-start'
                          }}>
                            {!isOwn && (
                              <div 
                                className="avatar" 
                                style={{ 
                                  width: '24px', 
                                  height: '24px', 
                                  fontSize: '0.75rem',
                                  flexShrink: 0,
                                  border: '2px solid rgba(26, 26, 26, 0.1)',
                                  cursor: 'pointer',
                                  transition: 'transform 0.2s'
                                }}
                                onClick={() => navigate(`/users/${msg.sender_id}`)}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'scale(1.1)';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'scale(1)';
                                }}
                              >
                                {senderAvatar ? (
                                  <img src={senderAvatar} alt={senderName} />
                                ) : (
                                  senderName.charAt(0).toUpperCase()
                                )}
                              </div>
                            )}
                            <span 
                              style={{
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                color: 'var(--text-gray)',
                                cursor: 'pointer',
                                textDecoration: 'underline',
                                textDecorationColor: 'transparent',
                                transition: 'text-decoration-color 0.2s'
                              }}
                              onClick={() => navigate(`/users/${isOwn ? user?.id : msg.sender_id}`)}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.textDecorationColor = 'var(--primary-coral)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.textDecorationColor = 'transparent';
                              }}
                            >
                              {senderName}
                            </span>
                            {isOwn && (
                              <div className="avatar" style={{ 
                                width: '24px', 
                                height: '24px', 
                                fontSize: '0.75rem',
                                flexShrink: 0,
                                border: '2px solid var(--primary-coral)'
                              }}>
                                {senderAvatar ? (
                                  <img src={senderAvatar.startsWith('http') ? senderAvatar : `${BACKEND_URL}${senderAvatar}`} alt={senderName} />
                                ) : (
                                  senderName.charAt(0).toUpperCase()
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        
                        {/* Message bubble */}
                        <div style={{
                          display: 'flex',
                          justifyContent: isOwn ? 'flex-end' : 'flex-start',
                          alignItems: 'flex-end',
                          gap: '8px',
                          width: '100%'
                        }}>
                          {/* Avatar for received messages (only if name not shown) */}
                          {!isOwn && !showSenderName && (
                            <div 
                              className="avatar" 
                              style={{ 
                                width: '32px', 
                                height: '32px', 
                                fontSize: '0.9rem',
                                flexShrink: 0,
                                border: '2px solid rgba(26, 26, 26, 0.1)',
                                cursor: 'pointer',
                                transition: 'transform 0.2s'
                              }}
                              onClick={() => navigate(`/users/${msg.sender_id}`)}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'scale(1.1)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'scale(1)';
                              }}
                            >
                              {senderAvatar ? (
                                <img src={senderAvatar} alt={senderName} />
                              ) : (
                                senderName.charAt(0).toUpperCase()
                              )}
                            </div>
                          )}
                          
                          <div style={{
                            maxWidth: '70%',
                            padding: '12px 16px',
                            borderRadius: isOwn 
                              ? 'var(--radius-lg) var(--radius-lg) var(--radius-lg) 4px' 
                              : 'var(--radius-lg) var(--radius-lg) 4px var(--radius-lg)',
                            backgroundColor: isOwn 
                              ? 'rgba(255, 107, 74, 0.1)' 
                              : 'rgba(255, 255, 255, 0.9)',
                            color: 'var(--text-black)',
                            boxShadow: isOwn 
                              ? '0 2px 8px rgba(255, 107, 74, 0.2)' 
                              : 'var(--shadow-sm)',
                            wordWrap: 'break-word',
                            border: isOwn ? '1px solid rgba(255, 107, 74, 0.3)' : '1px solid rgba(26, 26, 26, 0.05)',
                            position: 'relative',
                            minHeight: '20px'
                          }}>
                            <div style={{ 
                              marginBottom: '4px', 
                              lineHeight: '1.5',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              fontSize: '0.95rem',
                              color: 'var(--text-black)'
                            }}>
                              {msg.content || '(empty message)'}
                            </div>
                            <div style={{
                              fontSize: '0.7rem',
                              opacity: 0.7,
                              textAlign: isOwn ? 'right' : 'left',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              justifyContent: isOwn ? 'flex-end' : 'flex-start',
                              marginTop: '4px'
                            }}>
                              <span>{formatMessageTime(msg.created_at)}</span>
                              {isOwn && (
                                <span style={{ 
                                  marginLeft: '4px',
                                  color: msg.read ? '#2563eb' : 'var(--text-gray)',
                                  fontWeight: msg.read ? 600 : 400,
                                  fontSize: '0.85rem'
                                }}>
                                  {msg.read ? '✓✓' : '✓✓'}
                                </span>
                              )}
                            </div>
                          </div>
                          
                          {/* Avatar for sent messages (only if name not shown) */}
                          {isOwn && !showSenderName && (
                            <div className="avatar" style={{ 
                              width: '32px', 
                              height: '32px', 
                              fontSize: '0.9rem',
                              flexShrink: 0,
                              border: '2px solid var(--primary-coral)'
                            }}>
                              {senderAvatar ? (
                                <img src={senderAvatar.startsWith('http') ? senderAvatar : `${BACKEND_URL}${senderAvatar}`} alt={senderName} />
                              ) : (
                                senderName.charAt(0).toUpperCase()
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                
                <div ref={messagesEndRef} />
                
                {/* Typing indicator - simple and visible */}
                {typing === selectedChat && selectedChat && (
                  <div 
                    id="typingIndicator"
                    style={{ 
                      color: 'var(--text-black)',
                      fontStyle: 'italic',
                      fontSize: '0.9rem',
                      padding: '8px 16px',
                      minHeight: '20px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      animation: 'fadeIn 0.3s ease-in'
                    }}
                  >
                    <span style={{
                      display: 'inline-flex',
                      gap: '4px',
                      alignItems: 'center'
                    }}>
                      <span style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--text-black)',
                        animation: 'typing-dot 1.4s infinite',
                        animationDelay: '0s',
                        display: 'inline-block'
                      }}></span>
                      <span style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--text-black)',
                        animation: 'typing-dot 1.4s infinite',
                        animationDelay: '0.2s',
                        display: 'inline-block'
                      }}></span>
                      <span style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--text-black)',
                        animation: 'typing-dot 1.4s infinite',
                        animationDelay: '0.4s',
                        display: 'inline-block'
                      }}></span>
                    </span>
                    <span>
                      {chatUsers[selectedChat]?.name || `User ${selectedChat}`} is typing...
                    </span>
                  </div>
                )}
              </div>

              {/* Message Input */}
              <div style={{
                padding: '16px 20px',
                borderTop: '1px solid rgba(26, 26, 26, 0.1)',
                backgroundColor: 'rgba(255, 255, 255, 0.9)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}>
                {!connectedUsers.includes(selectedChat) && (
                  <div style={{
                    padding: '8px 12px',
                    backgroundColor: 'rgba(255, 193, 7, 0.1)',
                    border: '1px solid rgba(255, 193, 7, 0.3)',
                    borderRadius: 'var(--radius)',
                    fontSize: '0.85rem',
                    color: 'var(--text-black)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <span>⚠️</span>
                    <span>
                      You must be connected to send messages. 
                      <button
                        onClick={() => navigate('/connections')}
                        style={{
                          marginLeft: '8px',
                          color: 'var(--primary-coral)',
                          textDecoration: 'underline',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: 'inherit',
                          fontFamily: 'inherit'
                        }}
                      >
                        Check Connections
                      </button>
                    </span>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '12px' }}>
                  <input
                    ref={inputRef}
                    type="text"
                    value={newMessage}
                    onKeyDown={(e) => {
                      // Trigger typing indicator immediately on key press (before value changes)
                      // This provides real-time feedback
                      if (selectedChat && connectedUsers.includes(selectedChat)) {
                        // Only trigger if it's a character key (not special keys like Enter, Shift, etc.)
                        if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete') {
                          handleTyping();
                        }
                      }
                    }}
                    onChange={(e) => {
                      setNewMessage(e.target.value);
                      // Also trigger on change for additional reliability
                      if (e.target.value.trim().length > 0) {
                        handleTyping();
                      } else {
                        // Clear typing indicator if input is empty
                        clearTypingIndicator();
                      }
                    }}
                    onBlur={() => {
                      // Clear typing indicator when input loses focus
                      clearTypingIndicator();
                    }}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder={connectedUsers.includes(selectedChat) 
                      ? "Type a message..." 
                      : "Connect first to send messages..."}
                    style={{
                      flex: 1,
                      padding: '12px 16px',
                      border: '2px solid rgba(26, 26, 26, 0.1)',
                      borderRadius: 'var(--radius)',
                      fontSize: '1rem',
                      fontFamily: 'inherit',
                      opacity: connectedUsers.includes(selectedChat) ? 1 : 0.6
                    }}
                    disabled={sending || !connectedUsers.includes(selectedChat)}
                  />
                  <Button
                    variant="primary"
                    onClick={handleSendMessage}
                    disabled={!newMessage.trim() || sending || !connectedUsers.includes(selectedChat)}
                    loading={sending}
                  >
                    Send
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'var(--warm-white)'
            }}>
              <div style={{ textAlign: 'center' }}>
                <div className="text-4xl mb-4">💬</div>
                <h3 className="text-xl font-semibold mb-2">Select a conversation</h3>
                <p className="text-gray-600">Choose a chat from the list to start messaging</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Messages;

