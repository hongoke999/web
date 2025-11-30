import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { cleanUsername, formatUsername } from '../utils/username';
import { Profile } from '../types';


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

const ProfileSetup: React.FC = () => {
  const navigate = useNavigate();
  const { 
    user: currentUser, 
    profile: authProfile,
    bio: authBio,
    refreshUser,
    refreshProfile,
  } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [currentBio, setCurrentBio] = useState<any>(null);
  const [manualCity, setManualCity] = useState<string>('');
  const [pictureStatus, setPictureStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [uploadingPicture, setUploadingPicture] = useState(false);
  const [selectedFileName] = useState('');
  const [showEditor, setShowEditor] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl] = useState<string | null>(null);
  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null);

  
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

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const [userData, profileResponse, bioResponse] = await Promise.all([
        api.getMe().catch(() => currentUser ?? null),
        api.getMyProfile().catch(() => authProfile ?? null),
        api.getMyBio().catch(() => authBio ?? null),
      ]);

      const resolvedProfile = profileResponse || authProfile || null;
      const resolvedBio = bioResponse || authBio || null;

      if (userData || resolvedProfile) {
          setCurrentProfile({
            id: userData?.id || resolvedProfile?.id || '', // fallback to empty string if undefined
            username: resolvedProfile?.username || userData?.username || '',
            first_name: resolvedProfile?.first_name || '',
            last_name: resolvedProfile?.last_name || '',
            about_me: resolvedProfile?.about_me || '',
            profile_picture: resolvedProfile?.profile_picture || userData?.profile_picture || '',
          });
      }
      
      if (resolvedBio) {
        setCurrentBio(resolvedBio);
      }

      const listToString = (items?: string[]) => (items && items.length > 0 ? items.join(', ') : '');
      const resolvedUsername =
        resolvedProfile?.username ||
        currentUser?.username ||
        userData?.username ||
        '';

      const cleanedResolvedUsername = cleanUsername(resolvedUsername) || resolvedUsername;

      setFormData({
        username: cleanedResolvedUsername,
        first_name: resolvedProfile?.first_name || '',
        last_name: resolvedProfile?.last_name || '',
        about_me: resolvedProfile?.about_me || '',
        interests: listToString(resolvedBio?.interests),
        hobbies: listToString(resolvedBio?.hobbies),
        music_genres: listToString(resolvedBio?.music_genres),
        food_types: listToString(resolvedBio?.food_types),
        looking_for: listToString(resolvedBio?.looking_for),
        max_radius_km: (resolvedBio?.max_radius_km ?? 50).toString(),
      });

      const resolvedLatitude = resolvedProfile?.latitude ?? resolvedBio?.latitude ?? null;
      const resolvedLongitude = resolvedProfile?.longitude ?? resolvedBio?.longitude ?? null;

      if (resolvedLatitude !== null && resolvedLongitude !== null) {
        setLatitude(resolvedLatitude);
        setLongitude(resolvedLongitude);
        const nearestCity = getNearestSeedCity(resolvedLatitude, resolvedLongitude);
        if (nearestCity) {
          setManualCity(nearestCity);
        }
      }
    } catch (err) {
      console.error('Error loading profile:', err);
    } finally {
      setLoading(false);
    }
  }, [currentUser, authProfile, authBio]);

  useEffect(() => {
    loadProfile();
    getLocation();
  }, [loadProfile]);

  useEffect(() => {
    if (latitude !== null && longitude !== null) {
      const nearestCity = getNearestSeedCity(latitude, longitude);
      if (nearestCity) {
        setManualCity(nearestCity);
      }
    }
  }, [latitude, longitude]);

  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLatitude(position.coords.latitude);
          setLongitude(position.coords.longitude);
          // Only clear manualCity if successful
          // setManualCity(''); 
        },
        () => {
          // Geolocation denied or failed, don't update location states
        }
      );
    } else {
      // Geolocation not supported; user can still choose city manually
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
      const username =
        formData.username?.trim() ||
        currentProfile?.username ||
        currentUser?.username ||
        `${formData.first_name}${formData.last_name}`.toLowerCase() ||
        'user';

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

      await Promise.all([
        refreshProfile(),
        refreshUser(),
      ]);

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

  setUploadingPicture(true);
  setPictureStatus(null);

  try {
    await api.uploadProfilePicture(file);

    // Hard reload the page to reflect changes
    window.location.reload();
  } catch (err) {
    setPictureStatus({ type: 'error', message: 'Failed to upload picture. Please try again.' });
  } finally {
    setUploadingPicture(false);
    if (e.target) e.target.value = '';
  }
};

  const handleRemoveProfilePicture = async () => {
  if (!currentProfile) return;

  setUploadingPicture(true);
  setPictureStatus(null);

  try {
    await api.deleteProfilePicture();

    // Hard reload the page to reflect changes
    window.location.reload();
  } catch (err) {
    setPictureStatus({ type: 'error', message: 'Failed to remove picture. Please try again.' });
  } finally {
    setUploadingPicture(false);
  }
};

  // Helper to determine the best latitude/longitude for display
  const displayLatitude = currentProfile?.latitude ?? currentBio?.latitude ?? latitude;
  const displayLongitude = currentProfile?.longitude ?? currentBio?.longitude ?? longitude;
  const displayLocationName = getNearestSeedCity(displayLatitude, displayLongitude);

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
          
          <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start', marginBottom: '2rem' }}>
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
              {previewUrl || currentProfile?.profile_picture || currentUser?.profile_picture ? (
                <img
                  key={previewUrl || currentProfile?.profile_picture || currentUser?.profile_picture}
                  src={previewUrl || currentProfile?.profile_picture || currentUser?.profile_picture}
                  alt="Profile preview"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={(img) => {
                    (img.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                '👤'
              )}
            </div>

          {/* File Upload/Remove Controls */}
          <div
            style={{
              flex: '1 1 220px',
              position: 'relative',
              zIndex: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              disabled={uploadingPicture}
              style={{ display: 'none' }}
            />

              {/* Button row */}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {/* Change profile picture */}
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPicture}
                  style={{ padding: '0.5rem 1rem', fontSize: '1rem', opacity: uploadingPicture ? 0.6 : 1 }}
                >
                  {uploadingPicture ? 'Uploading...' : 'Change Profile Picture'}
                </button>

                {/* Remove profile picture */}
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleRemoveProfilePicture}
                  disabled={uploadingPicture || !currentProfile?.profile_picture}
                  style={{ padding: '0.5rem 1rem', fontSize: '1rem' }}
                >
                  Remove
                </button>
              </div>

              {/* File selected info */}
              <p style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.35rem' }}>
                {selectedFileName ? `File selected: ${selectedFileName}` : 'No file selected.'}
              </p>

              {/* Status message */}
              {pictureStatus && (
                <p
                  style={{
                    fontSize: '0.85rem',
                    color: pictureStatus.type === 'success' ? 'var(--success)' : 'var(--accent)',
                    marginTop: '0.2rem',
                  }}
                >
                  {pictureStatus.message}
                </p>
              )}
            </div>
          </div>

          <div style={{ paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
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
            {displayLocationName && (
              <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
                📍 Location: {displayLocationName}
              </p>
            )}
            {currentBio?.max_radius_km && (
              <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
                🔍 Search Radius: {currentBio.max_radius_km} km
              </p>
            )}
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
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setShowEditor(!showEditor)}
          style={{ marginBottom: '1rem' }}
        > 
          {showEditor ? 'Hide Editor' : 'Edit Profile'}
        </button>

        {showEditor && (
        <form onSubmit={handleSubmit}>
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
            <label className="label">First Name</label>
            <input
              type="text"
              className="input"
              value={formData.first_name}
              onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Last Name</label>
            <input
              type="text"
              className="input"
              value={formData.last_name}
              onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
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

        {/* Distance Selector */}
        <div style={{ 
          marginBottom: '1.5rem', 
          padding: '1rem', 
          borderRadius: '1rem', 
          border: '1px solid var(--border)', 
          background: 'rgba(99, 102, 241, 0.05)'
        }}>
          <label className="label" style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '1rem' }}>
            📍 Search Distance
          </label>
          <div style={{ marginBottom: '0.5rem' }}>
            <select
              className="input"
              value={formData.max_radius_km}
              onChange={(e) => setFormData({ ...formData, max_radius_km: e.target.value })}
              style={{ 
                background: 'rgba(83, 83, 83, 1)',
                fontSize: '1rem',
                padding: '0.75rem'
              }}
            >
              <option value="5">5 km - Very close</option>
              <option value="10">10 km - Neighborhood</option>
              <option value="25">25 km - City area</option>
              <option value="50">50 km - Metropolitan</option>
              <option value="100">100 km - Regional</option>
              <option value="200">200 km - Long distance</option>
            </select>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-light)', margin: 0 }}>
            We'll show you matches within {formData.max_radius_km} kilometers of your location.
            {formData.max_radius_km === '200' && ' (Maximum distance)'}
          </p>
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

        {/* Location Section */}
        <div style={{ 
          marginTop: '1rem', 
          padding: '1rem', 
          borderRadius: '1rem', 
          border: '1px solid var(--border)', 
          background: 'rgba(255,255,255,0.02)' 
        }}>
          <label className="label" style={{ display: 'block', marginBottom: '0.5rem' }}>
            Set Your Location
          </label>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={getLocation}
              style={{ flex: '0 0 auto' }}
            >
              📍 Use Current Location
            </button>
            <span style={{ color: 'var(--text-light)', fontSize: '0.875rem', alignSelf: 'center' }}>
              OR
            </span>
            <select
              className="input"
              style={{ flex: '1 1 240px', minWidth: '200px', background: 'rgba(83, 83, 83, 1)' }}
              value={manualCity}
              onChange={(e) => {
                const selected = seedCities.find((city) => city.name === e.target.value);
                setManualCity(e.target.value);
                if (selected) {
                  setLatitude(selected.latitude);
                  setLongitude(selected.longitude);
                }
              }}
            >
              <option value="">Choose a city manually</option>
              {seedCities.map((city) => (
                <option key={city.name} value={city.name}>
                  {city.name}
                </option>
              ))}
            </select>
          </div>
          
          {/* Location Display - Use local state for edit view */}
          <div style={{ textAlign: 'center' }}>
            {latitude && longitude ? (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.9rem 1.2rem',
                  borderRadius: '1rem',
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                }}
              >
                <span style={{ fontSize: '1.5rem' }}>📍</span>
                <div style={{ textAlign: 'left' }}>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-light)', margin: 0 }}>
                    Location set to
                  </p>
                  <p style={{ fontSize: '1.1rem', fontWeight: '700', margin: 0 }}>
                    {getNearestSeedCity(latitude, longitude) || 'your selected city'}
                  </p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-light)', margin: '0.25rem 0 0 0' }}>
                    Searching within {formData.max_radius_km} km radius
                  </p>
                </div>
              </div>
            ) : (
              <p style={{ fontSize: '0.875rem', color: 'var(--text-light)', margin: 0 }}>
                Add your location to find matches nearby.
              </p>
            )}
          </div>
        </div>

        {error && <div className="error" style={{ marginBottom: '1rem' }}>{error}</div>}
        
        <div style={{ marginBottom: '1.5rem', marginTop: '2rem' }}>
          <button type="submit" className="btn btn-primary" disabled={saving} style={{ width: '100%' }}>
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
      )}
      </div>
    </div>
  );
};

export default ProfileSetup;