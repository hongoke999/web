import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { profileAPI, BACKEND_URL } from '../../services/api';
import Button from '../ui/Button';

interface ProfileField {
  name: string;
  label: string;
  completed: boolean;
  required: boolean;
}

const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [profileComplete, setProfileComplete] = useState(0);
  const [profileFields, setProfileFields] = useState<ProfileField[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [stats, setStats] = useState({
    matches: 0,
    connections: 0,
    recommendations: 0
  });

  // Load profile data and calculate completion
  // Reload when navigating to dashboard (e.g., from profile-setup)
  useEffect(() => {
    const loadProfile = async () => {
      try {
        const profileData = await profileAPI.getProfile();
        
        // Load avatar URL and convert to full URL for display
        if (profileData.avatar_url) {
          const fullAvatarUrl = profileData.avatar_url.startsWith('http') 
            ? profileData.avatar_url 
            : `${BACKEND_URL}${profileData.avatar_url}`;
          setAvatarUrl(fullAvatarUrl);
        } else {
          setAvatarUrl('');
        }
        
        // Calculate profile completion (including avatar)
        const fields: ProfileField[] = [
          { name: 'avatar', label: 'Profile Picture', completed: !!profileData.avatar_url, required: false },
          { name: 'first_name', label: 'First Name', completed: !!profileData.first_name, required: true },
          { name: 'last_name', label: 'Last Name', completed: !!profileData.last_name, required: true },
          { name: 'location', label: 'Location', completed: !!profileData.location, required: true },
          { name: 'bio', label: 'Bio', completed: !!profileData.bio, required: false },
          { name: 'interests', label: 'Interests', completed: !!profileData.interests && profileData.interests !== '[]', required: false },
          { name: 'music', label: 'Music Preferences', completed: !!profileData.music && profileData.music !== '[]', required: false },
          { name: 'food', label: 'Food Preferences', completed: !!profileData.food && profileData.food !== '[]', required: false },
          { name: 'activities', label: 'Activities', completed: !!profileData.activities && profileData.activities !== '[]', required: false },
          { name: 'looking_for', label: 'Looking For', completed: !!profileData.looking_for && profileData.looking_for !== '[]', required: false },
        ];
        
        setProfileFields(fields);
        
        // Calculate completion percentage
        const completed = fields.filter(f => f.completed).length;
        const percentage = Math.round((completed / fields.length) * 100);
        setProfileComplete(percentage);
      } catch (err: any) {
        // Profile doesn't exist or error loading
        if (err.response?.status === 404) {
          // No profile yet, show all fields as incomplete
          setAvatarUrl('');
          const fields: ProfileField[] = [
            { name: 'avatar', label: 'Profile Picture', completed: false, required: false },
            { name: 'first_name', label: 'First Name', completed: false, required: true },
            { name: 'last_name', label: 'Last Name', completed: false, required: true },
            { name: 'location', label: 'Location', completed: false, required: true },
            { name: 'bio', label: 'Bio', completed: false, required: false },
            { name: 'interests', label: 'Interests', completed: false, required: false },
            { name: 'music', label: 'Music Preferences', completed: false, required: false },
            { name: 'food', label: 'Food Preferences', completed: false, required: false },
            { name: 'activities', label: 'Activities', completed: false, required: false },
            { name: 'looking_for', label: 'Looking For', completed: false, required: false },
          ];
          setProfileFields(fields);
          setProfileComplete(0);
        }
      }
    };
    
    loadProfile();
    
    // Mock stats - replace with real API calls later
    setStats({
      matches: 12,
      connections: 8,
      recommendations: 24
    });
  }, [location.pathname]); // Reload when pathname changes (including navigation to /dashboard)

  // Reload profile when navigating back to dashboard
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        // Reload profile data when page becomes visible
        const reloadProfile = async () => {
          try {
            const profileData = await profileAPI.getProfile();
            if (profileData.avatar_url) {
              const fullAvatarUrl = profileData.avatar_url.startsWith('http') 
                ? profileData.avatar_url 
                : `${BACKEND_URL}${profileData.avatar_url}`;
              setAvatarUrl(fullAvatarUrl);
            } else {
              setAvatarUrl('');
            }
          } catch (err) {
            // Ignore errors on background refresh
          }
        };
        reloadProfile();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}>
      {/* Header */}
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
          <div className="profile-menu">
            <div className="profile-toggle">
              <div className="avatar status-online" style={{ position: 'relative' }}>
                {avatarUrl ? (
                  <img 
                    src={avatarUrl} 
                    alt={user?.name || 'Profile'} 
                    style={{ 
                      width: '100%', 
                      height: '100%', 
                      objectFit: 'cover',
                      borderRadius: '50%'
                    }} 
                  />
                ) : (
                  user?.name ? user.name.charAt(0).toUpperCase() : 'ME'
                )}
              </div>
              <div className="username">{user?.name || 'Profile'}</div>
            </div>
            <Button variant="ghost" onClick={logout} size="sm">
              Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container">
        {/* Welcome Section */}
        <div className="card card-gradient mb-8">
          <div className="card-header">
            <div>
              <h1 className="card-title">Welcome back, {user?.name || user?.email}! 👋</h1>
              <p className="card-subtitle">Ready to find your perfect match?</p>
            </div>
            <div className="badge badge-primary">Active</div>
          </div>
          <div className="card-body">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-primary-500">{stats.matches}</div>
                <div className="text-gray-600">Matches</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-secondary-500">{stats.connections}</div>
                <div className="text-gray-600">Connections</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-accent-500">{stats.recommendations}</div>
                <div className="text-gray-600">New Recommendations</div>
              </div>
            </div>
          </div>
        </div>

        {/* Profile Completion */}
        <div className="card mb-8">
          <div className="card-header">
            <h2 className="card-title">Complete Your Profile</h2>
            <div className="badge badge-warning">{profileComplete}% Complete</div>
          </div>
          <div className="card-body">
            <div className="progress mb-4">
              <div 
                className="progress-bar" 
                style={{ width: `${profileComplete}%` }}
              ></div>
            </div>
            <p className="text-gray-600 mb-4">
              Complete your profile to get better matches and increase your visibility!
            </p>
            
            {/* Profile Fields Checklist */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold mb-3">Profile Fields</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {profileFields.map((field) => (
                  <div 
                    key={field.name} 
                    className={`flex items-center gap-2 p-2 rounded ${field.completed ? 'bg-green-50' : 'bg-gray-50'}`}
                  >
                    <span className={`text-lg ${field.completed ? 'text-green-600' : 'text-gray-400'}`}>
                      {field.completed ? '✓' : '○'}
                    </span>
                    <span className={`flex-1 ${field.completed ? 'text-gray-700' : 'text-gray-600'}`}>
                      {field.label}
                      {field.required && <span className="text-red-500 ml-1">*</span>}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            
            <Button 
              variant="primary" 
              size="lg"
              onClick={() => navigate('/profile-setup')}
            >
              {profileComplete === 100 ? 'Edit Profile' : 'Complete Profile'}
            </Button>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <div className="card hover:shadow-lg transition-all duration-300">
            <div className="card-body text-center">
              <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🔍</span>
              </div>
              <h3 className="card-title mb-2">Discover</h3>
              <p className="text-gray-600 mb-4">Find new people to connect with</p>
              <Button variant="outline" className="w-full" onClick={() => navigate('/discover')}>
                Start Exploring
              </Button>
            </div>
          </div>

          <div className="card hover:shadow-lg transition-all duration-300">
            <div className="card-body text-center">
              <div className="w-16 h-16 bg-secondary-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">💬</span>
              </div>
              <h3 className="card-title mb-2">Messages</h3>
              <p className="text-gray-600 mb-4">Chat with your connections</p>
              <Button variant="outline" className="w-full" onClick={() => navigate('/messages')}>
                View Messages
              </Button>
            </div>
          </div>

          <div className="card hover:shadow-lg transition-all duration-300">
            <div className="card-body text-center">
              <div className="w-16 h-16 bg-accent-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">⚙️</span>
              </div>
              <h3 className="card-title mb-2">Settings</h3>
              <p className="text-gray-600 mb-4">Manage your preferences</p>
              <Button variant="outline" className="w-full">
                Open Settings
              </Button>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Activity</h2>
            <Button variant="ghost" size="sm">View All</Button>
          </div>
          <div className="card-body">
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                  <span className="text-sm">👤</span>
                </div>
                <div className="flex-1">
                  <p className="font-medium">New match with Sarah</p>
                  <p className="text-sm text-gray-600">2 hours ago</p>
                </div>
                <div className="badge badge-success">New</div>
              </div>
              
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="w-10 h-10 bg-secondary-100 rounded-full flex items-center justify-center">
                  <span className="text-sm">💬</span>
                </div>
                <div className="flex-1">
                  <p className="font-medium">Message from Alex</p>
                  <p className="text-sm text-gray-600">4 hours ago</p>
                </div>
                <div className="badge badge-primary">Unread</div>
              </div>
              
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="w-10 h-10 bg-accent-100 rounded-full flex items-center justify-center">
                  <span className="text-sm">🎯</span>
                </div>
                <div className="flex-1">
                  <p className="font-medium">Profile viewed by 5 people</p>
                  <p className="text-sm text-gray-600">1 day ago</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
