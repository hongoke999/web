import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { connectionsAPI, usersAPI } from '../../services/api';
import Button from '../ui/Button';

interface ConnectionUser {
  id: number;
  connectionId: number;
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

      const [connectionsData, requestsData] = await Promise.all([
        connectionsAPI.getConnections(),
        connectionsAPI.getConnectionRequests(),
      ]);

      // Load connected users
      const connectedUserIds = connectionsData
        .filter(c => c.status === 'accepted')
        .map(c => c.target_user_id === user?.id ? c.user_id : c.target_user_id);

      const connectedUsers = await Promise.all(
        connectedUserIds.map(async (userId) => {
          try {
            const userData = await usersAPI.getUser(userId);
            const conn = connectionsData.find(
              c => (c.user_id === userId && c.target_user_id === user?.id) ||
                   (c.target_user_id === userId && c.user_id === user?.id)
            );
            return {
              id: userId,
              connectionId: conn?.id || 0,
              name: userData.name || `User ${userId}`,
              avatar_url: userData.avatar_url || '',
              status: 'accepted',
              createdAt: conn?.created_at || '',
            };
          } catch (err) {
            return null;
          }
        })
      );

      setConnections(connectedUsers.filter((u): u is ConnectionUser => u !== null));

      // Load incoming requests
      const incomingUserIds = requestsData.incoming.map(r => r.user_id);
      const incomingUsers = await Promise.all(
        incomingUserIds.map(async (userId) => {
          try {
            const userData = await usersAPI.getUser(userId);
            const req = requestsData.incoming.find(r => r.user_id === userId);
            return {
              id: userId,
              connectionId: req?.id || 0,
              name: userData.name || `User ${userId}`,
              avatar_url: userData.avatar_url || '',
              status: 'pending',
              createdAt: req?.created_at || '',
            };
          } catch (err) {
            return null;
          }
        })
      );

      setIncomingRequests(incomingUsers.filter((u): u is ConnectionUser => u !== null));

      // Load outgoing requests
      const outgoingUserIds = requestsData.outgoing.map(r => r.target_user_id);
      const outgoingUsers = await Promise.all(
        outgoingUserIds.map(async (userId) => {
          try {
            const userData = await usersAPI.getUser(userId);
            const req = requestsData.outgoing.find(r => r.target_user_id === userId);
            return {
              id: userId,
              connectionId: req?.id || 0,
              name: userData.name || `User ${userId}`,
              avatar_url: userData.avatar_url || '',
              status: 'pending',
              createdAt: req?.created_at || '',
            };
          } catch (err) {
            return null;
          }
        })
      );

      setOutgoingRequests(outgoingUsers.filter((u): u is ConnectionUser => u !== null));
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load connections');
      console.error('Error loading connections:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (connectionId: number) => {
    try {
      setProcessing(connectionId);
      await connectionsAPI.acceptConnection(connectionId);
      await loadConnections();
    } catch (err: any) {
      console.error('Error accepting connection:', err);
    } finally {
      setProcessing(null);
    }
  };

  const handleDecline = async (connectionId: number) => {
    try {
      setProcessing(connectionId);
      await connectionsAPI.declineConnection(connectionId);
      await loadConnections();
    } catch (err: any) {
      console.error('Error declining connection:', err);
    } finally {
      setProcessing(null);
    }
  };

  const handleDisconnect = async (connectionId: number) => {
    if (!window.confirm('Are you sure you want to disconnect?')) {
      return;
    }
    try {
      setProcessing(connectionId);
      await connectionsAPI.disconnectUser(connectionId);
      await loadConnections();
    } catch (err: any) {
      console.error('Error disconnecting:', err);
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
      <header>
        <div className="container header-content">
          <div className="logo">match-me</div>
          <nav>
            <ul>
              <li>
                <Link to="/discover" className="nav-link">Discover</Link>
              </li>
              <li>
                <Link to="/connections" className="nav-link active">Connections</Link>
              </li>
              <li>
                <Link to="/messages" className="nav-link">Messages</Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>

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
                          onClick={() => handleAccept(req.connectionId)}
                          loading={processing === req.connectionId}
                          disabled={processing !== null}
                        >
                          Accept
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDecline(req.connectionId)}
                          loading={processing === req.connectionId}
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
                          onClick={() => handleDisconnect(conn.connectionId)}
                          loading={processing === conn.connectionId}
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

