import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { messagesAPI, usersAPI, connectionsAPI, BACKEND_URL } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';
import { MessageResponse, ChatListResponse, UserResponse } from '../../services/api';
import { useWebSocket } from '../../hooks/useWebSocket';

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
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [typing, setTyping] = useState<number | null>(null); // User ID of who is typing (only shows for receiver)
  const [connectedUsers, setConnectedUsers] = useState<number[]>([]);
  const [lastMessages, setLastMessages] = useState<Record<number, string>>({});
  // Removed unused currentUserProfile state
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldAutoScrollRef = useRef<boolean>(true); // Track if we should auto-scroll

  // Helper function for scrolling - defined early so it can be used in WebSocket handlers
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

  // WebSocket connection for real-time updates
  const token = localStorage.getItem('token');
  const { sendTyping: wsSendTyping, connected: wsConnected } = useWebSocket(token, {
    enabled: !!user?.id,
    onMessage: (event) => {
      console.log('[WebSocket] Message event received:', event);
      
      if (event.type === 'new_message' && event.data) {
        const { message, sender_id, receiver_id } = event.data;
        
        console.log('[WebSocket] Processing new_message:', { message, sender_id, receiver_id, currentUserId: user?.id, selectedChat });
        
        // Only process if this message is for the current user
        if (message && user?.id && (sender_id === user.id || receiver_id === user.id)) {
          // Validate message structure
          if (!message.id || !message.created_at) {
            console.error('[WebSocket] Invalid message structure:', message);
            return;
          }
          
          // Check if message already exists
          setMessages(prev => {
            const exists = prev.some(m => m.id === message.id);
            if (exists) {
              console.log('[WebSocket] Message already exists, skipping:', message.id);
              return prev;
            }
            
            console.log('[WebSocket] Adding new message to list:', message.id, message);
            
            // Add new message and sort by created_at
            const updated = [...prev, message].sort((a, b) => {
              const timeA = new Date(a.created_at).getTime();
              const timeB = new Date(b.created_at).getTime();
              return timeA - timeB;
            });
            
            console.log('[WebSocket] Updated messages count:', updated.length);
            
            // Auto-scroll if user is near bottom
            if (shouldAutoScrollRef.current) {
              setTimeout(() => scrollToBottom(), 100);
            }
            
            return updated;
          });
          
          // Update chat list to reflect new message
          loadChats();
          
          // Mark as read if it's the selected chat and we're the receiver
          if (selectedChat === sender_id && receiver_id === user.id) {
            markMessagesAsRead(sender_id);
          }
        } else {
          console.log('[WebSocket] Message filtered out:', { 
            hasMessage: !!message, 
            hasUserId: !!user?.id,
            senderMatches: sender_id === user?.id,
            receiverMatches: receiver_id === user?.id,
            selectedChat,
            sender_id,
            receiver_id
          });
        }
      } else if (event.type === 'message_read' && event.data) {
        // Handle read receipts - update message read status
        const { message_ids } = event.data;
        if (message_ids && Array.isArray(message_ids)) {
          setMessages(prev => prev.map(msg => {
            if (message_ids.includes(msg.id) && msg.sender_id === user?.id) {
              return { ...msg, read: true, read_at: new Date().toISOString() };
            }
            return msg;
          }));
        }
      }
    },
    onTyping: (senderId, receiverId, isTyping) => {
      // Only show typing indicator if it's for the current chat and we're the receiver
      if (selectedChat === senderId && receiverId === user?.id) {
        setTyping(isTyping ? senderId : null);
      }
    },
    onUserOnline: (userId) => {
      // Update online status in chat list
      setChats(prev => prev.map(chat => {
        if (chat.other_user_id === userId) {
          return { ...chat, is_online: true };
        }
        return chat;
      }));
    },
    onUserOffline: (userId) => {
      // Update offline status in chat list
      setChats(prev => prev.map(chat => {
        if (chat.other_user_id === userId) {
          return { ...chat, is_online: false };
        }
        return chat;
      }));
    },
    onError: (error) => {
      console.error('[WebSocket] Connection error:', error);
    },
    onOpen: () => {
      console.log('[WebSocket] Connected - real-time updates enabled');
    },
    onClose: () => {
      console.log('[WebSocket] Disconnected - falling back to manual refresh');
    },
  });

  useEffect(() => {
    loadChats();
    loadConnections();
  }, []);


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
    if (selectedChat && selectedChat > 0 && user?.id) {
      shouldAutoScrollRef.current = true;
      setLoadingMessages(true);
      setMessages([]);
      
      loadMessages(selectedChat, 1).then(() => {
        loadChatUser(selectedChat);
        markMessagesAsRead(selectedChat);
      }).catch(err => {
        console.error('Failed to load messages:', err);
        setLoadingMessages(false);
        setMessages([]);
      });
    } else {
      setMessages([]);
      setLoadingMessages(false);
    }
  }, [selectedChat, user?.id]);

  const markMessagesAsRead = async (otherUserId: number) => {
    try {
      // Get unread messages for this chat
      const response = await messagesAPI.getMessages(otherUserId, 1);
      const unreadMessages = response?.messages?.filter(
        (msg: MessageResponse) => msg.receiver_id === (user?.id || 0) && !msg.read
      ) || [];

      // Immediately clear unread count in chat list (optimistic update)
      if (unreadMessages.length > 0) {
        setChats(prev => prev.map(chat => {
          if (chat.other_user_id === otherUserId) {
            return { ...chat, unread_count: 0 };
          }
          return chat;
        }));
      }

      // Immediately update local messages state to show blue ticks (optimistic update)
      if (unreadMessages.length > 0) {
        setMessages(prev => prev.map(msg => {
          // Mark messages from the other user as read immediately
          if (msg.sender_id === otherUserId && msg.receiver_id === (user?.id || 0) && !msg.read) {
            return { ...msg, read: true, read_at: new Date().toISOString() };
          }
          return msg;
        }));
      }

      // Mark each unread message as read on backend (async, don't wait)
      if (unreadMessages.length > 0) {
        Promise.all(
          unreadMessages.map(msg => 
            messagesAPI.markAsRead(msg.id).catch(err => {
              console.error('Error marking message as read:', err);
            })
          )
        ).then(() => {
          // Refresh chat list to sync with backend (after marking as read)
          loadChats();
        });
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

  // Track scroll position to determine if user has scrolled up and auto-load older messages
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !selectedChat || loadingOlder) return;

    let isLoading = false; // Prevent multiple simultaneous loads

    const handleScroll = () => {
      // Update shouldAutoScroll based on scroll position
      shouldAutoScrollRef.current = isNearBottom();
      
      // Auto-load older messages when user scrolls near the top
      if (hasMore && container.scrollTop < 200 && !loadingOlder && !isLoading) {
        isLoading = true;
        setLoadingOlder(true);
        loadMessages(selectedChat, page + 1, true).finally(() => {
          setLoadingOlder(false);
          isLoading = false;
        });
      }
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChat, hasMore, page, loadingOlder]);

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

  // WebSocket handles real-time updates - no polling needed
  // Fallback: Refresh messages periodically if WebSocket is disconnected
  useEffect(() => {
    if (!wsConnected && selectedChat) {
      // Fallback: Refresh messages every 5 seconds if WebSocket is not connected
      const interval = setInterval(() => {
        if (!loadingOlder && !loadingMessages && selectedChat) {
          console.log('[MESSAGES] WebSocket disconnected - refreshing messages and chat list');
          loadChats();
          loadMessages(selectedChat, 1, false).catch(err => {
            console.error('[MESSAGES] Error refreshing messages:', err);
          });
        }
      }, 5000); // 5 seconds fallback refresh
      
      return () => clearInterval(interval);
    }
  }, [wsConnected, selectedChat, loadingOlder, loadingMessages]);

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
      
      // Map backend response to frontend format, preserving is_online status
      // The backend returns ConversationResponse with is_online, but we need to merge it with our chat list
      const chatsWithOnlineStatus = allChats.map(chat => {
        // Find matching chat from backend response (if available) to get is_online
        const backendChat = chatsData.find((bc: any) => bc.other_user_id === chat.other_user_id);
        return {
          ...chat,
          is_online: backendChat?.is_online ?? false, // Preserve online status from backend
        };
      });
      
      // Sort chats by most recently active (last_message_at DESC)
      // Chats with messages come first, then chats without messages
      const sortedChats = chatsWithOnlineStatus.sort((a, b) => {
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
    if (!otherUserId || otherUserId <= 0 || !user?.id) {
      console.log('[MESSAGES] Cannot load messages: invalid userId or user not logged in', { otherUserId, userId: user?.id });
      setLoadingMessages(false);
      setLoadingOlder(false);
      setMessages([]);
      return;
    }
    
    if (append) {
      setLoadingOlder(true);
    } else {
      setLoadingMessages(true);
    }
    
    try {
      console.log('[MESSAGES] Loading messages for user:', otherUserId, 'page:', pageNum);
      const container = messagesContainerRef.current;
      const previousScrollHeight = container?.scrollHeight || 0;
      const previousScrollTop = container?.scrollTop || 0;
      
      const response = await messagesAPI.getMessages(otherUserId, pageNum);
      console.log('[MESSAGES] API response:', response);
      const messages = response?.messages || [];
      console.log('[MESSAGES] Messages received:', messages.length, messages);
      
      if (!Array.isArray(messages)) {
        console.error('[MESSAGES] Invalid response format - messages is not an array:', messages);
        setMessages([]);
        setLoadingMessages(false);
        setLoadingOlder(false);
        return;
      }
      
      const currentUserId = user.id;
      const validMessages = messages.filter(m => {
        if (!m || !m.id) {
          console.warn('[MESSAGES] Invalid message object:', m);
          return false;
        }
        return (m.sender_id === currentUserId && m.receiver_id === otherUserId) ||
               (m.sender_id === otherUserId && m.receiver_id === currentUserId);
      });
      
      console.log('[MESSAGES] Valid messages after filtering:', validMessages.length, validMessages);
      
      const sortedMessages = [...validMessages].sort((a, b) => {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      });
      
      console.log('[MESSAGES] Sorted messages:', sortedMessages.length, sortedMessages);
      
      if (!append) {
        console.log('[MESSAGES] Setting messages in state:', sortedMessages.length, 'messages');
        if (sortedMessages.length > 0) {
          console.log('[MESSAGES] First message:', sortedMessages[0]);
          console.log('[MESSAGES] Last message:', sortedMessages[sortedMessages.length - 1]);
        }
        
        setMessages(sortedMessages);
        setHasMore(messages.length === 50);
        setPage(pageNum);
        setLoadingMessages(false);
        
        // Force a re-render check
        setTimeout(() => {
          console.log('[MESSAGES] State after setMessages - checking if messages are visible');
          shouldAutoScrollRef.current = true;
          scrollToBottom();
        }, 100);
        return;
      }
      
      // Mark received messages as read
      if (otherUserId === selectedChat && user.id) {
        const receivedMessages = messages.filter(
          (msg: MessageResponse) => msg.receiver_id === user.id && !msg.read
        );
        
        if (receivedMessages.length > 0) {
          setChats(prev => prev.map(chat => 
            chat.other_user_id === otherUserId ? { ...chat, unread_count: 0 } : chat
          ));
          
          Promise.all(
            receivedMessages.map(msg => 
              messagesAPI.markAsRead(msg.id).catch(() => {})
            )
          ).then(() => loadChats());
        }
      }
      
      if (append) {
        const reversedOlderMessages = [...messages].reverse();
        setMessages(prev => {
          const combined = [...reversedOlderMessages, ...prev];
          const unique = combined.filter((msg, index, self) => 
            index === self.findIndex(m => m.id === msg.id)
          );
          const sorted = unique.sort((a, b) => 
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          );
          
          setTimeout(() => {
            if (container) {
              const newScrollHeight = container.scrollHeight;
              const scrollDifference = newScrollHeight - previousScrollHeight;
              container.scrollTop = previousScrollTop + scrollDifference;
            }
          }, 0);
          
          return sorted;
        });
      }
      
      setHasMore(messages.length === 50);
      setPage(pageNum);
      setLoadingOlder(false);
      setLoadingMessages(false);
    } catch (err: any) {
      setLoadingOlder(false);
      setLoadingMessages(false);
      console.error('[MESSAGES] Error loading messages:', err);
      console.error('[MESSAGES] Error details:', {
        status: err.response?.status,
        statusText: err.response?.statusText,
        data: err.response?.data,
        message: err.message,
        url: err.config?.url,
        method: err.config?.method
      });
      
      // Show user-friendly error message
      if (err.response?.status === 403) {
        console.error('[MESSAGES] 403 Forbidden - Users may not be connected or profile incomplete');
      } else if (err.response?.status === 404) {
        console.error('[MESSAGES] 404 Not Found - User not found or no connection');
      } else if (err.response?.status === 401) {
        console.error('[MESSAGES] 401 Unauthorized - Authentication required');
      }
      
      // Don't clear messages on error - keep existing messages if any
      // Only clear if this was the initial load (not append)
      if (!append) {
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
      
      // Add sent message to the list immediately (optimistic update)
      setMessages(prev => {
        const exists = prev.some(m => m.id === sentMessage.id);
        if (exists) return prev;
        // Sort by created_at to maintain order
        const updated = [...prev, sentMessage].sort((a, b) => {
          const timeA = new Date(a.created_at).getTime();
          const timeB = new Date(b.created_at).getTime();
          return timeA - timeB;
        });
        return updated;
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
      }, 500);
      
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
    // Send typing indicator via WebSocket
    if (selectedChat && user?.id && wsConnected) {
      // Send typing indicator via WebSocket
      wsSendTyping(selectedChat, true);
      
      // Clear existing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      // Stop showing "typing" after 2 seconds of inactivity
      typingTimeoutRef.current = setTimeout(() => {
        wsSendTyping(selectedChat, false);
      }, 2000);
    } else {
      console.log('[Typing] Not sending - missing requirements:', {
        selectedChat,
        userId: user?.id,
        wsConnected
      });
    }
  };

  // Clear typing indicator when message is sent
  const clearTypingIndicator = () => {
    if (selectedChat && user?.id && wsConnected) {
      wsSendTyping(selectedChat, false);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    }
  };

  // Typing indicator is now handled via WebSocket in useWebSocket hook
  // Clear typing indicator when chat changes
  useEffect(() => {
    setTyping(null);
  }, [selectedChat]);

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
        {/* Chat List Sidebar - Conversations */}
        <div style={{ 
          width: '350px', 
          borderRight: '1px solid rgba(26, 26, 26, 0.1)',
          backgroundColor: 'rgba(255, 255, 255, 0.5)',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column'
        }}>
          <div style={{ padding: '20px', borderBottom: '1px solid rgba(26, 26, 26, 0.1)', flexShrink: 0 }}>
            <h2 className="card-title" style={{ margin: 0 }}>Conversations</h2>
            {chats.length > 0 && (
              <p style={{ fontSize: '0.875rem', color: 'var(--text-gray)', marginTop: '4px', marginBottom: 0 }}>
                {chats.length} {chats.length === 1 ? 'conversation' : 'conversations'}
              </p>
            )}
          </div>
          
          <div style={{ flex: 1, overflowY: 'auto' }}>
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
                      const userId = chat.other_user_id;
                      if (userId && userId > 0) {
                        setSelectedChat(userId);
                        navigate(`/messages?user=${userId}`, { replace: true });
                      }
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
                          backgroundColor: (chatUser as any).is_online ? 'var(--secondary-mint)' : 'var(--gray-400)',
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
                  {(() => {
                    const selectedChatData = chats.find(c => c.other_user_id === selectedChat);
                    const isOnline = selectedChatData?.is_online ?? false;
                    return (
                      <span style={{
                        position: 'absolute',
                        bottom: '0px',
                        right: '0px',
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        backgroundColor: isOnline ? 'var(--secondary-mint)' : 'var(--gray-400)',
                        border: '2px solid white',
                        display: 'inline-block'
                      }}></span>
                    );
                  })()}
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
                    {(() => {
                      const selectedChatData = chats.find(c => c.other_user_id === selectedChat);
                      const isOnline = selectedChatData?.is_online ?? false;
                      return (
                        <>
                          <span style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: isOnline ? 'var(--secondary-mint)' : 'var(--gray-400)',
                            display: 'inline-block'
                          }}></span>
                          {isOnline ? 'Online' : 'Offline'}
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Messages Area */}
              <div 
                ref={messagesContainerRef}
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  overflowX: 'hidden',
                  padding: '0',
                  backgroundColor: 'var(--warm-white)',
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: 0  // Important for flex scrolling
                }}
              >
                {hasMore && messages.length > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (!loadingOlder) {
                          loadMessages(selectedChat, page + 1, true);
                        }
                      }}
                      disabled={loadingOlder}
                      className="mx-auto"
                    >
                      {loadingOlder ? 'Loading...' : 'Load Older Messages'}
                    </Button>
                  </div>
                )}
                
                {loadingMessages ? (
                  <div style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'column',
                    gap: '12px',
                    color: 'var(--text-gray)'
                  }}>
                    <div className="text-2xl mb-2">⏳</div>
                    <div style={{ fontSize: '1rem', fontWeight: 500 }}>Loading messages...</div>
                  </div>
                ) : (
                  <>
                    {messages.length === 0 ? (
                      <div style={{
                        flex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexDirection: 'column',
                        gap: '12px',
                        color: 'var(--text-gray)',
                        padding: '20px'
                      }}>
                        <div style={{ fontSize: '0.9rem' }}>No messages in this conversation yet.</div>
                        <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>
                          Start the conversation by sending a message below
                        </div>
                      </div>
                    ) : (
                      <>
                        <div 
                          style={{ 
                            width: '100%', 
                            padding: '16px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px'
                          }}
                        >
                          {messages.map((msg) => {
                            const isOwn = msg.sender_id === user?.id;
                            const messageContent = msg.content || '';
                            
                            // Skip empty messages without IDs (shouldn't happen, but safety check)
                            if (!msg.id) {
                              console.warn('[MESSAGES] Skipping message without ID:', msg);
                              return null;
                            }
                            
                            return (
                              <div 
                                key={msg.id} 
                                style={{ 
                                  padding: '12px 16px', 
                                  border: '1px solid #ccc', 
                                  marginBottom: '10px',
                                  borderRadius: '8px',
                                  backgroundColor: isOwn ? 'rgba(255, 107, 74, 0.15)' : 'rgba(255, 255, 255, 0.95)',
                                  marginLeft: isOwn ? '20%' : '0',
                                  marginRight: isOwn ? '0' : '20%',
                                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                  wordWrap: 'break-word',
                                  wordBreak: 'break-word'
                                }}
                              >
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-gray)', marginBottom: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <strong style={{ color: 'var(--text-black)' }}>
                                    {isOwn ? 'You' : chatUsers[msg.sender_id]?.name || `User ${msg.sender_id}`}
                                  </strong>
                                  <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>
                                    {new Date(msg.created_at).toLocaleTimeString('en-US', { 
                                      hour: 'numeric', 
                                      minute: '2-digit',
                                      hour12: true 
                                    })}
                                  </span>
                                </div>
                                <div style={{ 
                                  fontSize: '0.95rem', 
                                  lineHeight: '1.5',
                                  color: 'var(--text-black)',
                                  whiteSpace: 'pre-wrap',
                                  wordWrap: 'break-word',
                                  minHeight: '20px'
                                }}>
                                  {messageContent.trim() || <span style={{ fontStyle: 'italic', opacity: 0.6 }}>(empty message)</span>}
                                </div>
                                {isOwn && (
                                  <div style={{ 
                                    fontSize: '0.7rem', 
                                    color: msg.read ? '#2563eb' : 'var(--text-gray)', 
                                    marginTop: '6px',
                                    textAlign: 'right'
                                  }}>
                                    {msg.read ? '✓✓ Read' : '✓ Sent'}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        {/* Scroll anchor for auto-scroll */}
                        <div ref={messagesEndRef} />
                      </>
                    )}
                  </>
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

