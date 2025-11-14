import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { profileAPI, BACKEND_URL } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';

interface ProfileFormData {
  first_name: string;
  last_name: string;
  bio: string;
  location: string;
  preferred_distance?: string;
  interests: string; // JSON string
  music: string; // JSON string
  food: string; // JSON string
  activities: string; // JSON string
  looking_for: string; // JSON string
}

const ProfileSetup: React.FC = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [avatarPreview, setAvatarPreview] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string>('');
  const [formData, setFormData] = useState<ProfileFormData>({
    first_name: '',
    last_name: '',
    bio: '',
    location: '',
    preferred_distance: 'any',
    interests: JSON.stringify([]),
    music: JSON.stringify([]),
    food: JSON.stringify([]),
    activities: JSON.stringify([]),
    looking_for: JSON.stringify([]),
  });

  // Load existing profile data if available
  useEffect(() => {
    const loadProfile = async () => {
      try {
        // Fetch both profile and bio data
        const [profileData, bioData] = await Promise.all([
          profileAPI.getProfile().catch(() => null),
          profileAPI.getBio().catch(() => null)
        ]);
        
        // Load existing profile data into form
        setFormData({
          first_name: profileData?.first_name || '',
          last_name: profileData?.last_name || '',
          bio: profileData?.bio || profileData?.about_me || '',
          location: profileData?.location || '',
          preferred_distance: profileData?.preferred_distance || 'any',
          // Bio data comes from /api/me/bio endpoint
          interests: bioData?.interests ? JSON.stringify(bioData.interests) : JSON.stringify([]),
          music: bioData?.music_genres ? JSON.stringify(bioData.music_genres) : JSON.stringify([]),
          food: bioData?.food_types ? JSON.stringify(bioData.food_types) : JSON.stringify([]),
          activities: bioData?.hobbies ? JSON.stringify(bioData.hobbies) : JSON.stringify([]),
          looking_for: bioData?.looking_for ? JSON.stringify(bioData.looking_for) : JSON.stringify([]),
        });
        
        // Load avatar if exists
        if (profileData?.avatar_url) {
          setAvatarUrl(profileData.avatar_url);
          // Convert relative URL to full URL for display
          const fullAvatarUrl = profileData.avatar_url.startsWith('http') 
            ? profileData.avatar_url 
            : `${BACKEND_URL}${profileData.avatar_url}`;
          setAvatarPreview(fullAvatarUrl);
        }
        
        // Load existing coordinates if available
        if (profileData?.latitude !== null && profileData?.latitude !== undefined) {
          setLatitude(profileData.latitude);
        } else if (bioData?.latitude !== null && bioData?.latitude !== undefined) {
          setLatitude(bioData.latitude);
        }
        
        if (profileData?.longitude !== null && profileData?.longitude !== undefined) {
          setLongitude(profileData.longitude);
        } else if (bioData?.longitude !== null && bioData?.longitude !== undefined) {
          setLongitude(bioData.longitude);
        }
      } catch (err: any) {
        // Profile doesn't exist (404) - that's fine, stay on page with empty form
        if (err.response?.status !== 404) {
          console.error('Error loading profile:', err);
        }
      }
    };
    loadProfile();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
    // Clear field error when user starts typing
    if (fieldErrors[name]) {
      setFieldErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
    // Clear general error when user makes changes
    if (error) {
      setError('');
    }
  };

  const handleArrayInputChange = (field: string, value: string) => {
    // Convert comma-separated string to JSON array
    const items = value.split(',').map(item => item.trim()).filter(item => item.length > 0);
    setFormData(prev => ({
      ...prev,
      [field]: JSON.stringify(items),
    }));
    // Clear field error when user starts typing
    if (fieldErrors[field]) {
      setFieldErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size should be less than 5MB');
      return;
    }

    // Show preview
    const reader = new FileReader();
    reader.onload = (event) => {
      setAvatarPreview(event.target?.result as string);
    };
    reader.readAsDataURL(file);

    // Upload avatar
    try {
      setUploadingAvatar(true);
      setError('');
      const response = await profileAPI.uploadAvatar(file);
      // Backend returns relative URL like /uploads/avatars/filename.jpg
      // Store it as-is - it will be used when saving profile
      setAvatarUrl(response.url);
      // Update preview to use the backend URL for display
      setAvatarPreview(response.url.startsWith('http') ? response.url : `${BACKEND_URL}${response.url}`);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to upload avatar. Please try again.');
      setAvatarPreview('');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarUrl('');
    setAvatarPreview('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setGettingLocation(true);
    setLocationError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude);
        setLongitude(position.coords.longitude);
        setLocationError('');
        setGettingLocation(false);
      },
      (error) => {
        setGettingLocation(false);
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setLocationError('Location access denied. Please enable location permissions in your browser settings.');
            break;
          case error.POSITION_UNAVAILABLE:
            setLocationError('Location information unavailable.');
            break;
          case error.TIMEOUT:
            setLocationError('Location request timed out. Please try again.');
            break;
          default:
            setLocationError('An error occurred while getting your location.');
            break;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  const handleClearLocation = () => {
    setLatitude(null);
    setLongitude(null);
    setLocationError('');
  };

  // Count biographical data points (matching backend logic)
  const getBiographicalPoints = (): number => {
    let points = 0;
    
    // Required fields (always count if filled)
    if (formData.first_name.trim()) points++;
    if (formData.last_name.trim()) points++;
    if (formData.location.trim()) points++;
    
    // Optional biographical fields
    if (formData.bio.trim()) points++;
    
    // Array fields (count if has items)
    try {
      const interests = JSON.parse(formData.interests || '[]');
      if (Array.isArray(interests) && interests.length > 0) points++;
    } catch {}
    
    try {
      const music = JSON.parse(formData.music || '[]');
      if (Array.isArray(music) && music.length > 0) points++;
    } catch {}
    
    try {
      const food = JSON.parse(formData.food || '[]');
      if (Array.isArray(food) && food.length > 0) points++;
    } catch {}
    
    try {
      const activities = JSON.parse(formData.activities || '[]');
      if (Array.isArray(activities) && activities.length > 0) points++;
    } catch {}
    
    try {
      const lookingFor = JSON.parse(formData.looking_for || '[]');
      if (Array.isArray(lookingFor) && lookingFor.length > 0) points++;
    } catch {}
    
    return points;
  };

  // Validate profile before submission
  const validateProfile = (): { isValid: boolean; errors: Record<string, string> } => {
    const errors: Record<string, string> = {};
    
    // Required field validation
    if (!formData.first_name.trim()) {
      errors.first_name = 'First name is required';
    }
    
    if (!formData.last_name.trim()) {
      errors.last_name = 'Last name is required';
    }
    
    if (!formData.location.trim()) {
      errors.location = 'Location is required';
    }
    
    // Validate minimum 5 biographical points
    const points = getBiographicalPoints();
    if (points < 5) {
      const remaining = 5 - points;
      errors._general = `Please fill in at least ${remaining} more biographical data point${remaining > 1 ? 's' : ''}. Complete at least 5 of: First Name, Last Name, Location, Bio, Interests, Music, Food, Activities, or Looking For.`;
    }
    
    // Validate JSON array fields
    const arrayFields = ['interests', 'music', 'food', 'activities', 'looking_for'];
    for (const field of arrayFields) {
      try {
        const value = formData[field as keyof ProfileFormData] as string;
        if (value && value.trim()) {
          JSON.parse(value);
        }
      } catch {
        errors[field] = 'Invalid format. Please use comma-separated values.';
      }
    }
    
    return {
      isValid: Object.keys(errors).length === 0,
      errors,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    // Client-side validation
    const validation = validateProfile();
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      if (validation.errors._general) {
        setError(validation.errors._general);
      }
      return;
    }

    setIsLoading(true);

    try {
      // Transform formData to match backend ProfileUpdateRequest format
      // Parse JSON strings to arrays
      const parseArray = (str: string): string[] => {
        try {
          const parsed = JSON.parse(str || '[]');
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      };

      // Convert preferred_distance string to max_radius_km integer
      const distanceMap: Record<string, number> = {
        '5': 5,
        '10': 10,
        '25': 25,
        '50': 50,
        'any': 1000, // Large number for "any distance"
      };
      const maxRadiusKm = distanceMap[formData.preferred_distance || 'any'] || 50;

      // Generate username from first_name and last_name
      const username = `${formData.first_name.toLowerCase()}${formData.last_name.toLowerCase()}`;

      // Transform to backend format
      const profileData: any = {
        username: username,
        first_name: formData.first_name || null,
        last_name: formData.last_name || null,
        about_me: formData.bio || null, // Backend expects 'about_me', not 'bio'
        interests: parseArray(formData.interests),
        hobbies: parseArray(formData.activities), // 'activities' maps to 'hobbies'
        music_genres: parseArray(formData.music),
        food_types: parseArray(formData.food),
        looking_for: parseArray(formData.looking_for),
        max_radius_km: maxRadiusKm,
      };

      // Add location coordinates if available (from geolocation)
      if (latitude !== null && longitude !== null) {
        profileData.latitude = latitude;
        profileData.longitude = longitude;
      }
      
      await profileAPI.createOrUpdateProfile(profileData);
      // Redirect to dashboard after successful profile creation
      navigate('/dashboard');
    } catch (err: any) {
      // Handle backend validation errors
      const backendError = err.response?.data?.error || 'Failed to create profile. Please try again.';
      
      // Check if error mentions biographical points
      if (backendError.toLowerCase().includes('biographical') || backendError.toLowerCase().includes('5')) {
        setError(backendError);
        // Highlight fields that might be missing
        const points = getBiographicalPoints();
        if (points < 5) {
          const remaining = 5 - points;
          setError(`Please complete at least ${remaining} more biographical data point${remaining > 1 ? 's' : ''}. Fill in at least 5 of: First Name, Last Name, Location, Bio, Interests, Music, Food, Activities, or Looking For.`);
        }
      } else {
        setError(backendError);
      }
      
      // Set field errors if backend provides specific field errors
      if (err.response?.data?.field_errors) {
        setFieldErrors(err.response.data.field_errors);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}>
      <Header />
      <div className="container" style={{ paddingTop: '40px', paddingBottom: '40px' }}>
        <div className="profile-card">
          <div className="card-header">
            <h3>Profile Setup</h3>
          </div>
          <div className="card-body">
          <form id="profile-setup-form" onSubmit={handleSubmit}>
            {error && (
              <div className="error-message" style={{ 
                marginBottom: '1rem', 
                textAlign: 'center',
                padding: '12px',
                backgroundColor: '#fee',
                border: '1px solid #fcc',
                borderRadius: '8px',
                color: '#c33'
              }}>
                {error}
              </div>
            )}
            
            {/* Biographical Points Counter */}
            <div style={{ 
              marginBottom: '1rem', 
              padding: '10px',
              backgroundColor: getBiographicalPoints() >= 5 ? '#e8f5e9' : '#fff3e0',
              border: `1px solid ${getBiographicalPoints() >= 5 ? '#4caf50' : '#ff9800'}`,
              borderRadius: '8px',
              textAlign: 'center',
              fontSize: '0.9rem'
            }}>
              <strong>Biographical Data Points: {getBiographicalPoints()}/5</strong>
              {getBiographicalPoints() < 5 && (
                <div style={{ marginTop: '4px', fontSize: '0.85rem', color: '#e65100' }}>
                  Complete at least 5 biographical data points to save your profile
                </div>
              )}
            </div>

            {/* Avatar Upload Section */}
            <div className="form-group" style={{ textAlign: 'center', marginBottom: '32px' }}>
              <label style={{ display: 'block', marginBottom: '12px', fontWeight: 600 }}>
                Profile Picture
              </label>
              <div style={{ 
                position: 'relative', 
                display: 'inline-block',
                marginBottom: '12px'
              }}>
                <div 
                  className="avatar" 
                  style={{ 
                    width: '120px', 
                    height: '120px', 
                    fontSize: '3rem',
                    cursor: 'pointer',
                    border: '3px solid var(--border-black)',
                    transition: 'transform 0.2s'
                  }}
                  onClick={() => !uploadingAvatar && fileInputRef.current?.click()}
                  onMouseEnter={(e) => {
                    if (!uploadingAvatar) e.currentTarget.style.transform = 'scale(1.05)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  {avatarPreview ? (
                    <img 
                      src={avatarPreview} 
                      alt="Avatar preview" 
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        objectFit: 'cover',
                        borderRadius: '50%'
                      }} 
                    />
                  ) : (
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                      👤
                    </span>
                  )}
                  {uploadingAvatar && (
                    <div style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      backgroundColor: 'rgba(0,0,0,0.5)',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '0.8rem'
                    }}>
                      Uploading...
                    </div>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/jpg"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                  disabled={uploadingAvatar || isLoading}
                />
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => !uploadingAvatar && fileInputRef.current?.click()}
                  disabled={uploadingAvatar || isLoading}
                >
                  {avatarUrl ? 'Change' : 'Upload'} Photo
                </Button>
                {avatarUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveAvatar}
                    disabled={uploadingAvatar || isLoading}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-2">
              <div className="form-group">
                <label htmlFor="first_name">First Name *</label>
                <input
                  type="text"
                  id="first_name"
                  name="first_name"
                  value={formData.first_name}
                  onChange={handleInputChange}
                  required
                  disabled={isLoading}
                  placeholder="John"
                  style={{
                    borderColor: fieldErrors.first_name ? '#f44336' : undefined
                  }}
                />
                {fieldErrors.first_name && (
                  <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
                    {fieldErrors.first_name}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="last_name">Last Name *</label>
                <input
                  type="text"
                  id="last_name"
                  name="last_name"
                  value={formData.last_name}
                  onChange={handleInputChange}
                  required
                  disabled={isLoading}
                  placeholder="Doe"
                  style={{
                    borderColor: fieldErrors.last_name ? '#f44336' : undefined
                  }}
                />
                {fieldErrors.last_name && (
                  <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
                    {fieldErrors.last_name}
                  </div>
                )}
              </div>
            </div>


            <div className="form-group">
              <label htmlFor="bio">About Me</label>
              <textarea
                id="bio"
                name="bio"
                value={formData.bio}
                onChange={handleInputChange}
                disabled={isLoading}
                rows={4}
                placeholder="Tell us about yourself..."
              />
            </div>
            
            <h4>My Interests</h4>

            <div className="grid grid-2">
              <div className="form-group">
                <label htmlFor="interests">Interests & Hobbies</label>
                <input
                  type="text"
                  id="interests"
                  value={(() => {
                    try {
                      const arr = JSON.parse(formData.interests || '[]');
                      return Array.isArray(arr) ? arr.join(', ') : '';
                    } catch {
                      return '';
                    }
                  })()}
                  onChange={(e) => handleArrayInputChange('interests', e.target.value)}
                  disabled={isLoading}
                  placeholder="e.g. Photography, hiking, music"
                  style={{
                    borderColor: fieldErrors.interests ? '#f44336' : undefined
                  }}
                />
                {fieldErrors.interests && (
                  <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
                    {fieldErrors.interests}
                  </div>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="music">Favorite Music</label>
                <input
                  type="text"
                  id="music"
                  value={(() => {
                    try {
                      const arr = JSON.parse(formData.music || '[]');
                      return Array.isArray(arr) ? arr.join(', ') : '';
                    } catch {
                      return '';
                    }
                  })()}
                  onChange={(e) => handleArrayInputChange('music', e.target.value)}
                  disabled={isLoading}
                  placeholder="e.g. Rock, jazz, classical"
                  style={{
                    borderColor: fieldErrors.music ? '#f44336' : undefined
                  }}
                />
                {fieldErrors.music && (
                  <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
                    {fieldErrors.music}
                  </div>
                )}
              </div>
            </div>
            
            <div className="grid grid-2">
              <div className="form-group">
                <label htmlFor="food">Favorite Food</label>
                <input
                  type="text"
                  id="food"
                  value={(() => {
                    try {
                      const arr = JSON.parse(formData.food || '[]');
                      return Array.isArray(arr) ? arr.join(', ') : '';
                    } catch {
                      return '';
                    }
                  })()}
                  onChange={(e) => handleArrayInputChange('food', e.target.value)}
                  disabled={isLoading}
                  placeholder="e.g. Italian, Mexican, Thai"
                  style={{
                    borderColor: fieldErrors.food ? '#f44336' : undefined
                  }}
                />
                {fieldErrors.food && (
                  <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
                    {fieldErrors.food}
                  </div>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="activities">Favorite Activities</label>
                <input
                  type="text"
                  id="activities"
                  value={(() => {
                    try {
                      const arr = JSON.parse(formData.activities || '[]');
                      return Array.isArray(arr) ? arr.join(', ') : '';
                    } catch {
                      return '';
                    }
                  })()}
                  onChange={(e) => handleArrayInputChange('activities', e.target.value)}
                  disabled={isLoading}
                  placeholder="e.g. Hiking, reading, movies"
                  style={{
                    borderColor: fieldErrors.activities ? '#f44336' : undefined
                  }}
                />
                {fieldErrors.activities && (
                  <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
                    {fieldErrors.activities}
                  </div>
                )}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="location">Location *</label>
              <select
                id="location"
                name="location"
                value={formData.location}
                onChange={handleInputChange}
                required
                disabled={isLoading}
                style={{
                  borderColor: fieldErrors.location ? '#f44336' : undefined
                }}
              >
                <option value="">Select Your City</option>
                <option value="helsinki">Helsinki</option>
                <option value="espoo">Espoo</option>
                <option value="tampere">Tampere</option>
                <option value="vantaa">Vantaa</option>
                <option value="oulu">Oulu</option>
                <option value="turku">Turku</option>
                <option value="jyvaskyla">Jyväskylä</option>
                <option value="lahti">Lahti</option>
                <option value="kuopio">Kuopio</option>
                <option value="pori">Pori</option>
                <option value="lappeenranta">Lappeenranta</option>
                <option value="vaasa">Vaasa</option>
                <option value="kotka">Kotka</option>
                <option value="joensuu">Joensuu</option>
              </select>
              {fieldErrors.location && (
                <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
                  {fieldErrors.location}
                </div>
              )}
              
              {/* Geolocation for proximity-based matching */}
              <div style={{ marginTop: '12px', padding: '12px', backgroundColor: 'var(--gray-50)', borderRadius: '8px', border: '1px solid var(--gray-200)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-black)' }}>
                    GPS Location (for proximity-based matching)
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {latitude !== null && longitude !== null ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleGetLocation}
                          loading={gettingLocation}
                          disabled={isLoading || gettingLocation}
                        >
                          Update
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleClearLocation}
                          disabled={isLoading || gettingLocation}
                        >
                          Clear
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleGetLocation}
                        loading={gettingLocation}
                        disabled={isLoading || gettingLocation}
                      >
                        {gettingLocation ? 'Getting Location...' : '📍 Get My Location'}
                      </Button>
                    )}
                  </div>
                </div>
                {latitude !== null && longitude !== null ? (
                  <div style={{ fontSize: '0.875rem', color: 'var(--success-500)', marginTop: '4px' }}>
                    ✓ Location set: {latitude.toFixed(6)}, {longitude.toFixed(6)}
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-gray)', marginTop: '4px' }}>
                      Your location will be used for proximity-based matching within your preferred distance.
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-gray)', marginTop: '4px' }}>
                    Optional: Get your GPS location for more accurate proximity-based matching. 
                    Your location is only used for matching and is not shared with other users.
                  </div>
                )}
                {locationError && (
                  <div style={{ color: '#f44336', fontSize: '0.875rem', marginTop: '8px', padding: '8px', backgroundColor: '#fee', borderRadius: '4px' }}>
                    {locationError}
                  </div>
                )}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="preferred_distance">Preferred Match Distance</label>
              <select
                id="preferred_distance"
                name="preferred_distance"
                value={formData.preferred_distance || 'any'}
                onChange={handleInputChange}
                disabled={isLoading}
                style={{
                  borderColor: fieldErrors.preferred_distance ? '#f44336' : undefined
                }}
              >
                <option value="5">Within 5km</option>
                <option value="10">Within 10km</option>
                <option value="25">Within 25km</option>
                <option value="50">Within 50km</option>
                <option value="any">Any distance</option>
              </select>
              {fieldErrors.preferred_distance && (
                <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
                  {fieldErrors.preferred_distance}
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="looking_for">I'm looking for</label>
              <textarea
                id="looking_for"
                name="looking_for"
                value={(() => {
                  try {
                    const arr = JSON.parse(formData.looking_for || '[]');
                    return Array.isArray(arr) ? arr.join(', ') : '';
                  } catch {
                    return formData.looking_for || '';
                  }
                })()}
                onChange={(e) => {
                  // Store as JSON string for consistency
                  const value = e.target.value;
                  const items = value.split(',').map(item => item.trim()).filter(item => item.length > 0);
                  setFormData(prev => ({
                    ...prev,
                    looking_for: JSON.stringify(items),
                  }));
                  // Clear field error when user starts typing
                  if (fieldErrors.looking_for) {
                    setFieldErrors(prev => {
                      const newErrors = { ...prev };
                      delete newErrors.looking_for;
                      return newErrors;
                    });
                  }
                }}
                disabled={isLoading}
                rows={3}
                placeholder="What kind of people are you hoping to meet?"
                style={{
                  borderColor: fieldErrors.looking_for ? '#f44336' : undefined
                }}
              />
              {fieldErrors.looking_for && (
                <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
                  {fieldErrors.looking_for}
                </div>
              )}
            </div>

            <div className="text-center mt-6">
              <Button 
                type="submit" 
                variant="primary"
                size="lg"
                loading={isLoading}
                disabled={isLoading}
              >
                Save Profile
              </Button>
            </div>
          </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileSetup;

