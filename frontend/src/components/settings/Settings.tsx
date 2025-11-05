import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { profileAPI } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';

const Settings: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const profileData = await profileAPI.getProfile();
        setProfile(profileData);
      } catch (err) {
        console.error('Error loading profile:', err);
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, []);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}>
        <Header />
        <main className="container" style={{ paddingTop: '40px', paddingBottom: '40px' }}>
          <div className="text-center">
            <div className="text-xl font-semibold mb-2">Loading settings...</div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}>
      <Header />
      <main className="container" style={{ paddingTop: '40px', paddingBottom: '40px' }}>
        <div className="card mb-8">
          <div className="card-header">
            <h2 className="card-title">Settings</h2>
          </div>
          <div className="card-body">
            <div style={{ marginBottom: '32px' }}>
              <h3 className="text-lg font-semibold mb-4">Account Information</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-gray-700">Email</label>
                  <div className="text-gray-900 mt-1">{user?.email || 'Not available'}</div>
                </div>
                {user?.name && (
                  <div>
                    <label className="text-sm font-medium text-gray-700">Name</label>
                    <div className="text-gray-900 mt-1">{user.name}</div>
                  </div>
                )}
                {profile && (
                  <>
                    {profile.first_name && profile.last_name && (
                      <div>
                        <label className="text-sm font-medium text-gray-700">Full Name</label>
                        <div className="text-gray-900 mt-1">
                          {profile.first_name} {profile.last_name}
                        </div>
                      </div>
                    )}
                    {profile.location && (
                      <div>
                        <label className="text-sm font-medium text-gray-700">Location</label>
                        <div className="text-gray-900 mt-1">{profile.location}</div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div style={{ marginBottom: '32px' }}>
              <h3 className="text-lg font-semibold mb-4">Profile Management</h3>
              <div className="space-y-3">
                <Button
                  variant="primary"
                  onClick={() => navigate('/profile-setup')}
                  className="w-full"
                >
                  Edit Profile
                </Button>
                <p className="text-sm text-gray-600 mt-2">
                  Update your profile information, including name, bio, location, interests, and profile picture.
                </p>
              </div>
            </div>

            <div style={{ marginBottom: '32px' }}>
              <h3 className="text-lg font-semibold mb-4">Account Actions</h3>
              <div className="space-y-3">
                <Button
                  variant="outline"
                  onClick={logout}
                  className="w-full"
                >
                  Logout
                </Button>
                <p className="text-sm text-gray-600 mt-2">
                  Sign out of your account. You'll need to log in again to access your profile.
                </p>
              </div>
            </div>

            <div style={{ marginTop: '40px', paddingTop: '24px', borderTop: '1px solid var(--border)' }}>
              <h3 className="text-lg font-semibold mb-4">About</h3>
              <p className="text-sm text-gray-600">
                Match-Me helps you connect with people who share your interests and preferences.
                Complete your profile to get better matches and increase your visibility.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Settings;

