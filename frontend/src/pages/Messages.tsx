import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useWebSocket } from '../hooks/useWebSocket';
import { Message, User, Profile, Bio } from '../types';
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
  const [selectedBio, setSelectedBio] = useState<Bio | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [typing, setTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const markReadTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [isMobile, setIsMobile] = useState(false);
  const [showChatView, setShowChatView] = useState(false);

  const token = localStorage.getItem('token') ?? '';
  const wsUrl = token ? `ws://localhost:8080/ws?token=${encodeURIComponent(token)}` : null;
  const { isConnected, lastMessage, sendMessage: sendWS } = useWebSocket(wsUrl);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    loadChats();
    if (selectedUserId) {
      loadUserAndMessages(selectedUserId);
      if (isMobile) setShowChatView(true);
    }
  }, [selectedUserId]);

  useEffect(() => {
    if (lastMessage) handleWebSocketMessage(lastMessage);
  }, [lastMessage]);

  useEffect(() => {
    scrollToBottom();
    
    // Mark messages as read when chat is opened/active
    if (selectedUserId && messages.length > 0) {
      markAsReadImmediately(selectedUserId);
    }
    
    return () => {
      if (markReadTimeoutRef.current) {
        clearTimeout(markReadTimeoutRef.current);
      }
    };
  }, [messages, selectedUserId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Mark messages as read immediately when chat opens
  const markAsReadImmediately = useCallback((senderId: string) => {
    const unreadMessages = messages.filter(msg => 
      msg.sender_id === senderId && 
      msg.receiver_id === currentUser?.id && 
      !msg.read
    );
    
    if (unreadMessages.length > 0) {
      console.log(`Marking ${unreadMessages.length} messages as read from ${senderId}`);
      markAsRead(senderId);
    }
  }, [messages, currentUser?.id]);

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
      const [userData, profileData, bioData, messagesData] = await Promise.all([
        api.getUser(userId),
        api.getUserProfile(userId).catch(() => null),
        api.getUserBio(userId).catch(() => null),
        api.getMessages(userId, 1, 50),
      ]);

      setSelectedUser(userData);
      setSelectedProfile(profileData);
      setSelectedBio(bioData);
      setMessages(messagesData);
      setPage(1);
      setHasMore(messagesData.length === 50);
      
      // Mark messages as read immediately when loading the chat
      const unreadMessages = messagesData.filter((msg: Message) => 
        msg.sender_id === userId && !msg.read
      );
      
      if (unreadMessages.length > 0) {
        console.log(`Found ${unreadMessages.length} unread messages, marking as read...`);
        await markAsRead(userId);
        // Update local state to show messages as read
        setMessages(prev => 
          prev.map(msg => 
            msg.sender_id === userId && !msg.read 
              ? { ...msg, read: true } 
              : msg
          )
        );
      }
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
    if (data.type === 'new_message') {
      const messageData = data.payload;
      if (
        messageData &&
        selectedUserId &&
        ((messageData.sender_id === selectedUserId && messageData.receiver_id === currentUser?.id) ||
          (messageData.receiver_id === selectedUserId && messageData.sender_id === currentUser?.id))
      ) {
        setTyping(false);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

        const newMessage: Message = {
          id: messageData.id,
          sender_id: messageData.sender_id,
          receiver_id: messageData.receiver_id,
          content: messageData.content,
          read: messageData.read || false,
          created_at: new Date(messageData.created_at).toISOString(),
        };

        const isOwnMessage = messageData.sender_id === currentUser?.id;

        if (isOwnMessage) {
          const existingTempMessageIndex = messages.findIndex(
            (msg) =>
              msg.id.startsWith('temp-') &&
              msg.content === newMessage.content &&
              msg.sender_id === newMessage.sender_id,
          );

          if (existingTempMessageIndex !== -1) {
            setMessages((prev) => prev.map((msg, index) => (index === existingTempMessageIndex ? newMessage : msg)));
          } else {
            setMessages((prev) => [...prev, newMessage]);
          }
        } else {
          setMessages((prev) => [...prev, newMessage]);
          
          // Mark as read when receiving new message in active chat
          if (selectedUserId === messageData.sender_id) {
            markAsReadImmediately(selectedUserId);
          }
        }

        loadChats();
      }
    } else if (data.type === 'typing' && data.payload.user_id === selectedUserId) {
      setTyping(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setTyping(false), 3000);
    } else if (data.type === 'user_status') {
      const statusData = data.payload;
      setChats((prev) => prev.map((chat) => (chat.user_id === statusData.user_id ? { ...chat, is_online: statusData.is_online } : chat)));
    } else if (data.type === 'message_read') {
      // Handle read receipts from other users
      const readData = data.payload;
      if (readData.sender_id === currentUser?.id && readData.receiver_id === selectedUserId) {
        setMessages((prev) => 
          prev.map((msg) => 
            msg.sender_id === currentUser?.id && msg.receiver_id === selectedUserId 
              ? { ...msg, read: true } 
              : msg
          )
        );
      }
    }
  };

  const markAsRead = async (senderId: string) => {
    try {
      console.log(`API: Marking messages from ${senderId} as read`);
      await api.markMessagesAsRead(senderId);
      
      // Update local state immediately
      setMessages((prev) => 
        prev.map((msg) => 
          msg.sender_id === senderId && !msg.read 
            ? { ...msg, read: true } 
            : msg
        )
      );
      
      // Notify via WebSocket that messages were read
      if (isConnected && currentUser?.id) {
        sendWS({
          type: 'messages_read',
          payload: {
            sender_id: senderId,
            receiver_id: currentUser.id,
          },
        });
      }
      
      // Refresh chats to update unread counts
      setTimeout(() => {
        loadChats();
      }, 100);
      
    } catch (err) {
      console.error('Error marking messages as read:', err);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !selectedUserId || sending) return;

    setSending(true);

    if (isConnected) {
      const tempMessage: Message = {
        id: 'temp-' + Date.now(),
        sender_id: currentUser?.id || '',
        receiver_id: selectedUserId,
        content: message.trim(),
        read: false,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, tempMessage]);

      sendWS({
        type: 'chat_message',
        payload: {
          receiver_id: selectedUserId,
          content: message.trim(),
        },
      });

      setMessage('');
    } else {
      try {
        const newMessage = await api.sendMessage(selectedUserId, message.trim());
        setMessages((prev) => [...prev, newMessage]);
        setMessage('');
        loadChats();
      } catch {
        alert('Failed to send message');
      }
    }

    setSending(false);
  };

  const handleTyping = useCallback(() => {
    if (selectedUserId && isConnected) {
      sendWS({ type: 'typing', payload: { receiver_id: selectedUserId, is_typing: true } });

      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        sendWS({ type: 'typing', payload: { receiver_id: selectedUserId, is_typing: false } });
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

  // Handle scroll events to mark messages as read when viewing
  const handleScroll = useCallback(() => {
    if (selectedUserId) {
      if (markReadTimeoutRef.current) {
        clearTimeout(markReadTimeoutRef.current);
      }
      markReadTimeoutRef.current = setTimeout(() => {
        markAsReadImmediately(selectedUserId);
      }, 300);
    }
  }, [selectedUserId, markAsReadImmediately]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.addEventListener('scroll', handleScroll);
      return () => container.removeEventListener('scroll', handleScroll);
    }
  }, [handleScroll]);

  // Mark as read when component mounts with selected user
  useEffect(() => {
    if (selectedUserId) {
      // Small delay to ensure messages are loaded
      const timer = setTimeout(() => {
        markAsReadImmediately(selectedUserId);
      }, 500);
      
      return () => clearTimeout(timer);
    }
  }, [selectedUserId, markAsReadImmediately]);

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 200px)' }}>
      <div
        style={{
          position: 'fixed',
          top: '90px',
          right: '10px',
          padding: '5px 10px',
          borderRadius: '5px',
          background: isConnected ? 'var(--success)' : 'var(--accent)',
          color: 'white',
          fontSize: '12px',
          zIndex: 1000,
        }}
      >
        {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
      </div>

      {/* CHAT LIST */}
      {(!isMobile || !showChatView) && (
        <div
          style={{
            width: isMobile ? '100%' : '300px',
            borderRight: '1px solid var(--border)',
            overflowY: 'auto',
          }}
        >
          <h3 style={{ padding: '1rem', borderBottom: '1px solid var(--border)' }}>Chats</h3>

          {chats.length === 0 ? (
            <p style={{ padding: '1rem', color: 'var(--text-light)', textAlign: 'center' }}>No chats yet</p>
          ) : (
            chats.map((chat) => (
              <div
                key={chat.user_id}
                onClick={() => {
                  navigate(`/messages?user=${chat.user_id}`);
                  if (isMobile) setShowChatView(true);
                }}
                style={{
                  padding: '1rem',
                  borderBottom: '1px solid var(--border)',
                  cursor: 'pointer',
                  background: selectedUserId === chat.user_id ? 'var(--bg)' : 'transparent',
                }}
              >
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                  {/* Profile Picture */}
                  {selectedUserId === chat.user_id && selectedUser && (
                    <div
                      style={{
                        width: '2.5rem',
                        height: '2.5rem',
                        borderRadius: '50%',
                        background:
                          selectedUser.profile_picture && selectedUser.profile_picture !== '👤'
                            ? 'transparent'
                            : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.25rem',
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
                        <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {selectedUserId === chat.user_id && selectedProfile?.first_name && selectedProfile?.last_name
                            ? `${selectedProfile.first_name} ${selectedProfile.last_name}`
                            : chat.username || 'User'}
                        </strong>
                        {chat.is_online !== undefined && (
                          <span
                            style={{
                              width: '0.5rem',
                              height: '0.5rem',
                              borderRadius: '50%',
                              background: chat.is_online ? 'var(--success)' : 'var(--text-light)',
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                            title={chat.is_online ? 'Online' : 'Offline'}
                          />
                        )}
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
                            flexShrink: 0,
                          }}
                        >
                          {chat.unread_count}
                        </span>
                      )}
                    </div>

                    {selectedUserId === chat.user_id && selectedProfile?.about_me && (
                      <p
                        style={{
                          fontSize: '0.8rem',
                          color: 'var(--text-light)',
                          marginTop: '0.25rem',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {selectedProfile.about_me}
                      </p>
                    )}

                    {selectedUserId === chat.user_id && selectedBio?.interests && selectedBio.interests.length > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          gap: '0.375rem',
                          marginTop: '0.5rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        {selectedBio.interests.slice(0, 3).map((interest, idx) => (
                          <span
                            key={idx}
                            className="badge"
                            style={{
                              background: 'rgba(99, 102, 241, 0.15)',
                              borderColor: 'rgba(99, 102, 241, 0.3)',
                              color: 'var(--primary-light)',
                              fontSize: '0.7rem',
                              padding: '0.2rem 0.4rem',
                            }}
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    )}

                    {chat.last_message && (
                      <p style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
                        {chat.last_message.length > 30
                          ? chat.last_message.substring(0, 30) + '...'
                          : chat.last_message}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* CHAT VIEW */}
      {selectedUserId && (!isMobile || showChatView) && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          {isMobile && (
            <button
              onClick={() => setShowChatView(false)}
              style={{ 
                margin: '0.5rem',
                marginTop: '-2.5rem',
                width: 'fit-content', 
                padding: '0.25rem 0.5rem',
                position: 'relative',
                fontSize: '0.875rem',
                minWidth: 'auto',
                background: 'transparent',
                color: 'var(--text)',
                cursor: 'pointer',
                marginLeft: '-1rem',
              }}
            >
              ← Back
            </button>
          )}

          {loading ? (
            <div className="loading">Loading messages...</div>
          ) : (
            <>
              {!isMobile && (
                <div
                  style={{
                    padding: '1.5rem',
                    borderBottom: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                    background: 'rgba(255, 255, 255, 0.03)',
                  }}
                >
                  {selectedUser && (
                    <div
                      style={{
                        width: '3rem',
                        height: '3rem',
                        borderRadius: '50%',
                        background:
                          selectedUser.profile_picture && selectedUser.profile_picture !== '👤'
                            ? 'transparent'
                            : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.5rem',
                        overflow: 'hidden',
                        border: '2px solid rgba(255, 255, 255, 0.2)',
                        boxShadow: '0 4px 15px rgba(99, 102, 241, 0.3)',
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
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        marginBottom: '0.25rem',
                      }}
                    >
                      <h3
                        style={{
                          margin: 0,
                          fontSize: '1.25rem',
                          fontWeight: '700',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {selectedProfile?.first_name && selectedProfile?.last_name
                          ? `${selectedProfile.first_name} ${selectedProfile.last_name}`
                          : selectedUser?.username || 'User'}
                      </h3>

                      {selectedUser && chats.find((c) => c.user_id === selectedUser.id)?.is_online !== undefined && (
                        <span
                          style={{
                            width: '0.75rem',
                            height: '0.75rem',
                            borderRadius: '50%',
                            background: chats.find((c) => c.user_id === selectedUser.id)?.is_online
                              ? 'var(--success)'
                              : 'var(--text-light)',
                            display: 'inline-block',
                            boxShadow: chats.find((c) => c.user_id === selectedUser.id)?.is_online
                              ? '0 0 10px rgba(16, 185, 129, 0.5)'
                              : 'none',
                          }}
                          title={
                            chats.find((c) => c.user_id === selectedUser.id)?.is_online
                              ? 'Online'
                              : 'Offline'
                          }
                        />
                      )}
                    </div>

                    {selectedProfile?.about_me && (
                      <p
                        style={{
                          margin: 0,
                          color: 'var(--text-light)',
                          fontSize: '0.875rem',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {selectedProfile.about_me}
                      </p>
                    )}

                    {selectedBio?.interests && selectedBio.interests.length > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          gap: '0.5rem',
                          marginTop: '0.5rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        {selectedBio.interests.slice(0, 3).map((interest, idx) => (
                          <span
                            key={idx}
                            className="badge"
                            style={{
                              background: 'rgba(99, 102, 241, 0.15)',
                              borderColor: 'rgba(99, 102, 241, 0.3)',
                              color: 'var(--primary-light)',
                              fontSize: '0.75rem',
                              padding: '0.25rem 0.5rem',
                            }}
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div
                ref={messagesContainerRef}
                style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column' }}
              >
                {hasMore && (
                  <button onClick={loadMoreMessages} className="btn btn-secondary" style={{ alignSelf: 'center', marginBottom: '1rem' }}>
                    Load More
                  </button>
                )}

                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: 0,
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                      overflowY: 'auto',
                      paddingBottom: '0.5rem',
                    }}
                  >
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        style={{
                          alignSelf: msg.sender_id === currentUser?.id ? 'flex-end' : 'flex-start',
                          maxWidth: '70%',
                          opacity: msg.id.startsWith('temp-') ? 0.7 : 1,
                        }}
                      >
                        <div
                          style={{
                            background: msg.sender_id === currentUser?.id ? 'var(--primary)' : 'var(--bg)',
                            color: msg.sender_id === currentUser?.id ? 'white' : 'var(--text)',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                          }}
                        >
                          <p style={{ margin: 0 }}>{msg.content}</p>
                          <p style={{ fontSize: '0.75rem', opacity: 0.8, marginTop: '0.25rem', margin: 0 }}>
                            {msg.id.startsWith('temp-') ? 'Sending...' : formatTime(msg.created_at)}
                            {msg.sender_id === currentUser?.id && (
                              <span style={{ marginLeft: '0.5rem' }}>
                                {msg.read ? '✓✓' : '✓'}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    ))}

                    {typing && (
                      <div style={{ alignSelf: 'flex-start', marginTop: 'auto' }}>
                        <div style={{ background: 'var(--bg)', padding: '0.75rem', borderRadius: '0.75rem' }}>
                          <span>💬 Typing...</span>
                        </div>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleSendMessage}
                style={{ 
                  padding: '-10rem 1rem', 
                  borderTop: '1px solid var(--border)', 
                  display: 'flex', 
                  gap: '0.5rem',
                  margin: 0,
                  marginBottom: '-4rem'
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
                  style={{ flex: 1, margin: 0 }}
                />
                <button type="submit" className="btn btn-primary" disabled={sending || !message.trim()} style={{ margin: 0 }}>
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default Messages;