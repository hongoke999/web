import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { User, Profile, Bio } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { cleanUsername, formatUsername } from '../utils/username';

const UserProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bio, setBio] = useState<Bio | null>(null);
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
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
      
      // Load online status if users are connected (not own profile)
      if (!isOwn) {
        try {
          const statusResponse = await api.getUserOnlineStatus(userId);
          setIsOnline(statusResponse.is_online);
        } catch {
          // User might not be connected, that's okay
          setIsOnline(null);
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
      alert('Connection request sent!');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to send connection request');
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

  return (
    <div>
      <div className="card" style={{ maxWidth: '800px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', marginBottom: '2rem' }}>
          <div
            style={{
              width: '8rem',
              height: '8rem',
              borderRadius: '50%',
              background: 'var(--bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '4rem',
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
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h2>
                {profile.first_name} {profile.last_name}
              </h2>
              {isOnline !== null && (
                <span
                  style={{
                    width: '0.75rem',
                    height: '0.75rem',
                    borderRadius: '50%',
                    background: isOnline ? 'var(--success)' : 'var(--text-light)',
                    display: 'inline-block',
                  }}
                  title={isOnline ? 'Online' : 'Offline'}
                />
              )}
            </div>
            {cleanUsername(user.username) && (
              <p style={{ color: 'var(--text-light)', fontSize: '1.125rem' }}>
                {formatUsername(user.username)}
              </p>
            )}
            {!isOwnProfile && (
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                <button onClick={handleConnect} className="btn btn-primary">
                  Connect
                </button>
                <button onClick={handleMessage} className="btn btn-secondary">
                  Message
                </button>
              </div>
            )}
          </div>
        </div>

        {profile.about_me && (
          <div style={{ marginBottom: '2rem' }}>
            <h3 style={{ marginBottom: '0.5rem' }}>About</h3>
            <p>{profile.about_me}</p>
          </div>
        )}

        {bio && (
          <>
            {bio.interests && bio.interests.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ marginBottom: '0.5rem' }}>Interests</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {bio.interests.map((interest, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: 'var(--bg)',
                        padding: '0.5rem 1rem',
                        borderRadius: '1rem',
                        fontSize: '0.875rem',
                      }}
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {bio.hobbies && bio.hobbies.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ marginBottom: '0.5rem' }}>Hobbies</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {bio.hobbies.map((hobby, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: 'var(--bg)',
                        padding: '0.5rem 1rem',
                        borderRadius: '1rem',
                        fontSize: '0.875rem',
                      }}
                    >
                      {hobby}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {bio.music_genres && bio.music_genres.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ marginBottom: '0.5rem' }}>Music</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {bio.music_genres.map((genre, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: 'var(--bg)',
                        padding: '0.5rem 1rem',
                        borderRadius: '1rem',
                        fontSize: '0.875rem',
                      }}
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {bio.food_types && bio.food_types.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ marginBottom: '0.5rem' }}>Food</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {bio.food_types.map((food, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: 'var(--bg)',
                        padding: '0.5rem 1rem',
                        borderRadius: '1rem',
                        fontSize: '0.875rem',
                      }}
                    >
                      {food}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {bio.looking_for && bio.looking_for.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ marginBottom: '0.5rem' }}>Looking For</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {bio.looking_for.map((item, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: 'var(--bg)',
                        padding: '0.5rem 1rem',
                        borderRadius: '1rem',
                        fontSize: '0.875rem',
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

