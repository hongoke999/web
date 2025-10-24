import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApp } from '../contexts/AppContext';

const Navigation: React.FC = () => {
  const { user, logout } = useAuth();
  const { state, setCurrentScreen } = useApp();
  const { isLoggedIn, isAdmin, profile } = state;
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const getInitials = (name: string) => {
    if (!name) return 'ME';
    return name.split(' ').map(word => word[0]).join('').toUpperCase().substring(0, 2);
  };

  const handleLogout = () => {
    logout();
    setCurrentScreen('login');
    setDropdownOpen(false);
  };

  // Only show navigation if user is logged in
  if (!isLoggedIn) {
    return null;
  }

  return (
    <header>
      <div className="container header-content">
        <div className="logo">match-me</div>
        <nav>
          <ul>
            <li>
              <a 
                href="#" 
                className="nav-link" 
                onClick={(e) => {
                  e.preventDefault();
                  setCurrentScreen('recommendations');
                }}
              >
                Discover
              </a>
            </li>
            <li>
              <a 
                href="#" 
                className="nav-link" 
                onClick={(e) => {
                  e.preventDefault();
                  setCurrentScreen('connections');
                }}
              >
                Connections
              </a>
            </li>
            <li>
              <a 
                href="#" 
                className="nav-link" 
                onClick={(e) => {
                  e.preventDefault();
                  setCurrentScreen('chat-list');
                }}
              >
                Messages
              </a>
            </li>
            {isAdmin && (
              <li>
                <a 
                  href="#" 
                  className="nav-link admin-link" 
                  onClick={(e) => {
                    e.preventDefault();
                    setCurrentScreen('admin');
                  }}
                >
                  Admin
                </a>
              </li>
            )}
          </ul>
        </nav>
        <div className="profile-menu">
          <div 
            className="profile-toggle"
            onClick={() => setDropdownOpen(!dropdownOpen)}
          >
            <div className="avatar">
              {profile.avatar ? (
                <img 
                  src={profile.avatar} 
                  alt="Profile" 
                  style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                getInitials(profile.name)
              )}
            </div>
            <div className="username">
              {profile.name || 'Profile'}
            </div>
          </div>
          <div className={`profile-dropdown ${dropdownOpen ? 'active' : ''}`}>
            <a 
              href="#" 
              onClick={(e) => {
                e.preventDefault();
                setCurrentScreen('profile-view');
                setDropdownOpen(false);
              }}
            >
              Profile
            </a>
            <a 
              href="#" 
              onClick={(e) => {
                e.preventDefault();
                setCurrentScreen('settings');
                setDropdownOpen(false);
              }}
            >
              Settings
            </a>
            <a 
              href="#" 
              onClick={handleLogout}
            >
              Logout
            </a>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navigation;