import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';

const Settings: React.FC = () => {
  const { logout } = useAuth();
  const { setCurrentScreen } = useApp();
  const [email, setEmail] = useState('user@example.com');
  const [password, setPassword] = useState('');

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    // In a real app, this would call an API to update settings
    alert('Settings saved!');
  };

  const handleDeleteAccount = () => {
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      logout();
      setCurrentScreen('login');
      alert('Account deleted');
    }
  };

  return (
    <div>
      <h2 className="page-title">Settings</h2>
      <div className="settings-card">
        <div className="card-header">
          <h3>Account Settings</h3>
        </div>
        <form id="settings-form" onSubmit={handleSaveSettings}>
          <div className="form-group">
            <label htmlFor="settings-email">Email Address</label>
            <input
              type="email"
              id="settings-email"
              placeholder="Your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="settings-password">Change Password</label>
            <input
              type="password"
              id="settings-password"
              placeholder="New password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          
          <Button type="submit" variant="primary">
            Save Changes
          </Button>
        </form>
      </div>
      
      <div className="settings-card">
        <div className="card-header">
          <h3>Danger Zone</h3>
        </div>
        <div className="danger-zone">
          <p>Once you delete your account, there is no going back. Please be certain.</p>
          <Button variant="error" onClick={handleDeleteAccount}>
            Delete Account
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Settings;