import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { User, Profile, Bio } from '../types';

interface Recommendation {
  user: User;
  profile: Profile;
  bio: Bio;
}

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

const Recommendations: React.FC = () => {
  const navigate = useNavigate();
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connectLoading, setConnectLoading] = useState<string | null>(null);
  const [dismissLoading, setDismissLoading] = useState<string | null>(null);
  const [searchLocation, setSearchLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [searchRadius, setSearchRadius] = useState<number | null>(null);
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [useCurrentLocation, setUseCurrentLocation] = useState(true);

  useEffect(() => {
    loadRecommendations();
  }, []);

  const loadRecommendations = async () => {
        setLoading(true);
    setError('');
    try {
      // First, check if the user's own profile is complete
      try {
        const [myProfile, myBio] = await Promise.all([
          api.getMyProfile(),
          api.getMyBio().catch(() => {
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

        console.log('[Recommendations] My profile data:', myProfile);
        console.log('[Recommendations] My bio data:', myBio);

        // Check if profile is complete (has required fields)
        const isProfileComplete = myProfile && 
          myProfile.first_name?.trim() && 
          (myBio?.interests?.length ?? 0) > 0 && 
          (myBio?.hobbies?.length ?? 0) > 0 && 
          (myBio?.looking_for?.length ?? 0) > 0;

        console.log('[Recommendations] Is profile complete?', isProfileComplete);

        if (!isProfileComplete) {
          setError('Complete Your Profile');
          setLoading(false);
          return;
        }
      } catch (profileErr: any) {
        if (profileErr.response?.status === 404) {
          setError('Complete Your Profile');
          setLoading(false);
          return;
        }
        throw profileErr; // Re-throw if it's not a 404
      }

      // Prepare search parameters
      // If using custom location, include it; otherwise backend will use profile location
      const searchParams: { latitude?: number; longitude?: number; max_radius_km?: number } = {};
      
      if (!useCurrentLocation && searchLocation) {
        // User selected a specific city to search in
        searchParams.latitude = searchLocation.latitude;
        searchParams.longitude = searchLocation.longitude;
      }
      
      // If user specified a custom radius, always include it
      if (searchRadius !== null && searchRadius > 0) {
        searchParams.max_radius_km = searchRadius;
      }

      // Load recommendations with search parameters (even if empty, backend will use defaults)
      const userIds = await api.getRecommendations(Object.keys(searchParams).length > 0 ? searchParams : undefined);

      if (userIds.length === 0) {
        setError('No recommendations available! Try updating your profile');
        setLoading(false);
        return;
      }

      const recommendationData = await Promise.all(
        userIds.map(async (id) => {
          try {
            const [user, profile, bio] = await Promise.all([
              api.getUser(id),
              api.getUserProfile(id),
              api.getUserBio(id).catch(() => {
                return {
                  id,
                  interests: [],
                  hobbies: [],
                  music_genres: [],
                  food_types: [],
                  looking_for: [],
                } as Bio;
              }),
            ]);
            return { user, profile, bio };
          } catch (err) {
            console.warn(`[Recommendations] Failed to load data for user ID ${id}:`, err);
            return null;
          }
        })
      );

      const validRecommendations = recommendationData.filter(
        (r): r is Recommendation => r !== null && r.user !== null && r.profile !== null
      );

      setRecommendations(validRecommendations);

      if (validRecommendations.length === 0) {
        setError('No valid recommendations found. Try refreshing or updating your profile.');
      }
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('Complete Your Profile');
      } else {
        setError('Failed to load recommendations. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async (userId: string) => {
    setConnectLoading(userId);
    try {
      await api.requestConnection(userId);
      setRecommendations(prev => prev.filter(rec => rec.user.id !== userId));
    } catch (err: any) {
      if (err.response?.status === 409) {
        alert('Connection request already exists for this user.');
      } else if (err.response?.status === 404) {
        alert('User not found or profile not complete.');
      } else {
        alert('Failed to send connection request. Please try again.');
      }
    } finally {
      setConnectLoading(null);
    }
  };

  const handleDismiss = async (userId: string) => {
    setDismissLoading(userId);
    try {
      await api.dismissRecommendation(userId);
      setRecommendations(prev => prev.filter(rec => rec.user.id !== userId));
    } catch (err: any) {
      alert('Failed to dismiss recommendation. Please try again.');
    } finally {
      setDismissLoading(null);
    }
  };

  const handleViewProfile = (userId: string) => {
    navigate(`/users/${userId}`);
  };

  // Simple loading component
  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '50vh',
        fontSize: '1.2rem',
        color: '#666'
      }}>
        Loading recommendations...
      </div>
    );
  }

  // Simple error component
  if (error) {
    return (
      <div style={{ 
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '12px',
        padding: '3rem 2rem',
        textAlign: 'center', 
        maxWidth: '600px', 
        margin: '2rem auto',
        backdropFilter: 'blur(10px)'
      }}>
        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>✨</div>
        <h2 style={{ 
          fontSize: '2rem', 
          marginBottom: '1rem',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text'
        }}>
          {error.includes('Complete') ? 'Complete Your Profile' : 'No Recommendations'}
        </h2>
        <p style={{ marginBottom: '2rem', color: 'rgba(255, 255, 255, 0.7)', fontSize: '1.1rem' }}>
          {error.includes('Complete Your Profile') 
            ? 'Fill out your profile to start discovering amazing people!' 
            : error}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button 
            onClick={() => error.includes('Complete') ? navigate('/profile-setup') : loadRecommendations()} 
            className="btn btn-primary"
          >
            {error.includes('Complete') ? 'Complete Profile' : 'Try Again'}
          </button>
        </div>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return (
      <div style={{ 
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '12px',
        padding: '3rem 2rem',
        textAlign: 'center', 
        maxWidth: '600px', 
        margin: '2rem auto',
        backdropFilter: 'blur(10px)'
      }}>
        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🔍</div>
        <h2 style={{ 
          fontSize: '2rem', 
          marginBottom: '1rem',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text'
        }}>
          No Recommendations Found
        </h2>
        <p style={{ marginBottom: '2rem', color: 'rgba(255, 255, 255, 0.7)', fontSize: '1.1rem' }}>
          We couldn't find any matches based on your current preferences. 
          Try updating your profile or adjusting your search radius.
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button onClick={loadRecommendations} className="btn btn-primary">
            Refresh
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '1rem', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'flex-start', 
        marginBottom: '2.5rem',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div>
          <h1 style={{ 
            fontSize: '3rem', 
            fontWeight: '800',
            marginBottom: '0.5rem',
            letterSpacing: '-2px',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text'
          }}>
            Discover People
          </h1>
          <p style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: '1.1rem' }}>
            Find your perfect match based on shared interests
          </p>
        </div>
        <button 
          onClick={loadRecommendations} 
          disabled={loading}
          className="btn btn-secondary"
          style={{ 
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            opacity: loading ? 0.6 : 1,
          }}
        >
          <span>🔄</span>
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {/* Search Filters */}
      <div style={{
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '16px',
        padding: '1.5rem',
        marginBottom: '2rem',
        backdropFilter: 'blur(10px)',
      }}>
        <h2 style={{ 
          fontSize: '1.5rem', 
          fontWeight: '700',
          marginBottom: '1.5rem',
          color: 'white'
        }}>
          🔍 Search Preferences
        </h2>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem' }}>
          {/* Location Selection */}
          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '0.75rem', 
              fontSize: '0.95rem',
              fontWeight: '600',
              color: 'rgba(255, 255, 255, 0.9)'
            }}>
              Search Location
            </label>
            <div style={{ marginBottom: '0.75rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="radio"
                  checked={useCurrentLocation}
                  onChange={() => {
                    setUseCurrentLocation(true);
                    setSelectedCity('');
                    setSearchLocation(null);
                  }}
                  style={{ cursor: 'pointer' }}
                />
                <span style={{ color: 'rgba(255, 255, 255, 0.8)' }}>Use My Profile Location</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="radio"
                  checked={!useCurrentLocation}
                  onChange={() => setUseCurrentLocation(false)}
                  style={{ cursor: 'pointer' }}
                />
                <span style={{ color: 'rgba(255, 255, 255, 0.8)' }}>Search in Different City</span>
              </label>
            </div>
            {!useCurrentLocation && (
              <select
                className="input"
                value={selectedCity}
                onChange={(e) => {
                  const city = seedCities.find(c => c.name === e.target.value);
                  setSelectedCity(e.target.value);
                  if (city) {
                    setSearchLocation({ latitude: city.latitude, longitude: city.longitude });
                  }
                }}
                style={{ 
                  width: '100%',
                  background: 'rgba(83, 83, 83, 1)',
                  fontSize: '1rem',
                  padding: '0.75rem'
                }}
              >
                <option value="">Select a city...</option>
                {seedCities.map((city) => (
                  <option key={city.name} value={city.name}>
                    {city.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Distance Selection */}
          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '0.75rem', 
              fontSize: '0.95rem',
              fontWeight: '600',
              color: 'rgba(255, 255, 255, 0.9)'
            }}>
              Search Distance (km)
            </label>
            <select
              className="input"
              value={searchRadius !== null ? searchRadius : ''}
              onChange={(e) => {
                const value = e.target.value;
                setSearchRadius(value === '' ? null : parseInt(value));
              }}
              style={{ 
                width: '100%',
                background: 'rgba(83, 83, 83, 1)',
                fontSize: '1rem',
                padding: '0.75rem'
              }}
            >
              <option value="">Use Profile Default</option>
              <option value="5">5 km - Very close</option>
              <option value="10">10 km - Neighborhood</option>
              <option value="25">25 km - City area</option>
              <option value="50">50 km - Metropolitan</option>
              <option value="100">100 km - Regional</option>
              <option value="200">200 km - Long distance</option>
            </select>
            <p style={{ 
              fontSize: '0.85rem', 
              color: 'rgba(255, 255, 255, 0.6)', 
              marginTop: '0.5rem',
              marginBottom: 0
            }}>
              {searchRadius !== null 
                ? `Searching within ${searchRadius} km${!useCurrentLocation && selectedCity ? ` of ${selectedCity}` : ''}`
                : 'Using your profile default distance'}
            </p>
          </div>
        </div>

        <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={loadRecommendations}
            disabled={loading || (!useCurrentLocation && !selectedCity)}
            className="btn btn-primary"
            style={{
              flex: '1 1 auto',
              minWidth: '200px',
              opacity: (loading || (!useCurrentLocation && !selectedCity)) ? 0.6 : 1,
              cursor: (loading || (!useCurrentLocation && !selectedCity)) ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? 'Searching...' : 'Apply Search Filters'}
          </button>
          {(searchLocation || searchRadius !== null) && (
            <button
              onClick={() => {
                setUseCurrentLocation(true);
                setSelectedCity('');
                setSearchLocation(null);
                setSearchRadius(null);
                loadRecommendations();
              }}
              disabled={loading}
              className="btn btn-secondary"
              style={{
                opacity: loading ? 0.6 : 1
              }}
            >
              Reset to Defaults
            </button>
          )}
        </div>
        
        {/* Display current search settings */}
        {(searchLocation || searchRadius !== null) && (
          <div style={{
            marginTop: '1rem',
            padding: '0.75rem',
            background: 'rgba(99, 102, 241, 0.1)',
            borderRadius: '8px',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            fontSize: '0.9rem',
            color: 'rgba(255, 255, 255, 0.8)'
          }}>
            <strong>Current Search:</strong>{' '}
            {!useCurrentLocation && searchLocation && selectedCity 
              ? `📍 ${selectedCity}` 
              : '📍 Your Profile Location'}
            {searchRadius !== null && ` • 🔍 ${searchRadius} km radius`}
          </div>
        )}
      </div>

      {/* Recommendations Grid */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', 
        gap: '2rem'
      }}>
        {recommendations.map((rec) => (
          <div 
            key={rec.user.id} 
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '16px',
              padding: '1.5rem',
              backdropFilter: 'blur(10px)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
              position: 'static',
              transform: 'none',
              overflow: 'visible'
            }}
          >
            {/* User Info */}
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
                  color: 'white'
                }}>
                  {rec.profile.first_name} {rec.profile.last_name}
                </h3>
                <p style={{ 
                  color: 'rgba(255, 255, 255, 0.7)', 
                  fontSize: '0.95rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  @{rec.user.username}
                </p>
              </div>
            </div>

            {/* About Me */}
            {rec.profile.about_me && (
              <p style={{ 
                marginBottom: '1.25rem', 
                fontSize: '0.95rem',
                lineHeight: '1.6',
                color: 'rgba(255, 255, 255, 0.8)',
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}>
                {rec.profile.about_me}
              </p>
            )}

            {/* Interests */}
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
                      style={{
                        background: 'rgba(99, 102, 241, 0.2)',
                        border: '1px solid rgba(99, 102, 241, 0.3)',
                        color: 'rgba(199, 210, 254, 1)',
                        fontSize: '0.85rem',
                        padding: '0.4rem 0.75rem',
                        borderRadius: '20px',
                      }}
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* BUTTONS - Separate loading states for each action */}
            <div style={{ 
              display: 'flex', 
              gap: '0.75rem', 
              marginTop: '1.5rem',
              flexWrap: 'wrap'
            }}>
               <button
                onClick={() => handleConnect(rec.user.id)}
                disabled={connectLoading === rec.user.id || dismissLoading === rec.user.id}
                className="btn btn-primary"
                style={{ 
                  flex: '1 1 0', 
                  minWidth: '120px',
                  opacity: (connectLoading === rec.user.id || dismissLoading === rec.user.id) ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem'
                }}
              >
                {connectLoading === rec.user.id ? 'Sending...' : (
                  <>
                    <span>✨</span>
                    <span>Connect</span>
                  </>
                )}
              </button>
              <button
                onClick={() => handleDismiss(rec.user.id)}
                disabled={dismissLoading === rec.user.id || connectLoading === rec.user.id}
                className="btn btn-secondary"
                style={{ 
                  flex: '1 1 0', 
                  minWidth: '120px',
                  opacity: (dismissLoading === rec.user.id || connectLoading === rec.user.id) ? 0.6 : 1
                }}
              >
                {dismissLoading === rec.user.id ? 'Dismissing...' : 'Dismiss'}
              </button>
              <button
                onClick={() => handleViewProfile(rec.user.id)}
                disabled={connectLoading === rec.user.id || dismissLoading === rec.user.id}
                className="btn btn-secondary"
                style={{ 
                  opacity: (connectLoading === rec.user.id || dismissLoading === rec.user.id) ? 0.6 : 1
                }}
              >
                View
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div style={{ 
        marginTop: '3rem', 
        paddingTop: '2rem', 
        borderTop: '1px solid rgba(255, 255, 255, 0.1)',
        textAlign: 'center'
      }}>
        <p style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '1rem' }}>
          Showing {recommendations.length} recommendation{recommendations.length !== 1 ? 's' : ''}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button 
            onClick={loadRecommendations} 
            disabled={loading}
            className="btn btn-secondary"
          >
            {loading ? 'Refreshing...' : 'Refresh Recommendations'}
          </button>
          <button 
            onClick={() => navigate('/connections')}
            className="btn btn-primary"
          >
            View My Connections
          </button>
        </div>
      </div>
    </div>
  );
};
export default Recommendations;
