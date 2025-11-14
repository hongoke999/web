import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { cleanUsername, formatUsername } from '../utils/username';

const ProfileSetup: React.FC = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [currentProfile, setCurrentProfile] = useState<any>(null);
  const [currentBio, setCurrentBio] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    username: '',
    first_name: '',
    last_name: '',
    about_me: '',
    interests: '',
    hobbies: '',
    music_genres: '',
    food_types: '',
    looking_for: '',
    max_radius_km: '50',
  });

  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    loadProfile();
    getLocation();
  }, []);

  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLatitude(position.coords.latitude);
          setLongitude(position.coords.longitude);
        },
        () => {
          setLocationError('Location access denied. You can still set your location manually.');
        }
      );
    } else {
      setLocationError('Geolocation is not supported by your browser.');
    }
  };

  const loadProfile = async () => {
    setLoading(true);
    try {
      const [userData, profile, bio] = await Promise.all([
        api.getMe().catch(() => null),
        api.getMyProfile().catch(() => null),
        api.getMyBio().catch(() => null),
      ]);

      // Store current profile and bio for display
      if (userData || profile) {
        setCurrentProfile({ ...userData, ...profile });
      }
      
      if (bio) {
        setCurrentBio(bio);
      }

      if (profile) {
        setFormData({
          username: profile.username || '',
          first_name: profile.first_name || '',
          last_name: profile.last_name || '',
          about_me: profile.about_me || '',
          interests: bio?.interests?.join(', ') || '',
          hobbies: bio?.hobbies?.join(', ') || '',
          music_genres: bio?.music_genres?.join(', ') || '',
          food_types: bio?.food_types?.join(', ') || '',
          looking_for: bio?.looking_for?.join(', ') || '',
          max_radius_km: bio?.max_radius_km?.toString() || '50',
        });
        if (profile.latitude && profile.longitude) {
          setLatitude(profile.latitude);
          setLongitude(profile.longitude);
        }
      }
    } catch (err) {
      console.error('Error loading profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const parseArray = (str: string): string[] => {
    return str
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    try {
      const username = formData.username || `${formData.first_name}${formData.last_name}`.toLowerCase() || 'user';

      await api.updateProfile({
        username,
        first_name: formData.first_name || undefined,
        last_name: formData.last_name || undefined,
        about_me: formData.about_me || undefined,
        interests: parseArray(formData.interests),
        hobbies: parseArray(formData.hobbies),
        music_genres: parseArray(formData.music_genres),
        food_types: parseArray(formData.food_types),
        looking_for: parseArray(formData.looking_for),
        latitude: latitude || undefined,
        longitude: longitude || undefined,
        max_radius_km: parseInt(formData.max_radius_km) || 50,
      });

      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await api.uploadProfilePicture(file);
      window.location.reload();
    } catch (err) {
      setError('Failed to upload picture');
    }
  };

  if (loading) {
    return <div className="loading">Loading profile...</div>;
  }

  return (
    <div className="fade-in">
      {/* Current User Details Section */}
      {(currentUser || currentProfile) && (
        <div className="card profile-card" style={{ marginBottom: '2rem', maxWidth: '800px', margin: '0 auto 2rem' }}>
          <h2 
            className="gradient-text"
            style={{ 
              fontSize: '2rem', 
              fontWeight: '800',
              marginBottom: '1.5rem',
              letterSpacing: '-1px',
            }}
          >
            Your Profile
          </h2>
          <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start' }}>
            <div
              style={{
                width: '100px',
                height: '100px',
                borderRadius: '50%',
                background: (currentUser?.profile_picture && currentUser.profile_picture !== '👤') || (currentProfile?.profile_picture && currentProfile.profile_picture !== '👤')
                  ? 'transparent'
                  : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '2.5rem',
                border: '3px solid rgba(255, 255, 255, 0.2)',
                boxShadow: '0 10px 30px rgba(99, 102, 241, 0.3)',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {(currentUser?.profile_picture && currentUser.profile_picture !== '👤') || (currentProfile?.profile_picture && currentProfile.profile_picture !== '👤') ? (
                <img
                  src={currentUser?.profile_picture || currentProfile?.profile_picture}
                  alt={currentUser?.username || 'User'}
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
              <div style={{ marginBottom: '1rem' }}>
                {currentProfile?.first_name && currentProfile?.last_name ? (
                  <h3 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '0.5rem' }}>
                    {currentProfile.first_name} {currentProfile.last_name}
                  </h3>
                ) : (
                  <h3 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '0.5rem' }}>
                    {currentUser?.username || 'User'}
                  </h3>
                )}
                {cleanUsername(currentUser?.username || currentProfile?.username) && (
                  <p style={{ color: 'var(--text-light)', fontSize: '1rem', marginBottom: '0.5rem' }}>
                    {formatUsername(currentUser?.username || currentProfile?.username)}
                  </p>
                )}
                {currentUser && (
                  <p style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>
                    User ID: {currentUser.id}
                  </p>
                )}
              </div>
              {currentUser && currentUser.email && (
                <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
                  Email: {currentUser.email}
                </p>
              )}
              {currentProfile?.about_me && (
                <p style={{ color: 'var(--text)', lineHeight: '1.6', marginTop: '1rem' }}>
                  {currentProfile.about_me}
                </p>
              )}
              {currentProfile?.latitude && currentProfile?.longitude && (
                <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
                  Location: {currentProfile.latitude.toFixed(4)}, {currentProfile.longitude.toFixed(4)}
                </p>
              )}
              {currentBio?.max_radius_km && (
                <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
                  Search Radius: {currentBio.max_radius_km} km
                </p>
              )}
            </div>
          </div>
          
          {/* Bio Information Display */}
          {currentBio && (
            <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--border)' }}>
              <h3 
                className="gradient-text"
                style={{ 
                  fontSize: '1.5rem', 
                  fontWeight: '700',
                  marginBottom: '1.5rem',
                }}
              >
                Your Interests & Preferences
              </h3>
              
              {currentBio.interests && currentBio.interests.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.75rem', color: 'var(--text)' }}>
                    Interests
                  </h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {currentBio.interests.map((interest: string, index: number) => (
                      <span
                        key={index}
                        className="badge"
                        style={{
                          background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)',
                          borderColor: 'rgba(99, 102, 241, 0.3)',
                          color: 'var(--primary-light)',
                          fontSize: '0.875rem',
                          padding: '0.4rem 0.875rem',
                          fontWeight: '600',
                        }}
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {currentBio.hobbies && currentBio.hobbies.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.75rem', color: 'var(--text)' }}>
                    Hobbies
                  </h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {currentBio.hobbies.map((hobby: string, index: number) => (
                      <span
                        key={index}
                        className="badge"
                        style={{
                          background: 'rgba(139, 92, 246, 0.15)',
                          borderColor: 'rgba(139, 92, 246, 0.3)',
                          color: 'var(--secondary)',
                          fontSize: '0.875rem',
                          padding: '0.4rem 0.875rem',
                          fontWeight: '600',
                        }}
                      >
                        {hobby}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {currentBio.music_genres && currentBio.music_genres.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.75rem', color: 'var(--text)' }}>
                    Music Genres
                  </h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {currentBio.music_genres.map((genre: string, index: number) => (
                      <span
                        key={index}
                        className="badge"
                        style={{
                          background: 'rgba(236, 72, 153, 0.15)',
                          borderColor: 'rgba(236, 72, 153, 0.3)',
                          color: 'var(--accent)',
                          fontSize: '0.875rem',
                          padding: '0.4rem 0.875rem',
                          fontWeight: '600',
                        }}
                      >
                        {genre}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {currentBio.food_types && currentBio.food_types.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.75rem', color: 'var(--text)' }}>
                    Food Preferences
                  </h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {currentBio.food_types.map((food: string, index: number) => (
                      <span
                        key={index}
                        className="badge"
                        style={{
                          background: 'rgba(16, 185, 129, 0.15)',
                          borderColor: 'rgba(16, 185, 129, 0.3)',
                          color: 'var(--success)',
                          fontSize: '0.875rem',
                          padding: '0.4rem 0.875rem',
                          fontWeight: '600',
                        }}
                      >
                        {food}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {currentBio.looking_for && currentBio.looking_for.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.75rem', color: 'var(--text)' }}>
                    Looking For
                  </h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {currentBio.looking_for.map((item: string, index: number) => (
                      <span
                        key={index}
                        className="badge"
                        style={{
                          background: 'rgba(245, 158, 11, 0.15)',
                          borderColor: 'rgba(245, 158, 11, 0.3)',
                          color: 'var(--warning)',
                          fontSize: '0.875rem',
                          padding: '0.4rem 0.875rem',
                          fontWeight: '600',
                        }}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(!currentBio.interests || currentBio.interests.length === 0) && 
               (!currentBio.hobbies || currentBio.hobbies.length === 0) && 
               (!currentBio.music_genres || currentBio.music_genres.length === 0) && 
               (!currentBio.food_types || currentBio.food_types.length === 0) && 
               (!currentBio.looking_for || currentBio.looking_for.length === 0) && (
                <p style={{ color: 'var(--text-light)', fontSize: '0.95rem', fontStyle: 'italic' }}>
                  No interests or preferences added yet. Fill out the form below to add them!
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="card" style={{ maxWidth: '800px', margin: '0 auto' }}>
        <h2 
          className="gradient-text"
          style={{ 
            fontSize: '2rem', 
            fontWeight: '800',
            marginBottom: '1.5rem',
            letterSpacing: '-1px',
          }}
        >
          {currentProfile ? 'Edit Profile' : 'Profile Setup'}
        </h2>
        <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '1.5rem' }}>
          <label className="label">Profile Picture</label>
          <input type="file" accept="image/*" onChange={handleFileUpload} />
          <p style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.5rem' }}>
            Upload a profile picture (optional)
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <label className="label">Username *</label>
            <input
              type="text"
              className="input"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label">First Name *</label>
            <input
              type="text"
              className="input"
              value={formData.first_name}
              onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label">Last Name *</label>
            <input
              type="text"
              className="input"
              value={formData.last_name}
              onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
              required
            />
          </div>
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label className="label">About Me</label>
          <textarea
            className="input"
            rows={4}
            value={formData.about_me}
            onChange={(e) => setFormData({ ...formData, about_me: e.target.value })}
            placeholder="Tell us about yourself..."
          />
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label className="label">Interests (comma-separated)</label>
          <input
            type="text"
            className="input"
            value={formData.interests}
            onChange={(e) => setFormData({ ...formData, interests: e.target.value })}
            placeholder="e.g., hiking, reading, photography"
          />
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label className="label">Hobbies (comma-separated)</label>
          <input
            type="text"
            className="input"
            value={formData.hobbies}
            onChange={(e) => setFormData({ ...formData, hobbies: e.target.value })}
            placeholder="e.g., cooking, gaming, traveling"
          />
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label className="label">Music Genres (comma-separated)</label>
          <input
            type="text"
            className="input"
            value={formData.music_genres}
            onChange={(e) => setFormData({ ...formData, music_genres: e.target.value })}
            placeholder="e.g., rock, jazz, electronic"
          />
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label className="label">Food Types (comma-separated)</label>
          <input
            type="text"
            className="input"
            value={formData.food_types}
            onChange={(e) => setFormData({ ...formData, food_types: e.target.value })}
            placeholder="e.g., Italian, sushi, vegetarian"
          />
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label className="label">Looking For (comma-separated)</label>
          <input
            type="text"
            className="input"
            value={formData.looking_for}
            onChange={(e) => setFormData({ ...formData, looking_for: e.target.value })}
            placeholder="e.g., friends, travel companions, gaming partners"
          />
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label className="label">Maximum Search Radius (km)</label>
          <input
            type="number"
            className="input"
            value={formData.max_radius_km}
            onChange={(e) => setFormData({ ...formData, max_radius_km: e.target.value })}
            min="1"
            max="1000"
          />
          {locationError && <p className="error" style={{ marginTop: '0.5rem' }}>{locationError}</p>}
          {latitude && longitude && (
            <p style={{ fontSize: '0.875rem', color: 'var(--success)', marginTop: '0.5rem' }}>
              ✓ Location detected: {latitude.toFixed(4)}, {longitude.toFixed(4)}
            </p>
          )}
        </div>

        {error && <div className="error" style={{ marginBottom: '1rem' }}>{error}</div>}

        <button type="submit" className="btn btn-primary" disabled={saving} style={{ width: '100%' }}>
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
      </div>
    </div>
  );
};

export default ProfileSetup;

