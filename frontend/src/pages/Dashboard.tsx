import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Bio } from '../types';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [bio, setBio] = useState<Bio>({
    id: '',
    interests: [],
    hobbies: [],
    music_genres: [],
    food_types: [],
    looking_for: [],
  });
  const [loading, setLoading] = useState(true);
  const [profileComplete, setProfileComplete] = useState(0);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const [profileData, bioData] = await Promise.allSettled([
        api.getMyProfile().catch((err) => {
          console.warn('[Dashboard] Profile fetch failed:', err.response?.status);
          return null;
        }),
        api.getMyBio().catch((err) => {
          console.warn('[Dashboard] Bio fetch failed:', err.response?.status);
          // Return empty bio object instead of null
          return {
            id: '',
            interests: [],
            hobbies: [],
            music_genres: [],
            food_types: [],
            looking_for: [],
          };
        }),
      ]);

      const profile = profileData.status === 'fulfilled' ? profileData.value : null;
      const bio = bioData.status === 'fulfilled' ? bioData.value : {
        id: '',
        interests: [],
        hobbies: [],
        music_genres: [],
        food_types: [],
        looking_for: [],
      };

      console.log('[Dashboard] Bio data loaded:', bio);
      setBio(bio);

      // Calculate profile completion - always calculate even if profile is null
      let points = 0;
      
      if (profile) {
        if (profile.first_name) points++;
        if (profile.last_name) points++;
        if (profile.about_me) points++;
        if (profile.latitude && profile.longitude) points++;
      }
      
      if (bio) {
        if (bio.interests && bio.interests.length > 0) points++;
        if (bio.hobbies && bio.hobbies.length > 0) points++;
        if (bio.music_genres && bio.music_genres.length > 0) points++;
        if (bio.food_types && bio.food_types.length > 0) points++;
        if (bio.looking_for && bio.looking_for.length > 0) points++;
      }

      const completion = Math.min(100, (points / 5) * 100);
      console.log('[Dashboard] Profile completion calculated:', { points, completion, profile: !!profile, bio: !!bio });
      setProfileComplete(completion);
    } catch (err) {
      console.error('[Dashboard] Error loading profile:', err);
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

      {/* Bio Information Section - Always show */}
      <div className="card hover-lift">
          <h2 
            className="gradient-text"
            style={{ 
              fontSize: '2rem', 
              fontWeight: '800',
              marginBottom: '1.5rem',
              letterSpacing: '-1px',
            }}
          >
            My Interests & Preferences
          </h2>
          
          {bio.interests && bio.interests.length > 0 && (
            <div style={{ marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text)' }}>
                Interests
              </h3>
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
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text)' }}>
                Hobbies
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                {bio.hobbies.map((hobby, index) => (
                  <span
                    key={index}
                    className="badge"
                    style={{
                      background: 'rgba(139, 92, 246, 0.15)',
                      borderColor: 'rgba(139, 92, 246, 0.3)',
                      color: 'var(--secondary)',
                      fontSize: '0.95rem',
                      padding: '0.5rem 1rem',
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
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text)' }}>
                Music Genres
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                {bio.music_genres.map((genre, index) => (
                  <span
                    key={index}
                    className="badge"
                    style={{
                      background: 'rgba(236, 72, 153, 0.15)',
                      borderColor: 'rgba(236, 72, 153, 0.3)',
                      color: 'var(--accent)',
                      fontSize: '0.95rem',
                      padding: '0.5rem 1rem',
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
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text)' }}>
                Food Preferences
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                {bio.food_types.map((food, index) => (
                  <span
                    key={index}
                    className="badge"
                    style={{
                      background: 'rgba(16, 185, 129, 0.15)',
                      borderColor: 'rgba(16, 185, 129, 0.3)',
                      color: 'var(--success)',
                      fontSize: '0.95rem',
                      padding: '0.5rem 1rem',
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
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text)' }}>
                Looking For
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                {bio.looking_for.map((item, index) => (
                  <span
                    key={index}
                    className="badge"
                    style={{
                      background: 'rgba(245, 158, 11, 0.15)',
                      borderColor: 'rgba(245, 158, 11, 0.3)',
                      color: 'var(--warning)',
                      fontSize: '0.95rem',
                      padding: '0.5rem 1rem',
                      fontWeight: '600',
                    }}
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(!bio.interests || bio.interests.length === 0) && 
           (!bio.hobbies || bio.hobbies.length === 0) && 
           (!bio.music_genres || bio.music_genres.length === 0) && 
           (!bio.food_types || bio.food_types.length === 0) && 
           (!bio.looking_for || bio.looking_for.length === 0) && (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-light)' }}>
              <p style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>
                No interests added yet. Complete your profile to add your interests!
              </p>
              <button
                onClick={() => navigate('/profile-setup')}
                className="btn btn-primary"
              >
                Add Interests
              </button>
            </div>
          )}
        </div>
    </div>
  );
};

export default Dashboard;
