import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { profileAPI } from '../../services/api';
import Button from '../ui/Button';

interface ProfileFormData {
  first_name: string;
  last_name: string;
  bio: string;
  location: string;
  interests: string; // JSON string
  music: string; // JSON string
  food: string; // JSON string
  activities: string; // JSON string
  looking_for: string; // JSON string
}

const ProfileSetup: React.FC = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState<ProfileFormData>({
    first_name: '',
    last_name: '',
    bio: '',
    location: '',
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
        const profileData = await profileAPI.getProfile();
        // Load existing profile data into form
        setFormData({
          first_name: profileData.first_name || '',
          last_name: profileData.last_name || '',
          bio: profileData.bio || '',
          location: profileData.location || '',
          interests: profileData.interests || JSON.stringify([]),
          music: profileData.music || JSON.stringify([]),
          food: profileData.food || JSON.stringify([]),
          activities: profileData.activities || JSON.stringify([]),
          looking_for: profileData.looking_for || JSON.stringify([]),
        });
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
  };

  const handleArrayInputChange = (field: string, value: string) => {
    // Convert comma-separated string to JSON array
    const items = value.split(',').map(item => item.trim()).filter(item => item.length > 0);
    setFormData(prev => ({
      ...prev,
      [field]: JSON.stringify(items),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await profileAPI.createOrUpdateProfile(formData);
      // Redirect to dashboard after successful profile creation
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create profile. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}>
      <header>
        <div className="container header-content">
          <div className="logo">match-me</div>
          <nav>
            <ul>
              <li><Link to="/discover" className="nav-link">Discover</Link></li>
              <li><Link to="/connections" className="nav-link">Connections</Link></li>
              <li><Link to="/messages" className="nav-link">Messages</Link></li>
            </ul>
          </nav>
        </div>
      </header>
      <div className="container" style={{ paddingTop: '40px', paddingBottom: '40px' }}>
        <div className="profile-card">
          <div className="card-header">
            <h3>Profile Setup</h3>
          </div>
          <div className="card-body">
          <form id="profile-setup-form" onSubmit={handleSubmit}>
            {error && (
              <div className="error-message" style={{ marginBottom: '1rem', textAlign: 'center' }}>
                {error}
              </div>
            )}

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
                />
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
                />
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
                />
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
                />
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
                />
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
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="location">Location</label>
              <select
                id="location"
                name="location"
                value={formData.location}
                onChange={handleInputChange}
                required
                disabled={isLoading}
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
                }}
                disabled={isLoading}
                rows={3}
                placeholder="What kind of people are you hoping to meet?"
              />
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

