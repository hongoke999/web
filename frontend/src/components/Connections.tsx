import React, { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';

const Connections: React.FC = () => {
  const { state, acceptRequest, declineRequest, cancelRequest, setCurrentScreen } = useApp();
  const { connections, pending } = state;
  const [activeTab, setActiveTab] = useState<'connections' | 'incoming' | 'outgoing'>('connections');

  const getInitials = (name: string) => {
    return name.split(' ').map(word => word[0]).join('').toUpperCase().substring(0, 2);
  };

  const handleMessage = (userId: number) => {
    // Set active chat and navigate to messages
    // This would be implemented in a real app
    setCurrentScreen('chat-list');
  };

  const renderConnectionCard = (user: any, type: 'connection' | 'incoming' | 'outgoing') => {
    let actions = null;

    switch (type) {
      case 'connection':
        actions = (
          <div className="connection-actions">
            <Button 
              variant="primary" 
              onClick={() => handleMessage(user.id)}
              className="message-btn"
            >
              Message
            </Button>
            <Button 
              variant="error" 
              onClick={() => {/* Implement disconnect */}}
              className="disconnect-btn"
            >
              Disconnect
            </Button>
          </div>
        );
        break;
      case 'incoming':
        actions = (
          <div className="connection-actions">
            <Button 
              variant="success" 
              onClick={() => acceptRequest(user.id)}
              className="accept-btn"
            >
              Accept
            </Button>
            <Button 
              variant="error" 
              onClick={() => declineRequest(user.id)}
              className="decline-btn"
            >
              Decline
            </Button>
          </div>
        );
        break;
      case 'outgoing':
        actions = (
          <div className="connection-actions">
            <Button 
              variant="error" 
              onClick={() => cancelRequest(user.id)}
              className="cancel-btn"
            >
              Cancel Request
            </Button>
          </div>
        );
        break;
    }

    return (
      <div key={user.id} className="connection-card">
        <div className="connection-header">
          <div 
            className="connection-avatar"
            style={{ backgroundColor: user.online ? '#a3d8c4' : '#f0f0f0' }}
          >
            {getInitials(user.name)}
          </div>
          <h3 className="connection-name">{user.name}</h3>
          <span className={`connection-status ${user.online ? 'status-online' : 'status-offline'}`}>
            {user.online ? 'Online' : 'Offline'}
          </span>
        </div>
        <div className="connection-body">
          <div className="connection-interests">
            <span className="interest-tag">{user.bio.split(' ')[0]}</span>
            <span className="interest-tag">
              {type === 'incoming' ? 'Request' : type === 'outgoing' ? 'Pending' : 'Chat'}
            </span>
            <span className="interest-tag">
              {type === 'incoming' ? 'Pending' : type === 'outgoing' ? 'Requested' : 'Meetup'}
            </span>
          </div>
          {actions}
        </div>
      </div>
    );
  };

  return (
    <div>
      <h2 className="page-title">My Connections</h2>
      <div className="connections-tabs">
        <div className="tab-buttons">
          <button 
            className={`tab-btn ${activeTab === 'connections' ? 'active' : ''}`}
            onClick={() => setActiveTab('connections')}
          >
            Connections
          </button>
          <button 
            className={`tab-btn ${activeTab === 'incoming' ? 'active' : ''}`}
            onClick={() => setActiveTab('incoming')}
          >
            Incoming Requests
          </button>
          <button 
            className={`tab-btn ${activeTab === 'outgoing' ? 'active' : ''}`}
            onClick={() => setActiveTab('outgoing')}
          >
            Outgoing Requests
          </button>
        </div>
        <div className="tab-content">
          <div className={`tab-pane ${activeTab === 'connections' ? 'active' : ''}`}>
            <div className="connections-grid">
              {connections.length === 0 ? (
                <div className="card">
                  <p>No connections yet</p>
                </div>
              ) : (
                connections.map(user => renderConnectionCard(user, 'connection'))
              )}
            </div>
          </div>
          <div className={`tab-pane ${activeTab === 'incoming' ? 'active' : ''}`}>
            <div className="connections-grid">
              {pending.incoming.length === 0 ? (
                <div className="card">
                  <p>No incoming requests</p>
                </div>
              ) : (
                pending.incoming.map(user => renderConnectionCard(user, 'incoming'))
              )}
            </div>
          </div>
          <div className={`tab-pane ${activeTab === 'outgoing' ? 'active' : ''}`}>
            <div className="connections-grid">
              {pending.outgoing.length === 0 ? (
                <div className="card">
                  <p>No outgoing requests</p>
                </div>
              ) : (
                pending.outgoing.map(user => renderConnectionCard(user, 'outgoing'))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Connections;