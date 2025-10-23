import React, { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';
import AvatarUpload from './common/AvatarUpload';

const ProfileEdit: React.FC = () => {
  const { state, updateProfile, setCurrentScreen } = useApp();
  const { profile } = state;
  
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
  const [avatar, setAvatar] = useState(profile.avatar || '');

  useEffect(() => {
    // Split name into first and last name
    const nameParts = profile.name.split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    setFormData({
      firstName,
      lastName,
      bio: profile.bio || '',
      interests: profile.interests?.join(', ') || '',
      music: profile.music?.join(', ') || '',
      food: profile.food?.join(', ') || '',
      activities: profile.activities?.join(', ') || '',
      location: profile.location || '',
      lookingFor: profile.lookingFor || '',
    });
    setAvatar(profile.avatar || '');
  }, [profile]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const updatedProfile = {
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

    updateProfile(updatedProfile);
    localStorage.setItem('userProfile', JSON.stringify(updatedProfile));
    setCurrentScreen('profile-view');
  };

  return (
    <div className="profile-card">
      <div className="card-header">
        <h3>Edit Profile</h3>
      </div>
      <div className="card-body">
        <form id="profile-edit-form" onSubmit={handleSubmit}>
          <AvatarUpload 
            onAvatarChange={setAvatar}
            currentAvatar={avatar}
          />

          <div className="grid grid-2">
            <div className="form-group">
              <label htmlFor="edit-first-name">First Name</label>
              <input
                type="text"
                id="edit-first-name"
                name="firstName"
                placeholder="Your first name"
                value={formData.firstName}
                onChange={handleInputChange}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="edit-last-name">Last Name</label>
              <input
                type="text"
                id="edit-last-name"
                name="lastName"
                placeholder="Your last name"
                value={formData.lastName}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="edit-bio">About Me</label>
            <textarea
              id="edit-bio"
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
              <label htmlFor="edit-interests">Interests & Hobbies</label>
              <input
                type="text"
                id="edit-interests"
                name="interests"
                placeholder="e.g. Photography, hiking, music"
                value={formData.interests}
                onChange={handleInputChange}
              />
            </div>
            <div className="form-group">
              <label htmlFor="edit-music">Favorite Music</label>
              <input
                type="text"
                id="edit-music"
                name="music"
                placeholder="e.g. Rock, jazz, classical"
                value={formData.music}
                onChange={handleInputChange}
              />
            </div>
          </div>

          <div className="grid grid-2">
            <div className="form-group">
              <label htmlFor="edit-food">Favorite Food</label>
              <input
                type="text"
                id="edit-food"
                name="food"
                placeholder="e.g. Italian, Mexican, Thai"
                value={formData.food}
                onChange={handleInputChange}
              />
            </div>
            <div className="form-group">
              <label htmlFor="edit-activities">Favorite Activities</label>
              <input
                type="text"
                id="edit-activities"
                name="activities"
                placeholder="e.g. Hiking, reading, movies"
                value={formData.activities}
                onChange={handleInputChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="edit-location">Location</label>
            <select
              id="edit-location"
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
            <label htmlFor="edit-looking-for">I'm looking for</label>
            <textarea
              id="edit-looking-for"
              name="lookingFor"
              rows={3}
              placeholder="What kind of people are you hoping to meet?"
              value={formData.lookingFor}
              onChange={handleInputChange}
            />
          </div>

          <div className="action-buttons">
            <Button 
              type="button" 
              variant="error" 
              onClick={() => setCurrentScreen('profile-view')}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfileEdit;