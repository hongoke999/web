import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { connectionsAPI, usersAPI, BACKEND_URL } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';

interface ConnectionUser {
  id: string | number;
  connectionId: string | null; // May be null if we don't have connection ID
  name: string;
  avatar_url: string;
  status: string;
  createdAt: string;
}

const Connections: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [connections, setConnections] = useState<ConnectionUser[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<ConnectionUser[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<ConnectionUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState<string | number | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<Record<string | number, boolean>>({});
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    loadConnections();
  }, []);

  // WebSocket connection for real-time online status
  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    const BACKEND_WS_URL = BACKEND_URL.replace('http://', 'ws://').replace('https://', 'wss://');
    const wsUrl = `${BACKEND_WS_URL}/ws?token=${token}`;
    
    let isMounted = true;
    let ws: WebSocket | null = null;

    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[Connections WebSocket] Connected');
      };

      ws.onmessage = (event) => {
        if (!isMounted) return;
        
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'user_online' || data.type === 'user_offline') {
            const userId = data.user_id;
            const isOnline = data.type === 'user_online';
            setOnlineUsers(prev => ({ ...prev, [userId]: isOnline }));
          }
        } catch (err) {
          console.error('[Connections WebSocket] Error parsing message:', err);
        }
      };

      ws.onerror = (error) => {
        console.error('[Connections WebSocket] Error:', error);
      };

      ws.onclose = () => {
        console.log('[Connections WebSocket] Disconnected');
        wsRef.current = null;
      };
    } catch (err) {
      console.error('[Connections WebSocket] Connection error:', err);
    }

    return () => {
      isMounted = false;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
      wsRef.current = null;
    };
  }, [user]);

  const loadConnections = async () => {
    try {
      setLoading(true);
      setError('');

      // Backend returns {connections: [user_id1, user_id2, ...]} for accepted connections
      const connectedUserIds = await connectionsAPI.getConnections();
      
      // Backend now returns {connection_requests: [{user_id, connection_id}, ...]}
      const requestsData = await connectionsAPI.getConnectionRequests();
      const incomingUserIds = requestsData.incoming || [];
      const connectionIdMap = requestsData.incomingMap || new Map<string, string>();

      // Load connected users (accepted connections)
      const connectedUsers = await Promise.all(
        connectedUserIds.map(async (userId) => {
          try {
            const [userData, userProfile] = await Promise.all([
              usersAPI.getUser(userId),
              usersAPI.getUserProfile(userId).catch(() => null),
            ]);
            
            // Get full name from profile if available, otherwise use userData.name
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
            
            return {
              id: userId,
              connectionId: null, // We don't have connection ID from backend
              name: fullName,
              avatar_url: avatarUrl,
              status: 'accepted',
              createdAt: '',
            };
          } catch (err) {
            console.error(`Error loading user ${userId}:`, err);
            return null;
          }
        })
      );

      const validConnections = connectedUsers.filter((u) => u !== null) as ConnectionUser[];
      setConnections(validConnections);

      // Load incoming requests
      // Backend now provides connection IDs, so we can use them directly
      const incomingUsers = await Promise.all(
        incomingUserIds.map(async (userId) => {
          try {
            const [userData, userProfile] = await Promise.all([
              usersAPI.getUser(userId),
              usersAPI.getUserProfile(userId).catch(() => null),
            ]);
            
            // Get full name from profile if available, otherwise use userData.name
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
            
            // Get connection ID from the map provided by backend
            const connectionId = connectionIdMap.get(userId) || null;
            
            return {
              id: userId,
              connectionId: connectionId,
              name: fullName,
              avatar_url: avatarUrl,
              status: 'pending',
              createdAt: '',
            };
          } catch (err) {
            console.error(`Error loading incoming request user ${userId}:`, err);
            return null;
          }
        })
      );

      const validIncoming = incomingUsers.filter((u) => u !== null) as ConnectionUser[];
      setIncomingRequests(validIncoming);

      // Outgoing requests - backend doesn't provide this endpoint
      // For now, we'll leave it empty or handle it differently
      setOutgoingRequests([]);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load connections');
      console.error('Error loading connections:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (userId: string | number) => {
    try {
      setProcessing(userId);
      
      // Find the connection ID for this user from the incoming requests
      const request = incomingRequests.find(req => req.id === userId);
      const connectionId = request?.connectionId;
      
      if (!connectionId) {
        throw new Error('Connection ID not found for this user');
      }
      
      // Backend now provides connection IDs, so we can use them directly
      await connectionsAPI.acceptConnection(connectionId);
      await loadConnections();
    } catch (err: any) {
      console.error('Error accepting connection:', err);
      
      if (err.message === 'Connection ID not found for this user') {
        alert(
          '⚠️ Cannot Accept Connection\n\n' +
          'Unable to find the connection ID for this request.\n\n' +
          'Please refresh the page and try again.\n\n' +
          `User ID: ${userId}`
        );
      } else if (err.response?.status === 403) {
        alert(
          '⚠️ Cannot Accept Connection\n\n' +
          'You are not authorized to accept this connection request.\n\n' +
          `User ID: ${userId}`
        );
      } else if (err.response?.status === 404) {
        alert(
          '⚠️ Cannot Accept Connection\n\n' +
          'Connection request not found. It may have already been accepted or declined.\n\n' +
          `User ID: ${userId}`
        );
      } else {
        const errorMsg = err.response?.data?.error || err.message || 'Failed to accept connection';
        alert(`Error: ${errorMsg}`);
      }
    } finally {
      setProcessing(null);
    }
  };

  const handleDecline = async (userId: string | number) => {
    try {
      setProcessing(userId);
      
      // Find the connection ID for this user from the incoming requests
      const request = incomingRequests.find(req => req.id === userId);
      const connectionId = request?.connectionId;
      
      if (!connectionId) {
        throw new Error('Connection ID not found for this user');
      }
      
      // Backend now provides connection IDs, so we can use them directly
      await connectionsAPI.declineConnection(connectionId);
      await loadConnections();
    } catch (err: any) {
      console.error('Error declining connection:', err);
      
      if (err.message === 'Connection ID not found for this user') {
        alert(
          '⚠️ Cannot Decline Connection\n\n' +
          'Unable to find the connection ID for this request.\n\n' +
          'Please refresh the page and try again.\n\n' +
          `User ID: ${userId}`
        );
      } else if (err.response?.status === 403) {
        alert(
          '⚠️ Cannot Decline Connection\n\n' +
          'You are not authorized to decline this connection request.\n\n' +
          `User ID: ${userId}`
        );
      } else if (err.response?.status === 404) {
        alert(
          '⚠️ Cannot Decline Connection\n\n' +
          'Connection request not found. It may have already been accepted or declined.\n\n' +
          `User ID: ${userId}`
        );
      } else {
        const errorMsg = err.response?.data?.error || err.message || 'Failed to decline connection';
        alert(`Error: ${errorMsg}`);
      }
    } finally {
      setProcessing(null);
    }
  };

  const handleDisconnect = async (userId: string | number) => {
    if (!window.confirm('Are you sure you want to disconnect?')) {
      return;
    }
    try {
      setProcessing(userId);
      // Backend disconnect accepts user ID, not connection ID
      await connectionsAPI.disconnectUser(userId);
      await loadConnections();
    } catch (err: any) {
      console.error('Error disconnecting:', err);
      alert(err.response?.data?.error || 'Failed to disconnect. Please try again.');
    } finally {
      setProcessing(null);
    }
  };

  const handleStartChat = (userId: string | number) => {
    navigate(`/messages?user=${userId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-warm-white">
        <div className="text-center">
          <div className="text-xl font-semibold mb-2">Loading connections...</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}>
      <Header />

      <main className="container" style={{ paddingTop: '40px', paddingBottom: '40px' }}>
        {error && (
          <div className="card mb-8">
            <div className="error-message">{error}</div>
          </div>
        )}

        {/* Incoming Connection Requests */}
        <div className="card mb-8">
          <div className="card-header">
            <h2 className="card-title">Connection Requests</h2>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {incomingRequests.length > 0 ? (
                <div className="badge badge-warning">{incomingRequests.length} pending</div>
              ) : (
                <div className="badge badge-secondary">No pending requests</div>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={loadConnections}
                disabled={loading}
              >
                🔄 Refresh
              </Button>
            </div>
          </div>
          <div className="card-body">
            {incomingRequests.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {incomingRequests.map((req) => (
                  <div key={req.id} className="card hover:shadow-lg transition-all">
                    <div className="card-body text-center">
                      <div style={{ position: 'relative', display: 'inline-block', marginBottom: '16px' }}>
                        <div className="avatar mx-auto" style={{ width: '80px', height: '80px', fontSize: '2rem' }}>
                          {req.avatar_url ? (
                            <img src={req.avatar_url} alt={req.name} />
                          ) : (
                            req.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        {/* Online indicator */}
                        <span style={{
                          position: 'absolute',
                          bottom: '4px',
                          right: '4px',
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          backgroundColor: onlineUsers[req.id] !== false ? 'var(--secondary-mint)' : 'var(--gray-400)',
                          border: '3px solid white',
                          display: 'inline-block'
                        }}></span>
                      </div>
                      <h3 className="card-title mb-2">{req.name}</h3>
                      <div className="flex gap-2 justify-center mt-4">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleAccept(req.id)}
                          loading={processing === req.id}
                          disabled={processing !== null}
                        >
                          Accept
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDecline(req.id)}
                          loading={processing === req.id}
                          disabled={processing !== null}
                        >
                          Decline
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <div className="text-4xl mb-4">📩</div>
                <p className="text-gray-600 mb-2">No pending connection requests</p>
                <p className="text-sm text-gray-500">When someone sends you a connection request, it will appear here</p>
              </div>
            )}
          </div>
        </div>

        {/* Connected Users */}
        <div className="card mb-8">
          <div className="card-header">
            <h2 className="card-title">Your Connections</h2>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <div className="badge badge-success">{connections.length} connected</div>
              <Button
                variant="ghost"
                size="sm"
                onClick={loadConnections}
                disabled={loading}
              >
                🔄 Refresh
              </Button>
            </div>
          </div>
          <div className="card-body">
            {connections.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-4">🤝</div>
                <h3 className="text-xl font-semibold mb-2">No connections yet</h3>
                <p className="text-gray-600 mb-4">
                  Start connecting with people from the Discover page!
                </p>
                <Button variant="primary" onClick={() => navigate('/discover')}>
                  Discover People
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {connections.map((conn) => (
                  <div key={conn.id} className="card hover:shadow-lg transition-all">
                    <div className="card-body text-center">
                      <div style={{ position: 'relative', display: 'inline-block', marginBottom: '16px' }}>
                        <div className="avatar mx-auto" style={{ width: '80px', height: '80px', fontSize: '2rem' }}>
                          {conn.avatar_url ? (
                            <img src={conn.avatar_url} alt={conn.name} />
                          ) : (
                            conn.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        {/* Online indicator */}
                        <span style={{
                          position: 'absolute',
                          bottom: '4px',
                          right: '4px',
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          backgroundColor: onlineUsers[conn.id] !== false ? 'var(--secondary-mint)' : 'var(--gray-400)',
                          border: '3px solid white',
                          display: 'inline-block'
                        }}></span>
                      </div>
                      <h3 className="card-title mb-2">{conn.name}</h3>
                      <div className="flex gap-2 justify-center mt-4">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleStartChat(conn.id)}
                        >
                          Message
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDisconnect(conn.id)}
                          loading={processing === conn.id}
                          disabled={processing !== null}
                        >
                          Disconnect
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Outgoing Requests */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Sent Requests</h2>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {outgoingRequests.length > 0 ? (
                <div className="badge badge-secondary">{outgoingRequests.length} sent</div>
              ) : (
                <div className="badge badge-secondary">No sent requests</div>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={loadConnections}
                disabled={loading}
              >
                🔄 Refresh
              </Button>
            </div>
          </div>
          <div className="card-body">
            {outgoingRequests.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {outgoingRequests.map((req) => (
                  <div key={req.id} className="card">
                    <div className="card-body text-center">
                      <div className="avatar mx-auto mb-4" style={{ width: '80px', height: '80px', fontSize: '2rem' }}>
                        {req.avatar_url ? (
                          <img src={req.avatar_url} alt={req.name} />
                        ) : (
                          req.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <h3 className="card-title mb-2">{req.name}</h3>
                      <p className="text-sm text-gray-600">Waiting for response...</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <div className="text-4xl mb-4">📤</div>
                <p className="text-gray-600 mb-2">No sent requests</p>
                <p className="text-sm text-gray-500">Requests you send will appear here</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Connections;

