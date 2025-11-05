import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { messagesAPI, usersAPI, connectionsAPI } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';
import { MessageResponse, ChatListResponse, UserResponse } from '../../services/api';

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
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    if (selectedChat) {
      loadMessages(selectedChat, 1);
      loadChatUser(selectedChat);
    }
  }, [selectedChat]);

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

  // Polling mechanism for real-time updates (fallback until WebSocket is implemented)
  useEffect(() => {
    // Note: Backend WebSocket server needs to be implemented
    // For now, we'll use a longer polling interval as fallback
    // This will be replaced with WebSocket once backend is ready
    const pollInterval = 30000; // 30 seconds fallback (reduced from 5 seconds)
    
    const interval = setInterval(() => {
      loadChats();
      if (selectedChat) {
        loadMessages(selectedChat, 1, false);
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
      const chatsData = await messagesAPI.getChats();
      const chats = chatsData || [];
      
      // Sort chats by most recently active (last_message_at DESC, then by updated_at)
      const sortedChats = [...chats].sort((a, b) => {
        // Chats with messages should come first
        if (a.last_message_at && !b.last_message_at) return -1;
        if (!a.last_message_at && b.last_message_at) return 1;
        // Both have messages, sort by most recent
        if (a.last_message_at && b.last_message_at) {
          return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
        }
        // Neither has messages, sort by other criteria (user_id as fallback)
        return a.other_user_id - b.other_user_id;
      });
      
      setChats(sortedChats);
      
      // Load user info for each chat
      const userIds = sortedChats.map(c => c.other_user_id);
      const usersData = await Promise.all(
        userIds.map(async (userId) => {
          try {
            const userData = await usersAPI.getUser(userId);
            return [userId, userData] as [number, UserResponse];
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
      const userData = await usersAPI.getUser(userId);
      setChatUsers(prev => ({ ...prev, [userId]: userData }));
    } catch (err) {
      console.error('Error loading chat user:', err);
    }
  };

  const loadMessages = async (otherUserId: number, pageNum: number = 1, append: boolean = false) => {
    try {
      const response = await messagesAPI.getMessages(otherUserId, pageNum);
      const messages = response?.messages || [];
      if (append) {
        setMessages(prev => [...messages, ...prev]);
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
      
      setMessages(prev => [...prev, sentMessage]);
      setNewMessage('');
      await loadChats(); // Refresh chat list to update order
      scrollToBottom(); // Scroll to show new message
      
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
              <Button 
                variant="primary" 
                size="sm" 
                className="mt-4"
                onClick={() => navigate('/connections')}
              >
                Connect with People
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
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-gray)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {chat.last_message_at ? 'Last message...' : 'No messages yet'}
                        </div>
                      </div>
                      {chat.unread_count > 0 && (
                        <div className="badge badge-primary" style={{ flexShrink: 0 }}>
                          {chat.unread_count}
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
                <div style={{ position: 'relative' }}>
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
                <div>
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
                
                {messages.map((msg) => {
                  const isOwn = msg.sender_id === (user?.id || 0);
                  return (
                    <div
                      key={msg.id}
                      style={{
                        display: 'flex',
                        justifyContent: isOwn ? 'flex-end' : 'flex-start',
                        marginBottom: '8px'
                      }}
                    >
                      <div style={{
                        maxWidth: '70%',
                        padding: '12px 16px',
                        borderRadius: 'var(--radius-lg)',
                        backgroundColor: isOwn 
                          ? 'var(--primary-gradient)' 
                          : 'rgba(255, 255, 255, 0.9)',
                        color: isOwn ? 'white' : 'var(--text-black)',
                        boxShadow: 'var(--shadow-sm)',
                        wordWrap: 'break-word'
                      }}>
                        <div style={{ marginBottom: '4px' }}>{msg.content}</div>
                        <div style={{
                          fontSize: '0.7rem',
                          opacity: 0.7,
                          textAlign: 'right',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          justifyContent: 'flex-end'
                        }}>
                          <span>{formatMessageTime(msg.created_at)}</span>
                          {isOwn && msg.read && <span>✓✓</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
                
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

