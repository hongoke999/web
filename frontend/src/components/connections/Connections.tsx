import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { connectionsAPI, usersAPI, BACKEND_URL } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';

interface ConnectionUser {
  id: number;
  connectionId: number | null; // May be null if we don't have connection ID
  name: string;
  avatar_url: string;
  status: string;
  createdAt: string;
}

const Connections: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [connections, setConnections] = useState<ConnectionUser[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<ConnectionUser[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<ConnectionUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState<number | null>(null);

  useEffect(() => {
    loadConnections();
  }, []);

  const loadConnections = async () => {
    try {
      setLoading(true);
      setError('');

      // Backend returns {connections: [user_id1, user_id2, ...]} for accepted connections
      const connectedUserIds = await connectionsAPI.getConnections();
      
      // Backend returns {connections: [user_id1, user_id2, ...]} for incoming requests only
      const requestsData = await connectionsAPI.getConnectionRequests();
      const incomingUserIds = requestsData.incoming || [];

      // Load connected users (accepted connections)
      const connectedUsers = await Promise.all(
        connectedUserIds.map(async (userId) => {
          try {
            const userData = await usersAPI.getUser(userId);
            const avatarUrl = userData.avatar_url 
              ? (userData.avatar_url.startsWith('http') 
                  ? userData.avatar_url 
                  : `${BACKEND_URL}${userData.avatar_url}`)
              : '';
            return {
              id: userId,
              connectionId: null, // We don't have connection ID from backend
              name: userData.name || `User ${userId}`,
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

      setConnections(connectedUsers.filter((u): u is ConnectionUser => u !== null));

      // Load incoming requests
      // Note: We need connection IDs to accept/decline, but backend only gives us user IDs
      // We'll need to fetch connection details or modify backend to accept user IDs
      const incomingUsers = await Promise.all(
        incomingUserIds.map(async (userId) => {
          try {
            const userData = await usersAPI.getUser(userId);
            const avatarUrl = userData.avatar_url 
              ? (userData.avatar_url.startsWith('http') 
                  ? userData.avatar_url 
                  : `${BACKEND_URL}${userData.avatar_url}`)
              : '';
            // We'll try to get connection ID by making a request or use userId as fallback
            return {
              id: userId,
              connectionId: userId, // Temporarily use userId, backend may need to be updated
              name: userData.name || `User ${userId}`,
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

      setIncomingRequests(incomingUsers.filter((u): u is ConnectionUser => u !== null));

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

  const handleAccept = async (userId: number) => {
    try {
      setProcessing(userId);
      // Backend expects connection ID, but we only have user ID
      // This will fail unless backend is updated to accept user IDs
      // For now, we'll try with user ID and show error if it fails
      await connectionsAPI.acceptConnection(userId);
      await loadConnections();
    } catch (err: any) {
      console.error('Error accepting connection:', err);
      const errorMsg = err.response?.data?.error || 'Failed to accept connection. Backend may need connection ID instead of user ID.';
      alert(errorMsg);
    } finally {
      setProcessing(null);
    }
  };

  const handleDecline = async (userId: number) => {
    try {
      setProcessing(userId);
      // Backend expects connection ID, but we only have user ID
      // This will fail unless backend is updated to accept user IDs
      // For now, we'll try with user ID and show error if it fails
      await connectionsAPI.declineConnection(userId);
      await loadConnections();
    } catch (err: any) {
      console.error('Error declining connection:', err);
      const errorMsg = err.response?.data?.error || 'Failed to decline connection. Backend may need connection ID instead of user ID.';
      alert(errorMsg);
    } finally {
      setProcessing(null);
    }
  };

  const handleDisconnect = async (userId: number) => {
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

  const handleStartChat = (userId: number) => {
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
        {incomingRequests.length > 0 && (
          <div className="card mb-8">
            <div className="card-header">
              <h2 className="card-title">Connection Requests</h2>
              <div className="badge badge-warning">{incomingRequests.length} pending</div>
            </div>
            <div className="card-body">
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
                          backgroundColor: 'var(--secondary-mint)',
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
            </div>
          </div>
        )}

        {/* Connected Users */}
        <div className="card mb-8">
          <div className="card-header">
            <h2 className="card-title">Your Connections</h2>
            <div className="badge badge-success">{connections.length} connected</div>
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
                          backgroundColor: 'var(--secondary-mint)',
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
        {outgoingRequests.length > 0 && (
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Pending Requests</h2>
              <div className="badge badge-secondary">{outgoingRequests.length} sent</div>
            </div>
            <div className="card-body">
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
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Connections;

