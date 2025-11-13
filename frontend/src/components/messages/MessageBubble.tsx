import React from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageResponse, UserResponse, ProfileResponse } from '../../services/api';
import { BACKEND_URL } from '../../services/api';

interface MessageBubbleProps {
  msg: MessageResponse;
  index: number;
  isOwn: boolean;
  showSenderName: boolean;
  senderName: string;
  senderAvatar: string;
  currentUserId: number;
  formatMessageTime: (date: string) => string;
  onUserClick: (userId: number) => void;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({
  msg,
  index,
  isOwn,
  showSenderName,
  senderName,
  senderAvatar,
  currentUserId,
  formatMessageTime,
  onUserClick,
}) => {
  const navigate = useNavigate();
  const avatarSize = showSenderName ? '24px' : '32px';
  const avatarStyle = {
    width: avatarSize,
    height: avatarSize,
    fontSize: showSenderName ? '0.75rem' : '0.9rem',
    flexShrink: 0,
    border: isOwn ? '2px solid var(--primary-coral)' : '2px solid rgba(26, 26, 26, 0.1)',
    cursor: 'pointer',
    transition: 'transform 0.2s',
  };

  const Avatar = ({ userId }: { userId: number }) => (
    <div
      className="avatar"
      style={avatarStyle}
      onClick={() => onUserClick(userId)}
      onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.1)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
    >
      {senderAvatar ? (
        <img src={senderAvatar.startsWith('http') ? senderAvatar : `${BACKEND_URL}${senderAvatar}`} alt={senderName} />
      ) : (
        senderName.charAt(0).toUpperCase()
      )}
    </div>
  );

  return (
    <div
      key={`msg-${msg.id}-${index}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isOwn ? 'flex-end' : 'flex-start',
        marginBottom: showSenderName ? '16px' : '8px',
        width: '100%',
      }}
    >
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
          {!isOwn && <Avatar userId={msg.sender_id} />}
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
            onClick={() => onUserClick(isOwn ? currentUserId : msg.sender_id)}
            onMouseEnter={(e) => { e.currentTarget.style.textDecorationColor = 'var(--primary-coral)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.textDecorationColor = 'transparent'; }}
          >
            {senderName}
          </span>
          {isOwn && <Avatar userId={currentUserId} />}
        </div>
      )}

      <div style={{
        display: 'flex',
        justifyContent: isOwn ? 'flex-end' : 'flex-start',
        alignItems: 'flex-end',
        gap: '8px',
        width: '100%'
      }}>
        {!isOwn && !showSenderName && <Avatar userId={msg.sender_id} />}
        
        <div style={{
          maxWidth: '70%',
          padding: '12px 16px',
          borderRadius: isOwn ? 'var(--radius-lg) var(--radius-lg) var(--radius-lg) 4px' : 'var(--radius-lg) var(--radius-lg) 4px var(--radius-lg)',
          backgroundColor: isOwn ? 'rgba(255, 107, 74, 0.1)' : 'rgba(255, 255, 255, 0.9)',
          color: 'var(--text-black)',
          boxShadow: isOwn ? '0 2px 8px rgba(255, 107, 74, 0.2)' : 'var(--shadow-sm)',
          wordWrap: 'break-word',
          border: isOwn ? '1px solid rgba(255, 107, 74, 0.3)' : '1px solid rgba(26, 26, 26, 0.05)',
        }}>
          <div style={{ marginBottom: '4px', lineHeight: '1.5', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.95rem' }}>
            {msg.content?.trim() || <span style={{ fontStyle: 'italic', opacity: 0.7 }}>(empty message)</span>}
          </div>
          <div style={{ fontSize: '0.7rem', opacity: 0.7, textAlign: isOwn ? 'right' : 'left', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: isOwn ? 'flex-end' : 'flex-start', marginTop: '4px' }}>
            <span>{formatMessageTime(msg.created_at)}</span>
            {isOwn && <span style={{ marginLeft: '4px', color: msg.read ? '#2563eb' : 'var(--text-gray)', fontSize: '0.85rem' }}>✓✓</span>}
          </div>
        </div>

        {isOwn && !showSenderName && <Avatar userId={currentUserId} />}
      </div>
    </div>
  );
};

export default MessageBubble;

