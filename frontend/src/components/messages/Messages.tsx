import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { messagesAPI, usersAPI } from '../../services/api';
import Button from '../ui/Button';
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
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadChats();
  }, []);

  useEffect(() => {
    if (selectedChat) {
      loadMessages(selectedChat, 1);
      loadChatUser(selectedChat);
    }
  }, [selectedChat]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    // Auto-refresh chats every 5 seconds
    const interval = setInterval(() => {
      loadChats();
      if (selectedChat) {
        loadMessages(selectedChat, 1, false);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [selectedChat]);

  const loadChats = async () => {
    try {
      const chatsData = await messagesAPI.getChats();
      setChats(chatsData);
      
      // Load user info for each chat
      const userIds = chatsData.map(c => c.other_user_id);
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
      if (append) {
        setMessages(prev => [...response.messages, ...prev]);
      } else {
        setMessages(response.messages);
      }
      setHasMore(response.messages.length === 50);
      setPage(pageNum);
    } catch (err: any) {
      console.error('Error loading messages:', err);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedChat || sending) return;

    try {
      setSending(true);
      const sentMessage = await messagesAPI.sendMessage({
        receiver_id: selectedChat,
        content: newMessage.trim(),
      });
      
      setMessages(prev => [...prev, sentMessage]);
      setNewMessage('');
      await loadChats(); // Refresh chat list to update order
      
      if (inputRef.current) {
        inputRef.current.focus();
      }
    } catch (err: any) {
      console.error('Error sending message:', err);
    } finally {
      setSending(false);
    }
  };

  const handleTyping = () => {
    // Simulate typing indicator (in real implementation, this would use WebSocket)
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
    const hours = Math.floor(diff / (1000 * 60 * 60));
    
    if (hours < 24) {
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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
      <header>
        <div className="container header-content">
          <div className="logo">match-me</div>
          <nav>
            <ul>
              <li>
                <Link to="/discover" className="nav-link">Discover</Link>
              </li>
              <li>
                <Link to="/connections" className="nav-link">Connections</Link>
              </li>
              <li>
                <Link to="/messages" className="nav-link active">Messages</Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>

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
                      <div className="avatar status-online" style={{ width: '50px', height: '50px', fontSize: '1.2rem', flexShrink: 0 }}>
                        {chatUser.avatar_url ? (
                          <img src={chatUser.avatar_url} alt={chatUser.name} />
                        ) : (
                          (chatUser.name || `U${chatUser.id}`).charAt(0).toUpperCase()
                        )}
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
                <div className="avatar status-online" style={{ width: '40px', height: '40px', fontSize: '1rem' }}>
                  {chatUsers[selectedChat]?.avatar_url ? (
                    <img src={chatUsers[selectedChat].avatar_url} alt={chatUsers[selectedChat]?.name} />
                  ) : (
                    (chatUsers[selectedChat]?.name || `U${selectedChat}`).charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {chatUsers[selectedChat]?.name || `User ${selectedChat}`}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-gray)' }}>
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
                          textAlign: 'right'
                        }}>
                          {formatTime(msg.created_at)}
                          {isOwn && msg.read && ' ✓✓'}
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
                gap: '12px'
              }}>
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
                  placeholder="Type a message..."
                  style={{
                    flex: 1,
                    padding: '12px 16px',
                    border: '2px solid rgba(26, 26, 26, 0.1)',
                    borderRadius: 'var(--radius)',
                    fontSize: '1rem',
                    fontFamily: 'inherit'
                  }}
                  disabled={sending}
                />
                <Button
                  variant="primary"
                  onClick={handleSendMessage}
                  disabled={!newMessage.trim() || sending}
                  loading={sending}
                >
                  Send
                </Button>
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

