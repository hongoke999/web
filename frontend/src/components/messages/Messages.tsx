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
  const [typing, setTyping] = useState<number | null>(null);
  const [connectedUsers, setConnectedUsers] = useState<number[]>([]);
  const [lastMessages, setLastMessages] = useState<Record<number, string>>({});
  const [currentUserProfile, setCurrentUserProfile] = useState<ProfileResponse | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

      // Mark each unread message as read
      for (const msg of unreadMessages) {
        try {
          await messagesAPI.markAsRead(msg.id);
        } catch (err) {
          console.error('Error marking message as read:', err);
        }
      }

      // Refresh chat list to update unread counts
      if (unreadMessages.length > 0) {
        loadChats();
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

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Polling mechanism for real-time updates
  // Note: This is a polling fallback - true real-time requires WebSocket backend support
  useEffect(() => {
    // Poll more frequently for better responsiveness
    const pollInterval = 3000; // 3 seconds for active chat, 10 seconds when inactive
    
    const interval = setInterval(() => {
      loadChats(); // Always refresh chat list to update unread counts and order
      if (selectedChat) {
        loadMessages(selectedChat, 1, false); // Refresh messages for active chat
      }
    }, pollInterval);

    return () => clearInterval(interval);
  }, [selectedChat]);

  // TODO: Real-time WebSocket connection (to be implemented when backend supports WebSocket)
  // This will replace the polling mechanism above for real-time message updates
  // 
  // useEffect(() => {
  //   if (!user) return;
  //   
  //   const BACKEND_WS_URL = BACKEND_URL.replace('http://', 'ws://').replace('https://', 'wss://');
  //   const ws = new WebSocket(`${BACKEND_WS_URL}/ws?token=${localStorage.getItem('token')}`);
  //   
  //   ws.onopen = () => {
  //     console.log('WebSocket connected');
  //   };
  //   
  //   ws.onmessage = (event) => {
  //     try {
  //       const data = JSON.parse(event.data);
  //       if (data.type === 'new_message') {
  //         if (data.message.receiver_id === user.id || data.message.sender_id === user.id) {
  //           loadChats(); // Refresh chat list
  //           if (selectedChat === data.message.sender_id || selectedChat === data.message.receiver_id) {
  //             loadMessages(selectedChat, 1, false); // Refresh messages
  //           }
  //         }
  //       } else if (data.type === 'typing') {
  //         // Handle typing indicators
  //         setTypingUsers(prev => ({ ...prev, [data.user_id]: data.is_typing }));
  //       } else if (data.type === 'user_online') {
  //         // Handle online status updates
  //         setOnlineUsers(prev => ({ ...prev, [data.user_id]: data.is_online }));
  //       }
  //     } catch (err) {
  //       console.error('Error parsing WebSocket message:', err);
  //     }
  //   };
  //   
  //   ws.onerror = (error) => {
  //     console.error('WebSocket error:', error);
  //   };
  //   
  //   ws.onclose = () => {
  //     console.log('WebSocket disconnected');
  //   };
  //   
  //   return () => {
  //     if (ws.readyState === WebSocket.OPEN) {
  //       ws.close();
  //     }
  //   };
  // }, [user, selectedChat, loadChats, loadMessages]);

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
      
      // Debug: Log messages to see what we're getting
      console.log('Loaded messages:', {
        count: messages.length,
        currentUserId: user?.id,
        otherUserId: otherUserId,
        messages: messages.map(m => ({
          id: m.id,
          sender_id: m.sender_id,
          receiver_id: m.receiver_id,
          content: m.content.substring(0, 30) + '...',
          isOwn: m.sender_id === (user?.id || 0)
        }))
      });
      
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
      
      // Scroll to show new message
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
    // TODO: Typing indicator - in real implementation, this would use WebSocket
    if (selectedChat) {
      setTyping(selectedChat);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => {
        setTyping(null);
      }, 3000);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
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
                          backgroundColor: 'var(--secondary-mint)',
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
              <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '20px',
                backgroundColor: 'var(--warm-white)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                {/* Message count info (for debugging) */}
                {messages.length > 0 && (
                  <div style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-gray)',
                    textAlign: 'center',
                    padding: '8px',
                    backgroundColor: 'rgba(255, 255, 255, 0.5)',
                    borderRadius: 'var(--radius)',
                    marginBottom: '8px'
                  }}>
                    {messages.filter(m => Number(m.sender_id) === Number(user?.id || 0)).length} sent • {messages.filter(m => Number(m.receiver_id) === Number(user?.id || 0)).length} received
                    {' '}• Total: {messages.length} • User ID: {user?.id}
                  </div>
                )}
                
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
                              ? 'var(--primary-gradient)' 
                              : 'rgba(255, 255, 255, 0.9)',
                            color: isOwn ? 'white' : 'var(--text-black)',
                            boxShadow: isOwn 
                              ? '0 2px 8px rgba(255, 107, 74, 0.3)' 
                              : 'var(--shadow-sm)',
                            wordWrap: 'break-word',
                            border: isOwn ? 'none' : '1px solid rgba(26, 26, 26, 0.05)',
                            position: 'relative'
                          }}>
                            <div style={{ marginBottom: '4px', lineHeight: '1.5' }}>{msg.content}</div>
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
                                <span style={{ marginLeft: '4px' }}>
                                  {msg.read ? '✓✓' : '✓'}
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
                
                {typing === selectedChat && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <div style={{
                      padding: '12px 16px',
                      borderRadius: 'var(--radius-lg)',
                      backgroundColor: 'rgba(255, 255, 255, 0.9)',
                      boxShadow: 'var(--shadow-sm)',
                      fontStyle: 'italic',
                      color: 'var(--text-gray)'
                    }}>
                      {chatUsers[selectedChat]?.name || 'User'} is typing...
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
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
                    onChange={(e) => {
                      setNewMessage(e.target.value);
                      handleTyping();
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

