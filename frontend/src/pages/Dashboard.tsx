import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Profile, Bio } from '../types';
import { cleanUsername, formatUsername } from '../utils/username';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bio, setBio] = useState<Bio | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileComplete, setProfileComplete] = useState(0);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const [profileData, bioData] = await Promise.all([
        api.getMyProfile().catch(() => null),
        api.getMyBio().catch(() => null),
      ]);

      setProfile(profileData);
      setBio(bioData);

      // Calculate profile completion
      if (profileData) {
        let points = 0;
        if (profileData.first_name) points++;
        if (profileData.last_name) points++;
        if (profileData.about_me) points++;
        if (profileData.latitude && profileData.longitude) points++;
        if (bioData?.interests && bioData.interests.length > 0) points++;
        if (bioData?.hobbies && bioData.hobbies.length > 0) points++;
        if (bioData?.music_genres && bioData.music_genres.length > 0) points++;
        if (bioData?.food_types && bioData.food_types.length > 0) points++;
        if (bioData?.looking_for && bioData.looking_for.length > 0) points++;

        setProfileComplete(Math.min(100, (points / 5) * 100));
      }
    } catch (err) {
      console.error('Error loading profile:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="fade-in">
      <div style={{ marginBottom: '2.5rem' }}>
        <h1 
          className="gradient-text"
          style={{ 
            fontSize: '3rem', 
            fontWeight: '800',
            marginBottom: '0.5rem',
            letterSpacing: '-2px',
          }}
        >
          Dashboard
        </h1>
        <p style={{ color: 'var(--text-light)', fontSize: '1.1rem' }}>
          Welcome back! Here's your profile overview.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem', marginBottom: '2rem' }}>
        {/* Profile Completion Card */}
        <div className="card hover-lift">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '700' }}>Profile Completion</h2>
            <span style={{ 
              fontSize: '2rem', 
              fontWeight: '800',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
              {Math.round(profileComplete)}%
            </span>
          </div>
          <div style={{
            width: '100%',
            height: '12px',
            background: 'rgba(255, 255, 255, 0.1)',
            borderRadius: '10px',
            overflow: 'hidden',
            marginBottom: '1rem',
          }}>
            <div
              style={{
                width: `${profileComplete}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)',
                borderRadius: '10px',
                transition: 'width 0.5s ease',
                boxShadow: '0 0 20px rgba(99, 102, 241, 0.5)',
              }}
            />
          </div>
          {profileComplete < 100 && (
            <button
              onClick={() => navigate('/profile-setup')}
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              Complete Profile
            </button>
          )}
        </div>

        {/* Quick Actions Card */}
        <div className="card hover-lift">
          <h2 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '1.5rem' }}>Quick Actions</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <button
              onClick={() => navigate('/recommendations')}
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
            >
              ✨ Discover Matches
            </button>
            <button
              onClick={() => navigate('/connections')}
              className="btn btn-secondary"
              style={{ width: '100%', justifyContent: 'center' }}
            >
              👥 View Connections
            </button>
            <button
              onClick={() => navigate('/messages')}
              className="btn btn-secondary"
              style={{ width: '100%', justifyContent: 'center' }}
            >
              💬 Open Messages
            </button>
          </div>
        </div>
      </div>

      {/* Profile Info Card */}
      {profile && (
        <div className="card profile-card" style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start' }}>
            <div
              style={{
                width: '120px',
                height: '120px',
                borderRadius: '50%',
                background: profile.profile_picture 
                  ? 'transparent'
                  : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '3rem',
                border: '4px solid rgba(255, 255, 255, 0.2)',
                boxShadow: '0 10px 30px rgba(99, 102, 241, 0.3)',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {profile.profile_picture ? (
                <img
                  src={profile.profile_picture}
                  alt={profile.first_name || profile.username}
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
              <h2 style={{ fontSize: '2rem', fontWeight: '700', marginBottom: '0.5rem' }}>
                {profile.first_name} {profile.last_name}
              </h2>
              {cleanUsername(profile.username) && (
                <p style={{ color: 'var(--text-light)', fontSize: '1.1rem', marginBottom: '1rem' }}>
                  {formatUsername(profile.username)}
                </p>
              )}
              {profile.about_me && (
                <p style={{ color: 'var(--text)', lineHeight: '1.8', marginBottom: '1.5rem' }}>
                  {profile.about_me}
                </p>
              )}
              <button
                onClick={() => navigate('/profile-setup')}
                className="btn btn-secondary"
              >
                Edit Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interests Section */}
      {bio && bio.interests && bio.interests.length > 0 && (
        <div className="card hover-lift">
          <h2 style={{ fontSize: '1.75rem', fontWeight: '700', marginBottom: '1.5rem' }}>
            My Interests
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            {bio.interests.map((interest, index) => (
              <span
                key={index}
                className="badge"
                style={{
                  background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)',
                  borderColor: 'rgba(99, 102, 241, 0.3)',
                  color: 'var(--primary-light)',
                  fontSize: '0.95rem',
                  padding: '0.5rem 1rem',
                }}
              >
                {interest}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
