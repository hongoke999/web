import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usersAPI, connectionsAPI, BACKEND_URL } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';
import { ProfileResponse, UserBioResponse, UserResponse } from '../../services/api';

const UserProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = id || '';
  
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [bio, setBio] = useState<UserBioResponse | null>(null);
  const [userData, setUserData] = useState<UserResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connectionStatus, setConnectionStatus] = useState<'none' | 'pending' | 'accepted' | 'connected'>('none');
  const [connecting, setConnecting] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const currentUserId = String(user?.id || '');
    if (userId && userId !== currentUserId) {
      loadUserProfile();
    } else if (userId === currentUserId) {
      navigate('/dashboard');
    }
  }, [userId, user?.id, navigate]);

  // WebSocket connection for real-time online status
  useEffect(() => {
    const currentUserId = String(user?.id || '');
    if (!user || !userId || userId === currentUserId) return;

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
        console.log('[UserProfile WebSocket] Connected');
      };

      ws.onmessage = (event) => {
        if (!isMounted) return;
        
        try {
          const data = JSON.parse(event.data);
          
          if ((data.type === 'user_online' || data.type === 'user_offline') && data.user_id === userId) {
            setIsOnline(data.type === 'user_online');
          }
        } catch (err) {
          console.error('[UserProfile WebSocket] Error parsing message:', err);
        }
      };

      ws.onerror = (error) => {
        console.error('[UserProfile WebSocket] Error:', error);
      };

      ws.onclose = () => {
        console.log('[UserProfile WebSocket] Disconnected');
        wsRef.current = null;
      };
    } catch (err) {
      console.error('[UserProfile WebSocket] Connection error:', err);
    }

    return () => {
      isMounted = false;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
      wsRef.current = null;
    };
  }, [user, userId]);

  const loadUserProfile = async () => {
    try {
      setLoading(true);
      setError('');

      const [userInfo, userProfile, userBio] = await Promise.all([
        usersAPI.getUser(userId).catch(() => null),
        usersAPI.getUserProfile(userId).catch(() => null),
        usersAPI.getUserBio(userId).catch(() => null),
      ]);

      if (!userInfo && !userProfile) {
        setError('User profile not found');
        setLoading(false);
        return;
      }

      setUserData(userInfo);
      setProfile(userProfile || null);
      setBio(userBio || null);

      // Check connection status
      await checkConnectionStatus();
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('User profile not found');
      } else {
        setError('Failed to load user profile');
      }
      console.error('Error loading user profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const checkConnectionStatus = async () => {
    try {
      // Backend returns arrays of user IDs, not connection objects
      const connections = await connectionsAPI.getConnections();
      const requests = await connectionsAPI.getConnectionRequests();
      
      // Check if connected (connections array contains userId)
      const connected = connections.includes(userId);

      if (connected) {
        setConnectionStatus('connected');
        return;
      }

      // Check if there's a pending request (incoming contains userId)
      const pendingRequest = requests.incoming.includes(userId);

      if (pendingRequest) {
        setConnectionStatus('pending');
      } else {
        setConnectionStatus('none');
      }
    } catch (err) {
      console.error('Error checking connection status:', err);
    }
  };

  const handleConnect = async () => {
    try {
      setConnecting(true);
      await connectionsAPI.sendConnectionRequest(userId);
      setConnectionStatus('pending');
      // Show success message
    } catch (err: any) {
      console.error('Error connecting:', err);
      setError(err.response?.data?.error || 'Failed to send connection request');
      setTimeout(() => setError(''), 3000);
    } finally {
      setConnecting(false);
    }
  };

  const handleStartChat = () => {
    navigate(`/messages?user=${userId}`);
  };

  const parseInterests = (interestsStr: string): string[] => {
    if (!interestsStr) return [];
    try {
      const parsed = JSON.parse(interestsStr);
      if (parsed.hobbies) {
        return [...parsed.hobbies, ...(parsed.musicGenres || []), ...(parsed.foodTypes || []), ...(parsed.activities || [])];
      }
      return [];
    } catch {
      // Fallback to comma-separated
      return interestsStr.split(',').map(i => i.trim()).filter(i => i);
    }
  };

  const parseArray = (str: string): string[] => {
    if (!str) return [];
    try {
      const parsed = JSON.parse(str);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return str.split(',').map(i => i.trim()).filter(i => i);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-warm-white">
        <div className="text-center">
          <div className="text-xl font-semibold mb-2">Loading profile...</div>
        </div>
      </div>
    );
  }

  if (error && !profile && !userData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-warm-white">
        <div className="card" style={{ maxWidth: '500px' }}>
          <div className="error-message">{error}</div>
          <Button onClick={() => navigate('/discover')} variant="primary" className="w-full mt-4">
            Back to Discover
          </Button>
        </div>
      </div>
    );
  }

  const displayName = profile 
    ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || userData?.name || `User ${userId}`
    : userData?.name || `User ${userId}`;
  
  // Get avatar URL and ensure it's a full URL
  let avatarUrl = profile?.avatar_url || userData?.avatar_url || '';
  if (avatarUrl && !avatarUrl.startsWith('http')) {
    avatarUrl = `${BACKEND_URL}${avatarUrl}`;
  }

  const interests = bio?.interests ? parseInterests(bio.interests) : [];
  const music = bio?.music ? parseArray(bio.music) : [];
  const food = bio?.food ? parseArray(bio.food) : [];
  const activities = bio?.activities ? parseArray(bio.activities) : [];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}>
      <Header />

      <main className="container" style={{ paddingTop: '40px', paddingBottom: '40px' }}>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          className="mb-6"
        >
          ← Back
        </Button>

        <div className="card">
          <div className="card-body">
            {/* Profile Header */}
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center',
              textAlign: 'center',
              marginBottom: '32px'
            }}>
              <div style={{ position: 'relative', marginBottom: '16px' }}>
                <div className="avatar" style={{ width: '120px', height: '120px', fontSize: '3rem' }}>
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={displayName} />
                  ) : (
                    displayName.charAt(0).toUpperCase()
                  )}
                </div>
                {/* Online indicator */}
                <span style={{
                  position: 'absolute',
                  bottom: '8px',
                  right: '8px',
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  backgroundColor: isOnline ? 'var(--secondary-mint)' : 'var(--gray-400)',
                  border: '3px solid white',
                  display: 'inline-block'
                }}></span>
              </div>
              
              <h1 className="card-title" style={{ marginBottom: '8px' }}>{displayName}</h1>
              
              {profile?.location && (
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  gap: '6px',
                  marginBottom: '16px',
                  color: 'var(--text-gray)'
                }}>
                  <span>📍</span>
                  <span>{profile.location}</span>
                </div>
              )}

              {profile?.bio && (
                <p style={{ 
                  maxWidth: '600px', 
                  marginBottom: '24px',
                  color: 'var(--text-gray)',
                  lineHeight: '1.6'
                }}>
                  {profile.bio}
                </p>
              )}

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                {connectionStatus === 'connected' ? (
                  <Button
                    variant="primary"
                    onClick={handleStartChat}
                  >
                    💬 Message
                  </Button>
                ) : connectionStatus === 'pending' ? (
                  <Button
                    variant="outline"
                    disabled
                  >
                    ⏳ Request Pending
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    onClick={handleConnect}
                    loading={connecting}
                  >
                    🤝 Connect
                  </Button>
                )}
              </div>

              {error && (
                <div className="error-message mt-4" style={{ maxWidth: '400px' }}>
                  {error}
                </div>
              )}
            </div>

            {/* Profile Details */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '24px' }}>
              {/* Interests */}
              {interests.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">Interests</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {interests.map((interest, idx) => (
                      <span key={idx} className="badge badge-secondary">
                        {interest}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Music */}
              {music.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">Music</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {music.map((m, idx) => (
                      <span key={idx} className="badge badge-secondary">
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Food */}
              {food.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">Food</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {food.map((f, idx) => (
                      <span key={idx} className="badge badge-secondary">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Activities */}
              {activities.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">Activities</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {activities.map((a, idx) => (
                      <span key={idx} className="badge badge-secondary">
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Looking For */}
              {bio?.looking_for && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <h3 className="text-lg font-semibold mb-3">Looking For</h3>
                  <p style={{ color: 'var(--text-gray)', lineHeight: '1.6' }}>
                    {typeof bio.looking_for === 'string' ? bio.looking_for : JSON.stringify(bio.looking_for)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default UserProfile;

