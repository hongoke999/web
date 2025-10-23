import React from 'react';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';

const ProfileView: React.FC = () => {
  const { state, setCurrentScreen } = useApp();
  const { profile } = state;

  return (
    <div>
      <div className="profile-header">
        <div className="profile-avatar-large" id="profile-view-avatar">
          {profile.avatar ? (
            <img 
              src={profile.avatar} 
              alt="Profile Avatar" 
              style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            <span>👤</span>
          )}
        </div>
        <div className="profile-info">
          <h1 className="profile-name">{profile.name || 'Your Name'}</h1>
          <div className="profile-location">
            <span className="location-icon">📍</span>
            <span>{profile.location || 'Your Location'}</span>
          </div>
          <p className="profile-bio">
            {profile.bio || 'Your bio will appear here.'}
          </p>
          <div className="action-buttons">
            <Button 
              onClick={() => setCurrentScreen('profile-edit')}
              variant="primary"
              className="btn-large"
            >
              ✏️ Edit Profile
            </Button>
          </div>
        </div>
      </div>

      <div className="profile-content">
        <div className="profile-view-card">
          <div className="card-header-view">
            <div className="card-icon">🎨</div>
            <h3 className="card-title-view">Interests & Hobbies</h3>
          </div>
          <div className="interests-grid">
            {profile.interests && profile.interests.length > 0 ? (
              profile.interests.map((interest, index) => (
                <div key={index} className="interest-item">
                  {interest}
                </div>
              ))
            ) : (
              <div className="interest-item">No interests added yet</div>
            )}
          </div>
        </div>

        <div className="profile-view-card">
          <div className="card-header-view">
            <div className="card-icon">🎵</div>
            <h3 className="card-title-view">Favorite Music</h3>
          </div>
          <div className="interests-grid">
            {profile.music && profile.music.length > 0 ? (
              profile.music.map((music, index) => (
                <div key={index} className="interest-item">
                  {music}
                </div>
              ))
            ) : (
              <div className="interest-item">No music preferences added yet</div>
            )}
          </div>
        </div>

        <div className="profile-view-card">
          <div className="card-header-view">
            <div className="card-icon">🍕</div>
            <h3 className="card-title-view">Favorite Food</h3>
          </div>
          <div className="interests-grid">
            {profile.food && profile.food.length > 0 ? (
              profile.food.map((food, index) => (
                <div key={index} className="interest-item">
                  {food}
                </div>
              ))
            ) : (
              <div className="interest-item">No food preferences added yet</div>
            )}
          </div>
        </div>

        <div className="profile-view-card">
          <div className="card-header-view">
            <div className="card-icon">🚀</div>
            <h3 className="card-title-view">Activities</h3>
          </div>
          <div className="interests-grid">
            {profile.activities && profile.activities.length > 0 ? (
              profile.activities.map((activity, index) => (
                <div key={index} className="interest-item">
                  {activity}
                </div>
              ))
            ) : (
              <div className="interest-item">No activities added yet</div>
            )}
          </div>
        </div>

        <div className="profile-view-card" style={{ gridColumn: '1 / -1' }}>
          <div className="card-header-view">
            <div className="card-icon">❤️</div>
            <h3 className="card-title-view">I'm Looking For</h3>
          </div>
          <div className="looking-for">
            {profile.lookingFor || "What you're looking for will appear here."}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileView;