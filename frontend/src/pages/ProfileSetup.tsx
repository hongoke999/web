import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

const ProfileSetup: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  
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
      const [profile, bio] = await Promise.all([
        api.getMyProfile().catch(() => null),
        api.getMyBio().catch(() => null),
      ]);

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
    <div className="card" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h2 style={{ marginBottom: '1.5rem' }}>Profile Setup</h2>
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
  );
};

export default ProfileSetup;

