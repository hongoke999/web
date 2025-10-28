import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../ui/Button';

const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const [profileComplete, setProfileComplete] = useState(0);
  const [stats, setStats] = useState({
    matches: 0,
    connections: 0,
    recommendations: 0
  });

  // Mock data - replace with real API calls
  useEffect(() => {
    // Simulate loading user stats
    setProfileComplete(75);
    setStats({
      matches: 12,
      connections: 8,
      recommendations: 24
    });
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-primary-50">
      {/* Header */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="logo">match-me</div>
            <nav className="hidden md:flex">
              <ul className="flex gap-8">
                <li><a href="#" className="nav-link active">Discover</a></li>
                <li><a href="#" className="nav-link">Connections</a></li>
                <li><a href="#" className="nav-link">Messages</a></li>
              </ul>
            </nav>
            <div className="profile-menu">
              <div className="profile-toggle">
                <div className="avatar status-online">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'ME'}
                </div>
                <div className="username">{user?.name || 'Profile'}</div>
              </div>
              <Button variant="ghost" onClick={logout} size="sm">
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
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
            <Button variant="primary" size="lg">
              Complete Profile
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
              <Button variant="outline" className="w-full">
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
              <Button variant="outline" className="w-full">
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
