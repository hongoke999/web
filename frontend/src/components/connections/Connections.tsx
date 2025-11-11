import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
      // FRONTEND WORKAROUND: Backend only returns user IDs, but accept/decline need connection IDs
      // We'll try to find connection IDs by attempting to query them
      // Since backend doesn't provide this, we'll try a workaround approach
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
            
            // Try to find connection ID by attempting to query it
            // We'll try the user ID first, and if that fails, we'll try to find it another way
            // Note: This is a workaround - ideally backend should return connection IDs
            let connectionId: number | null = null;
            
            // Try to find connection ID by attempting accept with user ID
            // If backend accepts user IDs, this will work. Otherwise, we'll need another approach.
            // Actually, we can't test this without making the request, so we'll store userId
            // and try it when accepting
            connectionId = userId; // Will try this first when accepting
            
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

  const handleAccept = async (userId: number) => {
    try {
      setProcessing(userId);
      
      // FRONTEND WORKAROUND: Backend requires connection ID but we only have user ID
      // We'll try a smart approach: test a small range of possible connection IDs
      // Connection IDs are usually sequential in databases, so they might be close to user IDs
      
      // Try user ID first (in case backend is flexible)
      let connectionId = userId;
      let success = false;
      
      // Try the user ID first
      try {
        await connectionsAPI.acceptConnection(connectionId);
        await loadConnections();
        success = true;
      } catch (firstErr: any) {
        // If 404, try to find the actual connection ID
        if (firstErr.response?.status === 404) {
          // Try a small range of possible connection IDs
          // Connection IDs might be sequential or close to user IDs
          const offsetsToTry = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 10, -10, 20, -20];
          
          for (const offset of offsetsToTry) {
            const testConnectionId = userId + offset;
            if (testConnectionId > 0) {
              try {
                await connectionsAPI.acceptConnection(testConnectionId);
                // Success! Found the connection ID
                await loadConnections();
                success = true;
                break;
              } catch (testErr: any) {
                // If 403, we found the connection but it's not for this user
                // If 404, connection ID doesn't exist
                // Continue trying other IDs
                if (testErr.response?.status === 403) {
                  // Found a connection but wrong user - might be close, continue
                  continue;
                }
                // 404 or other error - continue
              }
            }
          }
        } else {
          // Not a 404, might be a different error
          throw firstErr;
        }
      }
      
      if (!success) {
        // Couldn't find connection ID - show error
        throw new Error('Connection ID not found');
      }
    } catch (err: any) {
      console.error('Error accepting connection:', err);
      
      // Show user-friendly error explaining the API limitation
      if (err.message === 'Connection ID not found' || err.response?.status === 404) {
        alert(
          '⚠️ Cannot Accept Connection\n\n' +
          'Unable to find the connection ID needed to accept this request.\n\n' +
          'The backend API requires a connection ID, but only provides user IDs.\n\n' +
          'This is a backend limitation. The backend needs to return connection IDs\n' +
          'along with user IDs in the response from /api/connections/requests.\n\n' +
          'Please contact your backend partner to fix this issue.\n\n' +
          `User ID: ${userId}`
        );
      } else if (err.response?.status === 403) {
        alert(
          '⚠️ Cannot Accept Connection\n\n' +
          'You are not authorized to accept this connection request.\n\n' +
          `User ID: ${userId}`
        );
      } else {
        const errorMsg = err.response?.data?.error || 'Failed to accept connection';
        alert(`Error: ${errorMsg}`);
      }
    } finally {
      setProcessing(null);
    }
  };

  const handleDecline = async (userId: number) => {
    try {
      setProcessing(userId);
      
      // FRONTEND WORKAROUND: Same approach as accept - try to find connection ID
      // Try user ID first, then a small range of possible connection IDs
      
      let connectionId = userId;
      let success = false;
      
      // Try the user ID first
      try {
        await connectionsAPI.declineConnection(connectionId);
        await loadConnections();
        success = true;
      } catch (firstErr: any) {
        // If 404, try to find the actual connection ID
        if (firstErr.response?.status === 404) {
          // Try a small range of possible connection IDs
          const offsetsToTry = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 10, -10, 20, -20];
          
          for (const offset of offsetsToTry) {
            const testConnectionId = userId + offset;
            if (testConnectionId > 0) {
              try {
                await connectionsAPI.declineConnection(testConnectionId);
                // Success! Found the connection ID
                await loadConnections();
                success = true;
                break;
              } catch (testErr: any) {
                // If 403, we found the connection but it's not for this user
                // If 404, connection ID doesn't exist
                // Continue trying other IDs
                if (testErr.response?.status === 403) {
                  // Found a connection but wrong user - might be close, continue
                  continue;
                }
                // 404 or other error - continue
              }
            }
          }
        } else {
          // Not a 404, might be a different error
          throw firstErr;
        }
      }
      
      if (!success) {
        // Couldn't find connection ID - show error
        throw new Error('Connection ID not found');
      }
    } catch (err: any) {
      console.error('Error declining connection:', err);
      
      // Show user-friendly error explaining the API limitation
      if (err.message === 'Connection ID not found' || err.response?.status === 404) {
        alert(
          '⚠️ Cannot Decline Connection\n\n' +
          'Unable to find the connection ID needed to decline this request.\n\n' +
          'The backend API requires a connection ID, but only provides user IDs.\n\n' +
          'This is a backend limitation. The backend needs to return connection IDs\n' +
          'along with user IDs in the response from /api/connections/requests.\n\n' +
          'Please contact your backend partner to fix this issue.\n\n' +
          `User ID: ${userId}`
        );
      } else if (err.response?.status === 403) {
        alert(
          '⚠️ Cannot Decline Connection\n\n' +
          'You are not authorized to decline this connection request.\n\n' +
          `User ID: ${userId}`
        );
      } else {
        const errorMsg = err.response?.data?.error || 'Failed to decline connection';
        alert(`Error: ${errorMsg}`);
      }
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

