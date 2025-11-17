import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { User, Profile, Bio } from '../types';
import { cleanUsername, formatUsername } from '../utils/username';

interface Recommendation {
  user: User;
  profile: Profile;
  bio: Bio;
}

const Recommendations: React.FC = () => {
  const navigate = useNavigate();
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadRecommendations();
  }, []);

  const loadRecommendations = async () => {
    setLoading(true);
    setError('');
    try {
      const userIds = await api.getRecommendations();
      
      if (userIds.length === 0) {
        setError('No recommendations available. Complete your profile to get matches!');
        setLoading(false);
        return;
      }

      const recommendationData = await Promise.all(
        userIds.map(async (id) => {
          try {
            const [user, profile, bio] = await Promise.all([
              api.getUser(id),
              api.getUserProfile(id),
              api.getUserBio(id),
            ]);
            return { user, profile, bio };
          } catch (err) {
            console.error(`Error loading user ${id}:`, err);
            return null;
          }
        })
      );

      setRecommendations(
        recommendationData.filter(
          (r): r is Recommendation => r !== null && r.user !== null && r.profile !== null
        )
      );
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('Please complete your profile to see recommendations.');
      } else {
        setError('Failed to load recommendations. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async (userId: string) => {
    try {
      await api.requestConnection(userId);
      setRecommendations((prev) => prev.filter((r) => r.user.id !== userId));
    } catch (err) {
      alert('Failed to send connection request');
    }
  };

  const handleDismiss = async (userId: string) => {
    try {
      await api.dismissRecommendation(userId);
      setRecommendations((prev) => prev.filter((r) => r.user.id !== userId));
    } catch (err) {
      console.error('Error dismissing:', err);
      alert('Failed to dismiss recommendation');
    }
  };

  if (loading) {
    return <div className="loading">Loading recommendations...</div>;
  }

  if (error) {
    return (
      <div className="card slide-up" style={{ textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>✨</div>
        <h2 className="gradient-text" style={{ fontSize: '2rem', marginBottom: '1rem' }}>
          {error.includes('Complete') ? 'Complete Your Profile' : 'No Recommendations'}
        </h2>
        <p style={{ marginBottom: '2rem', color: 'var(--text-light)', fontSize: '1.1rem' }}>
          {error.includes('Complete') 
            ? 'Fill out your profile to start discovering amazing people!' 
            : 'Check back later for new matches!'}
        </p>
        <button 
          onClick={() => error.includes('Complete') ? navigate('/profile-setup') : loadRecommendations()} 
          className="btn btn-primary"
        >
          {error.includes('Complete') ? 'Complete Profile' : 'Refresh'}
        </button>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return (
      <div className="card slide-up" style={{ textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🔍</div>
        <h2 className="gradient-text" style={{ fontSize: '2rem', marginBottom: '1rem' }}>
          No Recommendations
        </h2>
        <p style={{ marginBottom: '2rem', color: 'var(--text-light)', fontSize: '1.1rem' }}>
          Check back later for new matches!
        </p>
        <button onClick={loadRecommendations} className="btn btn-secondary">
          Refresh
        </button>
      </div>
    );
  }

  return (
    <div className="fade-in">
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '2.5rem' 
      }}>
        <div>
          <h1 
            className="gradient-text"
            style={{ 
              fontSize: '3rem', 
              fontWeight: '800',
              marginBottom: '0.5rem',
              letterSpacing: '-2px',
            }}
          >
            Discover People
          </h1>
          <p style={{ color: 'var(--text-light)', fontSize: '1.1rem' }}>
            Find your perfect match based on shared interests
          </p>
        </div>
        <button 
          onClick={loadRecommendations} 
          className="btn btn-secondary"
          style={{ 
            padding: '0.875rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <span>🔄</span>
          <span>Refresh</span>
        </button>
      </div>

      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', 
        gap: '2rem' 
      }}>
        {recommendations.map((rec, index) => (
          <div 
            key={rec.user.id} 
            className="card profile-card"
            style={{
              animationDelay: `${index * 0.1}s`,
            }}
          >
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '1.25rem', 
              marginBottom: '1.5rem' 
            }}>
              <div
                style={{
                  width: '5rem',
                  height: '5rem',
                  borderRadius: '50%',
                  background: rec.user.profile_picture && rec.user.profile_picture !== '👤'
                    ? 'transparent'
                    : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '2.5rem',
                  overflow: 'hidden',
                  border: '3px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 10px 30px rgba(99, 102, 241, 0.3)',
                  flexShrink: 0,
                }}
              >
                {rec.user.profile_picture && rec.user.profile_picture !== '👤' ? (
                  <img
                    src={rec.user.profile_picture}
                    alt={rec.user.username}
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
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3 style={{ 
                  fontSize: '1.5rem', 
                  fontWeight: '700',
                  marginBottom: '0.25rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {rec.profile.first_name} {rec.profile.last_name}
                </h3>
                {cleanUsername(rec.user.username) && (
                  <p style={{ 
                    color: 'var(--text-light)', 
                    fontSize: '0.95rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}>
                    {formatUsername(rec.user.username)}
                  </p>
                )}
              </div>
            </div>

            {rec.profile.about_me && (
              <p style={{ 
                marginBottom: '1.25rem', 
                fontSize: '0.95rem',
                lineHeight: '1.6',
                color: 'var(--text)',
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}>
                {rec.profile.about_me}
              </p>
            )}

            {rec.bio.interests && rec.bio.interests.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ 
                  display: 'flex', 
                  flexWrap: 'wrap', 
                  gap: '0.5rem' 
                }}>
                  {rec.bio.interests.slice(0, 3).map((interest, idx) => (
                    <span
                      key={idx}
                      className="badge"
                      style={{
                        background: 'rgba(99, 102, 241, 0.15)',
                        borderColor: 'rgba(99, 102, 241, 0.3)',
                        color: 'var(--primary-light)',
                        fontSize: '0.85rem',
                      }}
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div style={{ 
              display: 'flex', 
              gap: '0.75rem', 
              marginTop: '1.5rem',
              flexWrap: 'wrap',
            }}>
              <button
                onClick={() => handleConnect(rec.user.id)}
                className="btn btn-primary"
                style={{ flex: '1 1 0', minWidth: '120px' }}
              >
                ✨ Connect
              </button>
              <button
                onClick={() => handleDismiss(rec.user.id)}
                className="btn btn-secondary"
                style={{ flex: '1 1 0', minWidth: '120px' }}
              >
                Dismiss
              </button>
              <button
                onClick={() => navigate(`/users/${rec.user.id}`)}
                className="btn btn-secondary"
                style={{ padding: '0.875rem 1.25rem' }}
              >
                View
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Recommendations;
