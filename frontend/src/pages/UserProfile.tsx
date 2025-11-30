import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { User, Profile, Bio } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { cleanUsername, formatUsername } from '../utils/username';

const seedCities = [
  { name: 'Helsinki', latitude: 60.1699, longitude: 24.9384 },
  { name: 'Espoo', latitude: 60.2055, longitude: 24.6559 },
  { name: 'Tampere', latitude: 61.4978, longitude: 23.7610 },
  { name: 'Vantaa', latitude: 60.2934, longitude: 25.0378 },
  { name: 'Oulu', latitude: 65.0121, longitude: 25.4651 },
  { name: 'Turku', latitude: 60.4518, longitude: 22.2666 },
  { name: 'Jyväskylä', latitude: 62.2426, longitude: 25.7473 },
  { name: 'Lahti', latitude: 60.9827, longitude: 25.6612 },
  { name: 'Kuopio', latitude: 62.8924, longitude: 27.6770 },
  { name: 'Pori', latitude: 61.4851, longitude: 21.7974 },
  { name: 'Kouvola', latitude: 60.8681, longitude: 26.7042 },
  { name: 'Joensuu', latitude: 62.6010, longitude: 29.7636 },
  { name: 'Lappeenranta', latitude: 61.0586, longitude: 28.1887 },
  { name: 'Hämeenlinna', latitude: 61.0027, longitude: 24.4647 },
  { name: 'Vaasa', latitude: 63.0960, longitude: 21.6158 },
  { name: 'Seinäjoki', latitude: 62.7907, longitude: 22.8403 },
  { name: 'Rovaniemi', latitude: 66.5039, longitude: 25.7294 },
  { name: 'Mikkeli', latitude: 61.6886, longitude: 27.2723 },
  { name: 'Kotka', latitude: 60.4664, longitude: 26.9458 },
  { name: 'Salo', latitude: 60.3831, longitude: 23.1338 },
];

const toRadians = (value: number) => (value * Math.PI) / 180;

const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const getNearestSeedCity = (lat: number | null, lon: number | null) => {
  if (lat === null || lon === null) return null;
  let closestCity = null;
  let bestDistance = Infinity;

  seedCities.forEach((city) => {
    const distance = haversineKm(lat, lon, city.latitude, city.longitude);
    if (distance < bestDistance) {
      bestDistance = distance;
      closestCity = city.name;
    }
  });

  return closestCity;
};

const UserProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bio, setBio] = useState<Bio | null>(null);
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'none' | 'pending' | 'connected'>('none');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (id) {
      loadProfile(id);
    }
  }, [id]);

  const loadProfile = async (userId: string) => {
    setLoading(true);
    setError('');
    const isOwn = currentUser?.id === userId;
    try {
      const [userData, profileData, bioData] = await Promise.all([
        api.getUser(userId),
        api.getUserProfile(userId),
        api.getUserBio(userId).catch(() => null),
      ]);
      setUser(userData);
      setProfile(profileData);
      setBio(bioData);
      
      if (isOwn) {
        setIsOnline(true);
      } else {
        // Load online status for other users
        try {
          const statusResponse = await api.getUserOnlineStatus(userId);
          setIsOnline(statusResponse.is_online);
        } catch {
          setIsOnline(false);
        }

        // Check if already connected by fetching connections
        try {
          const connections = await api.getConnections();
          const isConnected = connections.some((conn: any) => 
            conn.user_id === userId || conn.connected_user_id === userId
          );
          if (isConnected) {
            setConnectionStatus('connected');
          }
        } catch {
          // If can't fetch connections, default to 'none'
          setConnectionStatus('none');
        }
      }
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('Profile not found or you do not have permission to view it.');
      } else {
        setError('Failed to load profile.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    if (!id) return;
    try {
      await api.requestConnection(id);
      setConnectionStatus('pending');
      alert('Connection request sent!');
    } catch (err: any) {
      if (err.response?.status === 409) {
        alert('You have already sent a connection request to this user, or you are already connected.');
        // Reload to get actual status
        if (id) loadProfile(id);
      } else {
        alert(err.response?.data?.error || 'Failed to send connection request');
      }
    }
  };

  const handleMessage = () => {
    if (id) {
      navigate(`/messages?user=${id}`);
    }
  };

  if (loading) {
    return <div className="loading">Loading profile...</div>;
  }

  if (error || !user || !profile) {
    return (
      <div className="card" style={{ textAlign: 'center' }}>
        <p className="error">{error || 'Profile not found'}</p>
        <button onClick={() => navigate('/')} className="btn btn-secondary" style={{ marginTop: '1rem' }}>
          Go Back
        </button>
      </div>
    );
  }

  const isOwnProfile = currentUser?.id === id;
  const displayLocationName = getNearestSeedCity(profile.latitude ?? null, profile.longitude ?? null);

  return (
    <div className="fade-in">
      <div className="card profile-card" style={{ maxWidth: '900px', margin: '0 auto', marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '2.5rem', marginBottom: '2rem' }}>
          <div
            style={{
              width: '10rem',
              height: '10rem',
              borderRadius: '50%',
              background: user.profile_picture && user.profile_picture !== '👤'
                ? 'transparent'
                : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '4.5rem',
              border: '4px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 10px 30px rgba(99, 102, 241, 0.3)',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            {user.profile_picture && user.profile_picture !== '👤' ? (
              <img
                src={user.profile_picture}
                alt={user.username}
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
          <div style={{ flex: 1, position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <h2 
                className="gradient-text"
                style={{ 
                  fontSize: '2.5rem', 
                  fontWeight: '800',
                  margin: 0,
                  letterSpacing: '-1px',
                }}
              >
                {profile.first_name} {profile.last_name}
              </h2>
              {isOnline !== null && (
                <span
                  style={{
                    width: '0.875rem',
                    height: '0.875rem',
                    borderRadius: '50%',
                    background: isOnline ? 'var(--success)' : 'var(--text-light)',
                    display: 'inline-block',
                    boxShadow: isOnline ? '0 0 10px rgba(16, 185, 129, 0.5)' : 'none',
                  }}
                  title={isOnline ? 'Online' : 'Offline'}
                />
              )}
            </div>
            {cleanUsername(user.username) && (
              <p style={{ color: 'var(--text-light)', fontSize: '1.125rem', marginBottom: '0.5rem' }}>
                {formatUsername(user.username)}
              </p>
            )}

            {/* --- START: City Location (Always visible if data exists) --- */}
            {displayLocationName && (
              <p style={{ color: 'var(--text)', fontSize: '1rem', marginTop: '0.5rem', marginBottom: '0.5rem', fontWeight: '500' }}>
                📍 {displayLocationName}
              </p>
            )}
            {/* --- END: City Location --- */}


            {isOwnProfile && (
              <div style={{ marginTop: '1rem', padding: '1rem', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '1rem', border: '1px solid var(--border)' }}>
                <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginBottom: '0.25rem' }}>
                  <strong>User ID:</strong> {user.id}
                </p>
                {bio && bio.max_radius_km && (
                  <p style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>
                    🔍 <strong>Search Radius:</strong> {bio.max_radius_km} km
                  </p>
                )}
              </div>
            )}
            {!isOwnProfile && (
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem', position: 'relative', zIndex: 10 }}>
                {connectionStatus === 'connected' ? (
                  <button 
                    className="btn btn-primary" 
                    disabled
                    style={{ 
                      opacity: 0.7,
                      cursor: 'not-allowed',
                      pointerEvents: 'auto'
                    }}
                  >
                    ✅ Connected
                  </button>
                ) : connectionStatus === 'pending' ? (
                  <button 
                    className="btn btn-primary" 
                    disabled
                    style={{ 
                      opacity: 0.7,
                      cursor: 'not-allowed',
                      pointerEvents: 'auto'
                    }}
                  >
                    ⏳ Request Pending
                  </button>
                ) : (
                  <button 
                    onClick={handleConnect} 
                    className="btn btn-primary"
                    style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                  >
                    ✨ Connect
                  </button>
                )}
                <button 
                  onClick={handleMessage} 
                  className="btn btn-secondary"
                  style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                >
                  💬 Message
                </button>
              </div>
            )}
            {isOwnProfile && (
              <button
                onClick={() => navigate('/profile-setup')}
                className="btn btn-secondary"
                style={{ marginTop: '1.5rem', pointerEvents: 'auto', cursor: 'pointer' }}
              >
                ✏️ Edit Profile
              </button>
            )}
          </div>
        </div>

        {profile.about_me && (
          <div style={{ marginBottom: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--border)' }}>
            <h3 style={{ marginBottom: '0.75rem', fontSize: '1.5rem', fontWeight: '700' }}>About</h3>
            <p style={{ color: 'var(--text)', lineHeight: '1.8', fontSize: '1rem' }}>{profile.about_me}</p>
          </div>
        )}

        {bio && (
          <>
            {bio.interests && bio.interests.length > 0 && (
              <div style={{ marginBottom: '2rem', paddingTop: bio.interests.length > 0 ? '2rem' : '0', borderTop: bio.interests.length > 0 ? '1px solid var(--border)' : 'none' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.5rem', fontWeight: '700' }}>Interests</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                  {bio.interests.map((interest, idx) => (
                    <span
                      key={idx}
                      className="badge"
                      style={{
                        background: 'rgba(99, 102, 241, 0.15)',
                        borderColor: 'rgba(99, 102, 241, 0.3)',
                        color: 'var(--primary-light)',
                        padding: '0.5rem 1rem',
                        fontSize: '0.95rem',
                        fontWeight: '600',
                      }}
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {bio.hobbies && bio.hobbies.length > 0 && (
              <div style={{ marginBottom: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--border)' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.5rem', fontWeight: '700' }}>Hobbies</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                  {bio.hobbies.map((hobby, idx) => (
                    <span
                      key={idx}
                      className="badge"
                      style={{
                        background: 'rgba(139, 92, 246, 0.15)',
                        borderColor: 'rgba(139, 92, 246, 0.3)',
                        color: 'var(--secondary)',
                        padding: '0.5rem 1rem',
                        fontSize: '0.95rem',
                        fontWeight: '600',
                      }}
                    >
                      {hobby}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {bio.music_genres && bio.music_genres.length > 0 && (
              <div style={{ marginBottom: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--border)' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.5rem', fontWeight: '700' }}>Music Genres</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                  {bio.music_genres.map((genre, idx) => (
                    <span
                      key={idx}
                      className="badge"
                      style={{
                        background: 'rgba(236, 72, 153, 0.15)',
                        borderColor: 'rgba(236, 72, 153, 0.3)',
                        color: 'var(--accent)',
                        padding: '0.5rem 1rem',
                        fontSize: '0.95rem',
                        fontWeight: '600',
                      }}
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {bio.food_types && bio.food_types.length > 0 && (
              <div style={{ marginBottom: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--border)' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.5rem', fontWeight: '700' }}>Food Preferences</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                  {bio.food_types.map((food, idx) => (
                    <span
                      key={idx}
                      className="badge"
                      style={{
                        background: 'rgba(16, 185, 129, 0.15)',
                        borderColor: 'rgba(16, 185, 129, 0.3)',
                        color: 'var(--success)',
                        padding: '0.5rem 1rem',
                        fontSize: '0.95rem',
                        fontWeight: '600',
                      }}
                    >
                      {food}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {bio.looking_for && bio.looking_for.length > 0 && (
              <div style={{ marginBottom: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--border)' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.5rem', fontWeight: '700' }}>Looking For</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                  {bio.looking_for.map((item, idx) => (
                    <span
                      key={idx}
                      className="badge"
                      style={{
                        background: 'rgba(245, 158, 11, 0.15)',
                        borderColor: 'rgba(245, 158, 11, 0.3)',
                        color: 'var(--warning)',
                        padding: '0.5rem 1rem',
                        fontSize: '0.95rem',
                        fontWeight: '600',
                      }}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default UserProfile;