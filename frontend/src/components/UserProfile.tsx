import React from 'react';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';

const UserProfile: React.FC = () => {
  const { state, connectUser, dismissUser, setCurrentScreen } = useApp();
  const { viewingUserId, recommendations } = state;

  const user = recommendations.find(u => u.id === viewingUserId);

  if (!user) {
    return (
      <div>
        <h2>User Not Found</h2>
        <Button onClick={() => setCurrentScreen('recommendations')}>
          Back to Recommendations
        </Button>
      </div>
    );
  }

  const getInitials = (name: string) => {
    return name.split(' ').map(word => word[0]).join('').toUpperCase().substring(0, 2);
  };

  const handleConnect = () => {
    connectUser(user.id);
    setCurrentScreen('recommendations');
  };

  const handleSkip = () => {
    dismissUser(user.id);
    setCurrentScreen('recommendations');
  };

  return (
    <div>
      <div className="profile-header">
        <Button 
          onClick={() => setCurrentScreen('recommendations')}
          className="back-btn"
          style={{ marginBottom: '20px' }}
        >
          ← Back to Recommendations
        </Button>
        <div 
          className="profile-avatar-large"
          style={{ backgroundColor: user.online ? '#a3d8c4' : '#f0f0f0' }}
        >
          {getInitials(user.name)}
        </div>
        <div className="profile-info">
          <h1 className="profile-name">{user.name}</h1>
          <div className="profile-location">
            <span className="location-icon">📍</span>
            <span>{user.location.city}</span>
          </div>
          <p className="profile-bio">
            {user.bio}
          </p>
          <div className="action-buttons">
            <Button 
              onClick={handleConnect}
              variant="primary"
              className="btn-large"
            >
              🤝 Connect
            </Button>
            <Button 
              onClick={handleSkip}
              className="btn-large"
            >
              ➡️ Skip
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
            {user.bio.split(' ').slice(0, 4).map((word, index) => (
              <div key={index} className="interest-item">
                {word.replace(/[^\w\s]/gi, '')}
              </div>
            ))}
          </div>
        </div>

        <div className="profile-view-card">
          <div className="card-header-view">
            <div className="card-icon">🎵</div>
            <h3 className="card-title-view">Favorite Music</h3>
          </div>
          <div className="interests-grid">
            <div className="interest-item">Various genres</div>
            <div className="interest-item">Live music</div>
            <div className="interest-item">Concerts</div>
          </div>
        </div>

        <div className="profile-view-card">
          <div className="card-header-view">
            <div className="card-icon">🍕</div>
            <h3 className="card-title-view">Favorite Food</h3>
          </div>
          <div className="interests-grid">
            <div className="interest-item">Local cuisine</div>
            <div className="interest-item">Trying new places</div>
          </div>
        </div>

        <div className="profile-view-card">
          <div className="card-header-view">
            <div className="card-icon">🚀</div>
            <h3 className="card-title-view">Activities</h3>
          </div>
          <div className="interests-grid">
            <div className="interest-item">Social events</div>
            <div className="interest-item">Outdoor activities</div>
          </div>
        </div>

        <div className="profile-view-card" style={{ gridColumn: '1 / -1' }}>
          <div className="card-header-view">
            <div className="card-icon">❤️</div>
            <h3 className="card-title-view">About Me</h3>
          </div>
          <div className="looking-for">
            {user.bio}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;