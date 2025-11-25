import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useWebSocket } from '../hooks/useWebSocket';
import { Message, User, Profile } from '../types';
import { useAuth } from '../contexts/AuthContext';

const Messages: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const selectedUserId = searchParams.get('user');
  
  const [chats, setChats] = useState<any[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [typing, setTyping] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [isChatListVisible, setIsChatListVisible] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  const token = localStorage.getItem('token') ?? '';
  const wsUrl = token ? `ws://localhost:8080/ws?token=${encodeURIComponent(token)}` : null;
  const { isConnected, lastMessage, sendMessage: sendWS } = useWebSocket(wsUrl);

  // Detect mobile screen size
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile && selectedUserId) {
        setIsChatListVisible(false);
      } else {
        setIsChatListVisible(true);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [selectedUserId]);

  useEffect(() => {
    loadChats();
    if (selectedUserId) {
      loadUserAndMessages(selectedUserId);
      if (isMobile) {
        setIsChatListVisible(false);
      }
    }
  }, [selectedUserId]);

  useEffect(() => {
    if (lastMessage) {
      handleWebSocketMessage(lastMessage);
    }
  }, [lastMessage]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, typing]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadChats = async () => {
    try {
      const chatsData = await api.getChats();
      setChats(chatsData);
    } catch (err) {
      console.error('Error loading chats:', err);
    }
  };

  const loadUserAndMessages = async (userId: string) => {
    setLoading(true);
    try {
      const [userData, profileData, messagesData] = await Promise.all([
        api.getUser(userId),
        api.getUserProfile(userId).catch(() => null),
        api.getMessages(userId, 1, 50),
      ]);
      setSelectedUser(userData);
      setSelectedProfile(profileData);
      // Keep messages in chronological order (oldest first, newest last)
      setMessages(messagesData);
      setPage(1);
      setHasMore(messagesData.length === 50);
    } catch (err) {
      console.error('Error loading messages:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadMoreMessages = async () => {
    if (!selectedUserId || !hasMore) return;
    try {
      const newMessages = await api.getMessages(selectedUserId, page + 1, 50);
      if (newMessages.length > 0) {
        // Prepend older messages to the beginning
        setMessages((prev) => [...newMessages, ...prev]);
        setPage((prev) => prev + 1);
        setHasMore(newMessages.length === 50);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error('Error loading more messages:', err);
    }
  };

  const handleWebSocketMessage = (data: any) => {
    console.log('WebSocket message received:', data);
    
    if (data.type === 'new_message') {
      const messageData = data.payload;
      if (messageData && 
          ((messageData.sender_id === selectedUserId && messageData.receiver_id === currentUser?.id) ||
           (messageData.receiver_id === selectedUserId && messageData.sender_id === currentUser?.id))) {
        
        // Clear typing indicator immediately when a message is received
        setTyping(false);
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = undefined;
        }
        
        const newMessage: Message = {
          id: messageData.id,
          sender_id: messageData.sender_id,
          receiver_id: messageData.receiver_id,
          content: messageData.content,
          read: messageData.read || false,
          created_at: new Date(messageData.created_at).toISOString(),
        };
        
        // Check if this is our own message (sent by current user)
        const isOwnMessage = messageData.sender_id === currentUser?.id;
        
        if (isOwnMessage) {
          // For our own messages, check if we already have a temporary version
          const existingTempMessageIndex = messages.findIndex(msg => 
            msg.id.startsWith('temp-') && 
            msg.content === newMessage.content &&
            msg.sender_id === newMessage.sender_id
          );
          
          if (existingTempMessageIndex !== -1) {
            // Replace temporary message with real one
            setMessages(prev => 
              prev.map((msg, index) => 
                index === existingTempMessageIndex ? newMessage : msg
              )
            );
          } else {
            // Add the real message to the end
            setMessages(prev => [...prev, newMessage]);
          }
        } else {
          // For incoming messages from other users, add to the end
          setMessages(prev => [...prev, newMessage]);
        }
        
        loadChats();
        
        // Mark as read if it's from the other user
        if (messageData.sender_id === selectedUserId) {
          markAsRead(selectedUserId!);
        }
      }
    } else if (data.type === 'typing' && data.payload.user_id === selectedUserId) {
      setTyping(true);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => setTyping(false), 3000);
    } else if (data.type === 'user_status') {
      const statusData = data.payload;
      setChats(prev =>
        prev.map(chat =>
          chat.user_id === statusData.user_id
            ? { ...chat, is_online: statusData.is_online }
            : chat
        )
      );
    }
  };

  const markAsRead = async (senderId: string) => {
    try {
      await api.markMessagesAsRead(senderId);
      setMessages(prev => 
        prev.map(msg => 
          msg.sender_id === senderId && !msg.read 
            ? { ...msg, read: true } 
            : msg
        )
      );
    } catch (err) {
      console.error('Error marking messages as read:', err);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !selectedUserId || sending) return;

    setSending(true);
    
    // Try WebSocket first
    if (isConnected) {
      // Create temporary message for optimistic UI
      const tempMessage: Message = {
        id: 'temp-' + Date.now(),
        sender_id: currentUser?.id || '',
        receiver_id: selectedUserId,
        content: message.trim(),
        read: false,
        created_at: new Date().toISOString(),
      };
      
      // Add temporary message to the end
      setMessages(prev => [...prev, tempMessage]);
      
      sendWS({
        type: 'chat_message',
        payload: {
          receiver_id: selectedUserId,
          content: message.trim(),
        },
      });
      
      setMessage('');
    } else {
      // Fallback to REST API
      try {
        const newMessage = await api.sendMessage(selectedUserId, message.trim());
        setMessages(prev => [...prev, newMessage]);
        setMessage('');
        loadChats();
      } catch (err) {
        alert('Failed to send message');
      }
    }
    setSending(false);
  };

  const handleTyping = useCallback(() => {
    if (selectedUserId && isConnected) {
      sendWS({ 
        type: 'typing', 
        payload: {
          receiver_id: selectedUserId,
          is_typing: true
        }
      });
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => {
        sendWS({ 
          type: 'typing', 
          payload: {
            receiver_id: selectedUserId,
            is_typing: false
          }
        });
      }, 1000);
    }
  }, [selectedUserId, isConnected, sendWS]);

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
    return date.toLocaleDateString();
  };

  const handleBackToChats = () => {
    if (isMobile) {
      setIsChatListVisible(true);
      navigate('/messages');
    }
  };

  const handleSelectChat = (userId: string) => {
    navigate(`/messages?user=${userId}`);
    if (isMobile) {
      setIsChatListVisible(false);
    }
  };

  // Connection status with full text for desktop, icon only for mobile
  const ConnectionStatus = () => (
    <div style={{ 
      position: 'fixed', 
      top: isMobile ? '70px' : '105px', 
      right: '10px', 
      padding: '5px 10px', 
      borderRadius: '5px', 
      background: isConnected ? 'var(--success)' : 'var(--accent)',
      color: 'white',
      fontSize: isMobile ? '10px' : '12px',
      zIndex: 1000
    }}>
      {isConnected ? (isMobile ? '🟢' : '🟢 Connected') : (isMobile ? '🔴' : '🔴 Disconnected')}
    </div>
  );

  // Chat List Component
  const ChatList = () => (
    <div style={{ 
      width: isMobile ? '100%' : '300px', 
      height: '100%',
      borderRight: isMobile ? 'none' : '1px solid var(--border)', 
      overflowY: 'auto',
      background: isMobile ? 'var(--bg)' : 'transparent',
      position: isMobile ? 'absolute' : 'relative',
      top: 0,
      left: 0,
      zIndex: 10,
      display: isChatListVisible ? 'block' : 'none'
    }}>
      <div style={{ 
        padding: isMobile ? '0.75rem 1rem' : '1rem', 
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg)',
        position: isMobile ? 'sticky' : 'static',
        top: 0,
        zIndex: 2
      }}>
        <h3 style={{ margin: 0, fontSize: isMobile ? '1.1rem' : '1.2rem' }}>Chats</h3>
      </div>
      {chats.length === 0 ? (
        <p style={{ padding: '2rem 1rem', color: 'var(--text-light)', textAlign: 'center' }}>
          No chats yet
        </p>
      ) : (
        <div>
          {chats.map((chat) => (
            <div
              key={chat.user_id}
              onClick={() => handleSelectChat(chat.user_id)}
              style={{
                padding: '1rem',
                borderBottom: '1px solid var(--border)',
                cursor: 'pointer',
                background: selectedUserId === chat.user_id ? 'var(--bg-hover)' : 'transparent',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                  <div style={{ 
                    width: '3rem', 
                    height: '3rem', 
                    borderRadius: '50%', 
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.2rem',
                    flexShrink: 0
                  }}>
                    👤
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <strong style={{ 
                        fontSize: '1rem',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {chat.username || 'User'}
                      </strong>
                      {chat.is_online !== undefined && (
                        <span
                          style={{
                            width: '0.5rem',
                            height: '0.5rem',
                            borderRadius: '50%',
                            background: chat.is_online ? 'var(--success)' : 'var(--text-light)',
                            display: 'inline-block',
                            flexShrink: 0
                          }}
                          title={chat.is_online ? 'Online' : 'Offline'}
                        />
                      )}
                    </div>
                    {chat.last_message && (
                      <p style={{ 
                        fontSize: '0.875rem', 
                        color: 'var(--text-light)', 
                        margin: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {chat.last_message}
                      </p>
                    )}
                  </div>
                </div>
                {chat.unread_count > 0 && (
                  <span
                    style={{
                      background: 'var(--primary)',
                      color: 'white',
                      borderRadius: '50%',
                      width: '1.5rem',
                      height: '1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.75rem',
                      flexShrink: 0
                    }}
                  >
                    {chat.unread_count}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // Chat Header Component
  const ChatHeader = () => (
    <div style={{ 
      padding: isMobile ? '0.75rem 1rem' : '1.5rem', 
      borderBottom: '1px solid var(--border)', 
      display: 'flex', 
      alignItems: 'center', 
      gap: '1rem',
      background: 'var(--bg)',
      position: 'sticky',
      top: 0,
      zIndex: 2
    }}>
      {isMobile && (
        <button 
          onClick={handleBackToChats}
          style={{
            background: 'none',
            border: 'none',
            fontSize: '1.2rem',
            cursor: 'pointer',
            padding: '0.25rem',
            color: 'var(--text)'
          }}
        >
          ←
        </button>
      )}
      {selectedUser && (
        <div
          style={{
            width: isMobile ? '2.5rem' : '3rem',
            height: isMobile ? '2.5rem' : '3rem',
            borderRadius: '50%',
            background: selectedUser.profile_picture && selectedUser.profile_picture !== '👤'
              ? 'transparent'
              : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: isMobile ? '1.2rem' : '1.5rem',
            overflow: 'hidden',
            border: '2px solid rgba(255, 255, 255, 0.2)',
            flexShrink: 0,
          }}
        >
          {selectedUser.profile_picture && selectedUser.profile_picture !== '👤' ? (
            <img
              src={selectedUser.profile_picture}
              alt={selectedUser.username}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
                (e.target as HTMLImageElement).parentElement!.textContent = '👤';
              }}
            />
          ) : (
            '👤'
          )}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
          <h3 style={{ 
            margin: 0,
            fontSize: isMobile ? '1.1rem' : '1.25rem',
            fontWeight: '700',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {selectedProfile?.first_name && selectedProfile?.last_name
              ? `${selectedProfile.first_name} ${selectedProfile.last_name}`
              : selectedUser?.username || 'User'}
          </h3>
          {selectedUser && chats.find(c => c.user_id === selectedUser.id)?.is_online !== undefined && (
            <span
              style={{
                width: '0.75rem',
                height: '0.75rem',
                borderRadius: '50%',
                background: chats.find(c => c.user_id === selectedUser.id)?.is_online ? 'var(--success)' : 'var(--text-light)',
                display: 'inline-block',
                boxShadow: chats.find(c => c.user_id === selectedUser.id)?.is_online 
                  ? '0 0 10px rgba(16, 185, 129, 0.5)' 
                  : 'none',
              }}
              title={chats.find(c => c.user_id === selectedUser.id)?.is_online ? 'Online' : 'Offline'}
            />
          )}
        </div>
        {selectedProfile?.about_me && !isMobile && (
          <p style={{ 
            margin: 0,
            color: 'var(--text-light)',
            fontSize: '0.875rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {selectedProfile.about_me}
          </p>
        )}
      </div>
    </div>
  );

  // Messages Container Component
  const MessagesContainer = () => (
    <div
      ref={messagesContainerRef}
      style={{
        flex: 1,
        overflowY: 'auto',
        padding: isMobile ? '0.5rem' : '1rem',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-messages)',
      }}
    >
      {hasMore && (
        <button 
          onClick={loadMoreMessages} 
          className="btn btn-secondary" 
          style={{ 
            alignSelf: 'center', 
            marginBottom: '1rem',
            fontSize: isMobile ? '0.875rem' : '1rem',
            padding: isMobile ? '0.5rem 1rem' : '0.75rem 1.5rem'
          }}
        >
          Load More
        </button>
      )}
      
      <div style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column',
        minHeight: 0
      }}>
        <div style={{ 
          flex: 1,
          display: 'flex', 
          flexDirection: 'column',
          gap: '0.5rem',
          overflowY: 'auto',
          paddingBottom: '0.5rem'
        }}>
          {messages.map((msg) => (
            <div
              key={msg.id}
              style={{
                alignSelf: msg.sender_id === currentUser?.id ? 'flex-end' : 'flex-start',
                maxWidth: isMobile ? '85%' : '70%',
                opacity: msg.id.startsWith('temp-') ? 0.7 : 1,
              }}
            >
              <div
                style={{
                  background: msg.sender_id === currentUser?.id ? 'var(--primary)' : 'var(--bg)',
                  color: msg.sender_id === currentUser?.id ? 'white' : 'var(--text)',
                  padding: isMobile ? '0.5rem 0.75rem' : '0.75rem',
                  borderRadius: '1rem',
                  borderBottomRightRadius: msg.sender_id === currentUser?.id ? '0.5rem' : '1rem',
                  borderBottomLeftRadius: msg.sender_id === currentUser?.id ? '1rem' : '0.5rem',
                }}
              >
                <p style={{ 
                  margin: 0, 
                  fontSize: isMobile ? '0.9rem' : '1rem',
                  lineHeight: 1.4 
                }}>
                  {msg.content}
                </p>
                <p style={{ 
                  fontSize: '0.75rem', 
                  opacity: 0.8, 
                  marginTop: '0.25rem', 
                  margin: 0,
                  textAlign: msg.sender_id === currentUser?.id ? 'right' : 'left'
                }}>
                  {msg.id.startsWith('temp-') ? 'Sending...' : formatTime(msg.created_at)}
                </p>
              </div>
            </div>
          ))}
          
          {typing && (
            <div style={{ 
              alignSelf: 'flex-start',
            }}>
              <div
                style={{
                  background: 'var(--bg)',
                  padding: isMobile ? '0.5rem 0.75rem' : '0.75rem',
                  borderRadius: '1rem',
                  borderBottomLeftRadius: '0.5rem',
                }}
              >
                <span style={{ fontSize: isMobile ? '0.9rem' : '1rem' }}>💬 Typing...</span>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </div>
    </div>
  );

  // Message Input Component
  const MessageInput = () => (
    <form 
      onSubmit={handleSendMessage} 
      style={{ 
        padding: isMobile ? '0.75rem' : '1rem', 
        borderTop: '1px solid var(--border)', 
        display: 'flex', 
        gap: '0.5rem',
        background: 'var(--bg)',
        position: 'sticky',
        bottom: 0
      }}
    >
      <input
        type="text"
        className="input"
        value={message}
        onChange={(e) => {
          setMessage(e.target.value);
          handleTyping();
        }}
        placeholder="Type a message..."
        style={{ 
          flex: 1,
          fontSize: isMobile ? '1rem' : '1rem',
          padding: isMobile ? '0.75rem' : '1rem'
        }}
      />
      <button 
        type="submit" 
        className="btn btn-primary" 
        disabled={sending || !message.trim()}
        style={{
          fontSize: isMobile ? '0.9rem' : '1rem',
          padding: isMobile ? '0.75rem 1rem' : '1rem 1.5rem'
        }}
      >
        {sending ? '⏳' : '➤'}
      </button>
    </form>
  );

  return (
    <div style={{ 
      display: 'flex', 
      height: isMobile ? '100vh' : 'calc(100vh - 200px)',
      position: 'relative',
      overflow: 'hidden'
    }}>
      <ConnectionStatus />

      {/* Chat List - Always visible on desktop, conditionally on mobile */}
      <ChatList />

      {/* Chat View */}
      <div style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column',
        width: '100%',
        position: isMobile && isChatListVisible ? 'absolute' : 'relative',
        left: isMobile && isChatListVisible ? '100%' : 0,
        transition: 'left 0.3s ease'
      }}>
        {!selectedUserId ? (
          <div style={{ 
            flex: 1, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            background: 'var(--bg)'
          }}>
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <div style={{ 
                fontSize: '3rem', 
                marginBottom: '1rem',
                opacity: 0.5
              }}>
                💬
              </div>
              <p style={{ 
                color: 'var(--text-light)',
                fontSize: isMobile ? '1rem' : '1.1rem',
                margin: 0
              }}>
                {isMobile ? 'Select a chat to start messaging' : 'Select a chat from the list to start messaging'}
              </p>
            </div>
          </div>
        ) : loading ? (
          <div style={{ 
            flex: 1, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            background: 'var(--bg)'
          }}>
            <div className="loading" style={{ 
              fontSize: isMobile ? '0.9rem' : '1rem'
            }}>
              Loading messages...
            </div>
          </div>
        ) : (
          <>
            <ChatHeader />
            <MessagesContainer />
            <MessageInput />
          </>
        )}
      </div>
    </div>
  );
};

export default Messages;