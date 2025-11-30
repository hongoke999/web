import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { api } from '../services/api';
import { User, Profile, Bio } from '../types';
import { cleanUsername, formatUsername } from '../utils/username';

interface ConnectionRequest {
  id: string;
  requester_id: string;
  receiver_id: string;
  status: string;
}

interface ConnectionData {
  user: User;
  profile: Profile;
  bio?: Bio;
  requestId?: string;
}

const Connections: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [connections, setConnections] = useState<ConnectionData[]>([]);
  const [requests, setRequests] = useState<ConnectionData[]>([]);
  const [sentRequests, setSentRequests] = useState<ConnectionData[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Set active tab based on navigation state or default to 'connections'
  const [activeTab, setActiveTab] = useState<'connections' | 'requests' | 'sent'>(
    location.state?.activeTab || 'connections'
  );

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [connectionIds, requestData, sentRequestData] = await Promise.all([
        api.getConnections(),
        api.getConnectionRequests().catch(() => []),
        api.getSentConnectionRequests().catch(() => []),
      ]);

      // Load connection users
      const connectionUsers = await Promise.all(
        connectionIds.map(async (id) => {
          try {
            const [user, profile, bio] = await Promise.allSettled([
              api.getUser(id),
              api.getUserProfile(id),
              api.getUserBio(id).catch(() => null), // Bio might not be available
            ]);
            
            // Check if we got the essential data
            if (user.status === 'rejected') {
              console.error(`Failed to fetch user ${id}:`, user.reason);
              return null;
            }
            if (profile.status === 'rejected') {
              console.error(`Failed to fetch profile for user ${id}:`, profile.reason);
              return null;
            }
            
            return {
              user: user.status === 'fulfilled' ? user.value : null,
              profile: profile.status === 'fulfilled' ? profile.value : null,
              bio: bio.status === 'fulfilled' ? (bio.value || undefined) : undefined,
            };
          } catch (err) {
            console.error(`Error loading connection user ${id}:`, err);
            return null;
          }
        })
      );

      setConnections(
        connectionUsers.filter(
          (c) => c !== null && c.user !== null && c.profile !== null
        ) as ConnectionData[]
      );

      // Load incoming request users
      const requestUsers = await Promise.all(
        requestData.map(async (req: ConnectionRequest) => {
          try {
            const [user, profile, bio] = await Promise.allSettled([
              api.getUser(req.requester_id),
              api.getUserProfile(req.requester_id),
              api.getUserBio(req.requester_id).catch(() => null),
            ]);
            
            // Check if we got the essential data
            if (user.status === 'rejected') {
              console.error(`Failed to fetch user ${req.requester_id}:`, user.reason);
              return null;
            }
            if (profile.status === 'rejected') {
              console.error(`Failed to fetch profile for user ${req.requester_id}:`, profile.reason);
              return null;
            }
            
            const result: ConnectionData & { requestId: string } = {
              user: user.status === 'fulfilled' ? user.value : null!,
              profile: profile.status === 'fulfilled' ? profile.value : null!,
              bio: bio.status === 'fulfilled' ? (bio.value || undefined) : undefined,
              requestId: req.id,
            };
            return result;
          } catch (err) {
            console.error(`Error loading request user ${req.requester_id}:`, err);
            return null;
          }
        })
      );

      setRequests(
        requestUsers.filter(
          (r) => r !== null && r.user !== null && r.profile !== null && r.requestId !== undefined
        ) as (ConnectionData & { requestId: string })[]
      );

      // Load sent request users
      const sentRequestUsers = await Promise.all(
        sentRequestData.map(async (req: ConnectionRequest) => {
          try {
            const [user, profile, bio] = await Promise.allSettled([
              api.getUser(req.receiver_id),
              api.getUserProfile(req.receiver_id),
              api.getUserBio(req.receiver_id).catch(() => null),
            ]);
            
            // Check if we got the essential data
            if (user.status === 'rejected') {
              console.error(`Failed to fetch user ${req.receiver_id}:`, user.reason);
              return null;
            }
            if (profile.status === 'rejected') {
              console.error(`Failed to fetch profile for user ${req.receiver_id}:`, profile.reason);
              return null;
            }
            
            const result: ConnectionData & { requestId: string } = {
              user: user.status === 'fulfilled' ? user.value : null!,
              profile: profile.status === 'fulfilled' ? profile.value : null!,
              bio: bio.status === 'fulfilled' ? (bio.value || undefined) : undefined,
              requestId: req.id,
            };
            return result;
          } catch (err) {
            console.error(`Error loading sent request user ${req.receiver_id}:`, err);
            return null;
          }
        })
      );

      setSentRequests(
        sentRequestUsers.filter(
          (r) => r !== null && r.user !== null && r.profile !== null && r.requestId !== undefined
        ) as (ConnectionData & { requestId: string })[]
      );
    } catch (err) {
      console.error('Error loading connections:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (requesterId: string) => {
    try {
      await api.acceptConnection(requesterId);
      loadData();
    } catch (err) {
      alert('Failed to accept connection');
    }
  };

  const handleReject = async (requesterId: string) => {
    try {
      await api.rejectConnection(requesterId);
      loadData();
    } catch (err) {
      alert('Failed to reject connection');
    }
  };

  const handleCancelRequest = async (userId: string) => {
    if (!confirm('Are you sure you want to cancel this connection request?')) return;
    try {
      await api.cancelConnectionRequest(userId);
      loadData();
    } catch (err) {
      alert('Failed to cancel connection request');
    }
  };

  const handleDisconnect = async (userId: string) => {
    if (!confirm('Are you sure you want to disconnect?')) return;
    try {
      await api.disconnect(userId);
      loadData();
    } catch (err) {
      alert('Failed to disconnect');
    }
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={() => setActiveTab('connections')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'connections' ? 'var(--primary)' : 'transparent',
            color: activeTab === 'connections' ? 'white' : 'var(--text)',
            border: 'none',
            borderBottom: activeTab === 'connections' ? '2px solid var(--primary)' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Connections ({connections.length})
        </button>
        <button
          onClick={() => setActiveTab('requests')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'requests' ? 'var(--primary)' : 'transparent',
            color: activeTab === 'requests' ? 'white' : 'var(--text)',
            border: 'none',
            borderBottom: activeTab === 'requests' ? '2px solid var(--primary)' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Requests ({requests.length})
        </button>
        <button
          onClick={() => setActiveTab('sent')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'sent' ? 'var(--primary)' : 'transparent',
            color: activeTab === 'sent' ? 'white' : 'var(--text)',
            border: 'none',
            borderBottom: activeTab === 'sent' ? '2px solid var(--primary)' : '2px solid transparent',
            cursor: 'pointer',
          }}
        >
          Sent ({sentRequests.length})
        </button>
      </div>

      {activeTab === 'connections' && (
        <div>
          {connections.length === 0 ? (
            <div className="card" style={{ textAlign: 'center' }}>
              <p style={{ color: 'var(--text-light)' }}>No connections yet. Start discovering people!</p>
              <button onClick={() => navigate('/recommendations')} className="btn btn-primary" style={{ marginTop: '1rem' }}>
                Discover People
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
              {connections.map((conn) => (
                <div key={conn.user.id} className="card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                    <div
                      style={{
                        width: '3rem',
                        height: '3rem',
                        borderRadius: '50%',
                        background: 'var(--bg)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.5rem',
                        overflow: 'hidden',
                      }}
                    >
                      {conn.user.profile_picture && conn.user.profile_picture !== '👤' ? (
                        <img
                          src={conn.user.profile_picture}
                          alt={conn.user.username}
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
                    <div>
                      <h3>{conn.profile.first_name} {conn.profile.last_name}</h3>
                      {cleanUsername(conn.user.username) && (
                        <p style={{ color: 'var(--text-light)', fontSize: '0.875rem' }}>
                          {formatUsername(conn.user.username)}
                        </p>
                      )}
                      {conn.profile.about_me && (
                        <p style={{ fontSize: '0.875rem', marginTop: '0.25rem', color: 'var(--text-light)' }}>
                          {conn.profile.about_me.length > 50 ? conn.profile.about_me.substring(0, 50) + '...' : conn.profile.about_me}
                        </p>
                      )}
                      {conn.bio && (
                        <div style={{ marginTop: '0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                          {conn.bio.interests && conn.bio.interests.slice(0, 3).map((interest, idx) => (
                            <span key={idx} style={{ fontSize: '0.75rem', background: 'var(--bg)', padding: '0.25rem 0.5rem', borderRadius: '0.25rem' }}>
                              {interest}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => navigate(`/messages?user=${conn.user.id}`)}
                      className="btn btn-primary"
                      style={{ flex: 1, justifyContent: 'center' }}
                    >
                      Message
                    </button>
                    <button
                      onClick={() => navigate(`/users/${conn.user.id}`)}
                      className="btn btn-secondary"
                      style={{ flex: 1, justifyContent: 'center' }}
                    >
                      View
                    </button>
                    <button
                      onClick={() => handleDisconnect(conn.user.id)}
                      className="btn btn-danger"
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'requests' && (
        <div>
          {requests.length === 0 ? (
            <div className="card" style={{ textAlign: 'center' }}>
              <p style={{ color: 'var(--text-light)' }}>No pending connection requests.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
              {requests.map((req) => (
                <div key={req.user.id} className="card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                    <div
                      style={{
                        width: '3rem',
                        height: '3rem',
                        borderRadius: '50%',
                        background: 'var(--bg)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.5rem',
                        overflow: 'hidden',
                      }}
                    >
                      {req.user.profile_picture && req.user.profile_picture !== '👤' ? (
                        <img
                          src={req.user.profile_picture}
                          alt={req.user.username}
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
                    <div>
                      <h3>{req.profile.first_name} {req.profile.last_name}</h3>
                      {cleanUsername(req.user.username) && (
                        <p style={{ color: 'var(--text-light)', fontSize: '0.875rem' }}>
                          {formatUsername(req.user.username)}
                        </p>
                      )}
                      {req.profile.about_me && (
                        <p style={{ fontSize: '0.875rem', marginTop: '0.25rem', color: 'var(--text-light)' }}>
                          {req.profile.about_me.length > 50 ? req.profile.about_me.substring(0, 50) + '...' : req.profile.about_me}
                        </p>
                      )}
                      {req.bio && (
                        <div style={{ marginTop: '0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                          {req.bio.interests && req.bio.interests.slice(0, 3).map((interest, idx) => (
                            <span key={idx} style={{ fontSize: '0.75rem', background: 'var(--bg)', padding: '0.25rem 0.5rem', borderRadius: '0.25rem' }}>
                              {interest}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem',}}>
                    <button
                      onClick={() => handleAccept(req.user.id)}
                      className="btn btn-success"
                      style={{ flex: 1, justifyContent: 'center' }}
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => handleReject(req.user.id)}
                      className="btn btn-danger"
                      style={{ flex: 1, justifyContent: 'center' }}
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => navigate(`/users/${req.user.id}`)}
                      className="btn btn-secondary"
                    >
                      View
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'sent' && (
        <div>
          {sentRequests.length === 0 ? (
            <div className="card" style={{ textAlign: 'center' }}>
              <p style={{ color: 'var(--text-light)' }}>No sent connection requests.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
              {sentRequests.map((req) => (
                <div key={req.user.id} className="card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                    <div
                      style={{
                        width: '3rem',
                        height: '3rem',
                        borderRadius: '50%',
                        background: 'var(--bg)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.5rem',
                        overflow: 'hidden',
                      }}
                    >
                      {req.user.profile_picture && req.user.profile_picture !== '👤' ? (
                        <img
                          src={req.user.profile_picture}
                          alt={req.user.username}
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
                    <div>
                      <h3>{req.profile.first_name} {req.profile.last_name}</h3>
                      {cleanUsername(req.user.username) && (
                        <p style={{ color: 'var(--text-light)', fontSize: '0.875rem' }}>
                          {formatUsername(req.user.username)}
                        </p>
                      )}
                      {req.profile.about_me && (
                        <p style={{ fontSize: '0.875rem', marginTop: '0.25rem', color: 'var(--text-light)' }}>
                          {req.profile.about_me.length > 50 ? req.profile.about_me.substring(0, 50) + '...' : req.profile.about_me}
                        </p>
                      )}
                      {req.bio && (
                        <div style={{ marginTop: '0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                          {req.bio.interests && req.bio.interests.slice(0, 3).map((interest, idx) => (
                            <span key={idx} style={{ fontSize: '0.75rem', background: 'var(--bg)', padding: '0.25rem 0.5rem', borderRadius: '0.25rem' }}>
                              {interest}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => handleCancelRequest(req.user.id)}
                      className="btn btn-warning"
                      style={{ flex: 1 }}
                    >
                      Cancel Request
                    </button>
                    <button
                      onClick={() => navigate(`/users/${req.user.id}`)}
                      className="btn btn-secondary"
                      style={{ flex: 1 }}
                    >
                      View Profile
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Connections;