import React, { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';
import AvatarUpload from './common/AvatarUpload';

const ProfileSetup: React.FC = () => {
  const { updateProfile, setCurrentScreen, setLoggedIn } = useApp();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    bio: '',
    interests: '',
    music: '',
    food: '',
    activities: '',
    location: '',
    lookingFor: '',
  });
  const [avatar, setAvatar] = useState('');

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const profileData = {
      name: `${formData.firstName} ${formData.lastName}`,
      bio: formData.bio,
      location: formData.location,
      interests: formData.interests.split(',').map(item => item.trim()).filter(item => item),
      music: formData.music.split(',').map(item => item.trim()).filter(item => item),
      food: formData.food.split(',').map(item => item.trim()).filter(item => item),
      activities: formData.activities.split(',').map(item => item.trim()).filter(item => item),
      lookingFor: formData.lookingFor,
      avatar: avatar,
    };

    updateProfile(profileData);
    localStorage.setItem('userProfile', JSON.stringify(profileData));
    
    // Ensure user is logged in and go to recommendations
    setLoggedIn(true);
    setCurrentScreen('recommendations');
  };

  return (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center',
      minHeight: '100vh',
      padding: '20px'
    }}>
      <div className="profile-card">
        <div className="card-header" style={{ textAlign: 'center' }}>
          <h3>Complete Your Profile</h3>
          <p style={{ marginTop: '8px', color: '#666', fontSize: '0.9rem' }}>
            Tell us about yourself to get better recommendations
          </p>
        </div>
        <div className="card-body">
          <form id="profile-setup-form" onSubmit={handleSubmit}>
            <AvatarUpload 
              onAvatarChange={setAvatar}
              currentAvatar={avatar}
            />

            <div className="grid grid-2">
              <div className="form-group">
                <label htmlFor="setup-first-name">First Name</label>
                <input
                  type="text"
                  id="setup-first-name"
                  name="firstName"
                  placeholder="Your first name"
                  value={formData.firstName}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="setup-last-name">Last Name</label>
                <input
                  type="text"
                  id="setup-last-name"
                  name="lastName"
                  placeholder="Your last name"
                  value={formData.lastName}
                  onChange={handleInputChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="setup-bio">About Me</label>
              <textarea
                id="setup-bio"
                name="bio"
                rows={4}
                placeholder="Tell us about yourself..."
                value={formData.bio}
                onChange={handleInputChange}
              />
            </div>

            <h4>My Interests</h4>

            <div className="grid grid-2">
              <div className="form-group">
                <label htmlFor="setup-interests">Interests & Hobbies</label>
                <input
                  type="text"
                  id="setup-interests"
                  name="interests"
                  placeholder="e.g. Photography, hiking, music"
                  value={formData.interests}
                  onChange={handleInputChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="setup-music">Favorite Music</label>
                <input
                  type="text"
                  id="setup-music"
                  name="music"
                  placeholder="e.g. Rock, jazz, classical"
                  value={formData.music}
                  onChange={handleInputChange}
                />
              </div>
            </div>

            <div className="grid grid-2">
              <div className="form-group">
                <label htmlFor="setup-food">Favorite Food</label>
                <input
                  type="text"
                  id="setup-food"
                  name="food"
                  placeholder="e.g. Italian, Mexican, Thai"
                  value={formData.food}
                  onChange={handleInputChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="setup-activities">Favorite Activities</label>
                <input
                  type="text"
                  id="setup-activities"
                  name="activities"
                  placeholder="e.g. Hiking, reading, movies"
                  value={formData.activities}
                  onChange={handleInputChange}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="setup-location">Location</label>
              <select
                id="setup-location"
                name="location"
                value={formData.location}
                onChange={handleInputChange}
                required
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
              <label htmlFor="setup-looking-for">I'm looking for</label>
              <textarea
                id="setup-looking-for"
                name="lookingFor"
                rows={3}
                placeholder="What kind of people are you hoping to meet?"
                value={formData.lookingFor}
                onChange={handleInputChange}
              />
            </div>

            <div className="text-center mt-6">
              <Button type="submit" variant="primary" className="btn-lg">
                Complete Profile & Start Matching
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ProfileSetup;