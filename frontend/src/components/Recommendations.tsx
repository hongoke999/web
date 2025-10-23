import React, { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';

const Recommendations: React.FC = () => {
  const { state, connectUser, dismissUser, setViewingUser, setCurrentScreen, updateProximityFilter } = useApp();
  const { recommendations, proximityFilter } = state;
  const [displayedUsers, setDisplayedUsers] = useState(recommendations.slice(0, 8));

  useEffect(() => {
    setDisplayedUsers(recommendations.slice(0, 8));
  }, [recommendations]);

  const handleConnect = (userId: number) => {
    connectUser(userId);
  };

  const handleDismiss = (userId: number) => {
    dismissUser(userId);
  };

  const handleViewProfile = (userId: number) => {
    setViewingUser(userId);
    setCurrentScreen('user-profile');
  };

  const handleLoadMore = () => {
    const currentCount = displayedUsers.length;
    const nextUsers = recommendations.slice(currentCount, currentCount + 4);
    setDisplayedUsers(prev => [...prev, ...nextUsers]);
  };

  const handleProximityToggle = (enabled: boolean) => {
    updateProximityFilter({ enabled });
  };

  const handleDistanceChange = (distance: number) => {
    updateProximityFilter({ maxDistance: distance });
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(word => word[0]).join('').toUpperCase().substring(0, 2);
  };

  return (
    <div>
      <h2 className="page-title">Discover People</h2>
      
      <div className="recommendations-controls">
        <div className="filter-section">
          <div className="filter-header">
            <h3>📍 Proximity Filter</h3>
            <label className="toggle-switch">
              <input 
                type="checkbox" 
                checked={proximityFilter.enabled} 
                onChange={(e) => handleProximityToggle(e.target.checked)}
              />
              <span className="slider"></span>
            </label>
          </div>
          
          {proximityFilter.enabled && (
            <div className="proximity-controls">
              <div className="slider-container">
                <label htmlFor="proximity-slider">
                  Maximum Distance: <span>{proximityFilter.maxDistance}</span> km
                </label>
                <input 
                  type="range" 
                  id="proximity-slider" 
                  min="10" 
                  max="500" 
                  value={proximityFilter.maxDistance}
                  onChange={(e) => handleDistanceChange(parseInt(e.target.value))}
                  className="distance-slider"
                />
                <div className="slider-labels">
                  <span>10 km</span>
                  <span>250 km</span>
                  <span>500 km</span>
                </div>
              </div>
              
              <div className="location-info">
                <span className="location-icon">📍</span>
                <span>
                  {proximityFilter.userLocation ? proximityFilter.userLocation.name : 'Set your location in profile'}
                </span>
              </div>
              
              <div className="filter-stats">
                <span>{recommendations.length}</span> users within range
              </div>
            </div>
          )}
        </div>
        
        <div className="recommendations-count">
          Showing <span>{displayedUsers.length}</span> of <span>{recommendations.length}</span> recommendations
        </div>
      </div>
      
      <div className="recommendations-grid">
        {displayedUsers.map(user => (
          <div key={user.id} className="recommendation-card">
            <div 
              className="recommendation-header"
              onClick={() => handleViewProfile(user.id)}
              style={{ cursor: 'pointer' }}
            >
              <div 
                className="recommendation-avatar"
                style={{ backgroundColor: user.online ? '#a3d8c4' : '#f0f0f0' }}
              >
                {getInitials(user.name)}
              </div>
              <h3 className="recommendation-name">{user.name}</h3>
              <p className="recommendation-bio">{user.bio}</p>
              <span className={`recommendation-status ${user.online ? 'status-online' : 'status-offline'}`}>
                {user.online ? 'Online' : 'Offline'}
              </span>
              {user.distance && (
                <div className="recommendation-distance">{user.distance} km away</div>
              )}
            </div>
            <div className="recommendation-body">
              <div className="recommendation-interests">
                <span className="interest-tag">{user.bio.split(' ')[0]}</span>
                <span className="interest-tag">Social</span>
                <span className="interest-tag">Meeting</span>
              </div>
              <div className="recommendation-actions">
                <Button 
                  variant="success" 
                  onClick={() => handleConnect(user.id)}
                  className="connect-btn"
                >
                  Connect
                </Button>
                <Button 
                  variant="error" 
                  onClick={() => handleDismiss(user.id)}
                  className="skip-btn"
                >
                  Skip
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {displayedUsers.length < recommendations.length && (
        <div className="load-more-container">
          <Button 
            variant="primary" 
            onClick={handleLoadMore}
            id="load-more-btn"
          >
            Load More Recommendations
          </Button>
        </div>
      )}
    </div>
  );
};

export default Recommendations;