import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';

const ChatList: React.FC = () => {
  const { state, sendMessage, setCurrentScreen } = useApp();
  const { connections, activePreviewChat } = state;
  const [selectedChat, setSelectedChat] = useState<number | null>(activePreviewChat);
  const [messageInput, setMessageInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (connections.length > 0 && !selectedChat) {
      setSelectedChat(connections[0].id);
    }
  }, [connections, selectedChat]);

  useEffect(() => {
    scrollToBottom();
  }, [selectedChat]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const selectedUser = connections.find(user => user.id === selectedChat);

  const getInitials = (name: string) => {
    return name.split(' ').map(word => word[0]).join('').toUpperCase().substring(0, 2);
  };

  const formatMessageTime = (timestamp: number) => {
    if (!timestamp) return '';
    const now = new Date();
    const messageTime = new Date(timestamp);
    const diffInHours = (now.getTime() - messageTime.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return messageTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 48) {
      return 'Yesterday';
    } else {
      return messageTime.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  const handleSendMessage = () => {
    if (!messageInput.trim() || !selectedChat) return;

    sendMessage(selectedChat, messageInput);
    setMessageInput('');
    
    // Simulate response after delay
    setTimeout(() => {
      if (selectedUser && selectedUser.online) {
        const responses = [
          "That's interesting!",
          "Tell me more about that.",
          "I've been thinking about that too.",
          "Thanks for sharing!",
        ];
        const response = responses[Math.floor(Math.random() * responses.length)];
        
        // This would normally be handled by the backend
        console.log('Simulated response:', response);
      }
    }, 2000);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  return (
    <div>
      <h2 className="page-title">Messages</h2>
      <div className="chat-container">
        <div className="chat-sidebar">
          <div className="chat-search">
            <input type="text" placeholder="Search conversations..." />
          </div>
          <div className="chat-list">
            {connections.length === 0 ? (
              <div className="no-connections">No connections yet. Connect with people to start chatting!</div>
            ) : (
              connections.map(user => (
                <div
                  key={user.id}
                  className={`chat-item ${selectedChat === user.id ? 'active' : ''}`}
                  onClick={() => setSelectedChat(user.id)}
                >
                  <div 
                    className="chat-item-avatar"
                    style={{ backgroundColor: user.online ? '#a3d8c4' : '#f0f0f0' }}
                  >
                    {getInitials(user.name)}
                  </div>
                  <div className="chat-item-info">
                    <div className="chat-item-name">{user.name}</div>
                    <div className="chat-item-preview">
                      {user.messages.length > 0 
                        ? user.messages[user.messages.length - 1].text 
                        : 'No messages yet'}
                    </div>
                  </div>
                  <div className="chat-item-meta">
                    <div className="chat-item-time">
                      {user.messages.length > 0 
                        ? formatMessageTime(user.messages[user.messages.length - 1].timestamp)
                        : ''}
                    </div>
                    {user.messages.filter(m => !m.read).length > 0 && (
                      <div className="chat-item-unread">
                        {user.messages.filter(m => !m.read).length}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="chat-main">
          {selectedUser ? (
            <>
              <div className="chat-header">
                <div className="chat-header-info">
                  <div 
                    className="chat-avatar"
                    style={{ backgroundColor: selectedUser.online ? '#a3d8c4' : '#f0f0f0' }}
                  >
                    {getInitials(selectedUser.name)}
                  </div>
                  <div>
                    <h3>{selectedUser.name}</h3>
                    <p className="chat-header-status">
                      {selectedUser.online ? 'Online' : 'Offline'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="chat-messages">
                {selectedUser.messages.length === 0 ? (
                  <div className="no-messages">No messages yet. Start the conversation!</div>
                ) : (
                  selectedUser.messages.map((message, index) => (
                    <div
                      key={index}
                      className={`message ${message.incoming ? 'message-incoming' : 'message-outgoing'}`}
                    >
                      <div className="message-text">{message.text}</div>
                      <div className="message-time">
                        {formatMessageTime(message.timestamp)}
                      </div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>
              <div className="chat-input-container">
                <div className="chat-input">
                  <input
                    type="text"
                    placeholder="Type a message..."
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    disabled={!selectedUser.online}
                  />
                  <Button
                    variant="primary"
                    onClick={handleSendMessage}
                    disabled={!messageInput.trim() || !selectedUser.online}
                  >
                    Send
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="no-messages">Select a conversation to start chatting</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatList;