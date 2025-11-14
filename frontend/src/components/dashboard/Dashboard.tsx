import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { profileAPI, messagesAPI, connectionsAPI, usersAPI, recommendationsAPI } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';

interface ProfileField {
  name: string;
  label: string;
  completed: boolean;
  required: boolean;
}

interface RecentActivity {
  id: string;
  type: 'message' | 'connection' | 'match' | 'view';
  title: string;
  subtitle: string;
  timestamp: string;
  userId?: string | number;
  chatId?: string | number;
  unread?: boolean;
  icon: string;
}

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [profileComplete, setProfileComplete] = useState(0);
  const [profileFields, setProfileFields] = useState<ProfileField[]>([]);
  const [stats, setStats] = useState({
    matches: 0,
    connections: 0,
    recommendations: 0
  });
  const [loadingStats, setLoadingStats] = useState(true);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(true);

  // Load profile data and calculate completion
  // Reload when navigating to dashboard (e.g., from profile-setup)
  useEffect(() => {
    const loadProfile = async () => {
      // Fetch both profile and bio data - handle errors gracefully
      let profileData = null;
      let bioData = null;
      
      try {
        profileData = await profileAPI.getProfile();
        console.log('[DASHBOARD] Profile data loaded:', profileData);
      } catch (err: any) {
        console.error('[DASHBOARD] Error loading profile:', err);
        // Don't throw - continue with null profileData
        profileData = null;
      }
      
      try {
        bioData = await profileAPI.getBio();
        console.log('[DASHBOARD] Bio data loaded successfully:', bioData);
      } catch (err: any) {
        // Only log non-404 errors (404 means bio doesn't exist, which is okay)
        if (err.response?.status !== 404) {
          console.error('[DASHBOARD] Error loading bio:', err);
          console.error('[DASHBOARD] Bio error details:', {
            status: err.response?.status,
            statusText: err.response?.statusText,
            data: err.response?.data,
            message: err.message,
            url: err.config?.url,
            headers: err.config?.headers
          });
        } else {
          console.log('[DASHBOARD] Bio not found (404) - user may not have bio data yet');
        }
        // Set bioData to null so completion checks work correctly
        bioData = null;
      }
      
      // Calculate profile completion (including avatar) - always set fields even if data is null
      try {
        const fields: ProfileField[] = [
          { name: 'avatar', label: 'Profile Picture', completed: !!profileData?.avatar_url, required: false },
          { name: 'first_name', label: 'First Name', completed: !!profileData?.first_name, required: true },
          { name: 'last_name', label: 'Last Name', completed: !!profileData?.last_name, required: true },
          { name: 'location', label: 'Location', completed: !!profileData?.location, required: true },
          { name: 'bio', label: 'Bio', completed: !!profileData?.bio, required: false },
          { name: 'interests', label: 'Interests', completed: !!(bioData && bioData.interests && Array.isArray(bioData.interests) && bioData.interests.length > 0), required: false },
          { name: 'music', label: 'Music Preferences', completed: !!(bioData?.music_genres && Array.isArray(bioData.music_genres) && bioData.music_genres.length > 0), required: false },
          { name: 'food', label: 'Food Preferences', completed: !!(bioData?.food_types && Array.isArray(bioData.food_types) && bioData.food_types.length > 0), required: false },
          { name: 'activities', label: 'Activities', completed: !!(bioData?.hobbies && Array.isArray(bioData.hobbies) && bioData.hobbies.length > 0), required: false },
          { name: 'looking_for', label: 'Looking For', completed: !!(bioData?.looking_for && Array.isArray(bioData.looking_for) && bioData.looking_for.length > 0), required: false },
        ];
        
        setProfileFields(fields);
        
        // Calculate completion percentage
        const completed = fields.filter(f => f.completed).length;
        const percentage = Math.round((completed / fields.length) * 100);
        setProfileComplete(percentage);
      } catch (err: any) {
        console.error('[DASHBOARD] Error calculating profile completion:', err);
        // Set default fields on error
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
    };
    
    // Wrap all async calls to prevent unhandled promise rejections
    loadProfile().catch(err => {
      console.error('[DASHBOARD] Unhandled error in loadProfile:', err);
    });
    loadRecentActivities().catch(err => {
      console.error('[DASHBOARD] Unhandled error in loadRecentActivities:', err);
    });
    loadStats().catch(err => {
      console.error('[DASHBOARD] Unhandled error in loadStats:', err);
    });
  }, [location.pathname]); // Reload when pathname changes (including navigation to /dashboard)

  const loadStats = async () => {
    try {
      setLoadingStats(true);
      console.log('[DASHBOARD] Loading stats...');
      
      // Load real stats from APIs
      const [connections, chats, recommendations] = await Promise.all([
        connectionsAPI.getConnections().catch((err) => {
          console.error('[DASHBOARD] Error loading connections:', err);
          return [];
        }),
        messagesAPI.getChats().catch((err) => {
          console.error('[DASHBOARD] Error loading chats:', err);
          return [];
        }),
        recommendationsAPI.getRecommendations().catch((err) => {
          console.error('[DASHBOARD] Error loading recommendations:', err);
          return { ids: [] };
        })
      ]);

      const matchesCount = chats?.length || 0;
      const connectionsCount = connections?.length || 0;
      const recommendationsCount = recommendations?.ids?.length || 0;

      console.log('[DASHBOARD] Stats loaded:', {
        matches: matchesCount,
        connections: connectionsCount,
        recommendations: recommendationsCount
      });

      setStats({
        matches: matchesCount,
        connections: connectionsCount,
        recommendations: recommendationsCount
      });
    } catch (err) {
      console.error('[DASHBOARD] Error loading stats:', err);
      // Use default values on error
      setStats({
        matches: 0,
        connections: 0,
        recommendations: 0
      });
    } finally {
      setLoadingStats(false);
    }
  };

  const loadRecentActivities = async () => {
    try {
      setLoadingActivities(true);
      const activities: RecentActivity[] = [];

      // Load chats (messages)
      try {
        const chats = await messagesAPI.getChats();
        const chatUsers: Record<string | number, any> = {};

        // Fetch user data and profiles for chats
        await Promise.all(
          chats.slice(0, 5).map(async (chat) => {
            try {
              const [userData, userProfile] = await Promise.all([
                usersAPI.getUser(chat.other_user_id),
                usersAPI.getUserProfile(chat.other_user_id).catch(() => null)
              ]);
              
              // Get full name from profile if available
              let fullName = userData.name || `User ${chat.other_user_id}`;
              if (userProfile) {
                const profileName = `${userProfile.first_name || ''} ${userProfile.last_name || ''}`.trim();
                if (profileName) {
                  fullName = profileName;
                }
              }
              
              chatUsers[chat.other_user_id] = {
                ...userData,
                name: fullName
              };
            } catch (err) {
              console.error(`Error loading user ${chat.other_user_id}:`, err);
            }
          })
        );

        // Add message activities
        chats.slice(0, 5).forEach((chat) => {
          const chatUser = chatUsers[chat.other_user_id];
          const userName = chatUser?.name || `User ${chat.other_user_id}`;
          const timestamp = chat.last_message_at || new Date().toISOString();
          
          activities.push({
            id: `message-${chat.other_user_id}`,
            type: 'message',
            title: chat.unread_count > 0 
              ? `Message from ${userName}` 
              : `Message from ${userName}`,
            subtitle: formatTimeAgo(timestamp),
            timestamp,
            userId: chat.other_user_id,
            chatId: chat.other_user_id,
            unread: chat.unread_count > 0,
            icon: '💬'
          });
        });
      } catch (err) {
        console.error('Error loading chats:', err);
      }

      // Load connection requests
      try {
        const requests = await connectionsAPI.getConnectionRequests();
        const incomingUserIds = requests.incoming || [];

        // Fetch user data and profiles for incoming requests
        await Promise.all(
          incomingUserIds.slice(0, 3).map(async (userId) => {
            try {
              const [userData, userProfile] = await Promise.all([
                usersAPI.getUser(userId),
                usersAPI.getUserProfile(userId).catch(() => null)
              ]);
              
              // Get full name from profile if available
              let fullName = userData.name || `User ${userId}`;
              if (userProfile) {
                const profileName = `${userProfile.first_name || ''} ${userProfile.last_name || ''}`.trim();
                if (profileName) {
                  fullName = profileName;
                }
              }
              
              activities.push({
                id: `connection-${userId}`,
                type: 'connection',
                title: `Connection request from ${fullName}`,
                subtitle: 'Pending',
                timestamp: new Date().toISOString(),
                userId,
                icon: '👤'
              });
            } catch (err) {
              console.error(`Error loading user ${userId}:`, err);
            }
          })
        );
      } catch (err) {
        console.error('Error loading connection requests:', err);
      }

      // Sort by timestamp (most recent first) and limit to 5
      activities.sort((a, b) => 
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      setRecentActivities(activities.slice(0, 5));
    } catch (err) {
      console.error('Error loading recent activities:', err);
      setRecentActivities([]);
    } finally {
      setLoadingActivities(false);
    }
  };

  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
    if (hours < 24) return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const handleActivityClick = (activity: RecentActivity) => {
    if (activity.type === 'message' && activity.userId) {
      // Navigate to messages with the specific user
      navigate(`/messages?user=${activity.userId}`);
    } else if (activity.type === 'connection' && activity.userId) {
      // Navigate to connections page
      navigate('/connections');
    }
  };

  const handleViewAll = () => {
    // Navigate to messages (most common activity)
    navigate('/messages');
  };


  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}>
      <Header />

      {/* Main Content */}
      <main className="container">
        {/* Welcome Section */}
        <div className="card card-gradient mb-8">
          <div className="card-header">
            <div>
              <h1 className="card-title">Welcome back, {user?.name || user?.email}! 👋</h1>
              <p className="card-subtitle">Ready to find your perfect match?</p>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <div className="badge badge-primary">Active</div>
              <Button
                variant="ghost"
                size="sm"
                onClick={loadStats}
                disabled={loadingStats}
              >
                🔄 Refresh
              </Button>
            </div>
          </div>
          <div className="card-body">
            {loadingStats ? (
              <div className="text-center py-8">
                <div className="text-gray-600">Loading stats...</div>
              </div>
            ) : (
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
            )}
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

        {/* Connections & Recommendations Preview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Connections Preview */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Connections</h2>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => navigate('/connections')}
              >
                View All
              </Button>
            </div>
            <div className="card-body">
              {stats.connections > 0 ? (
                <div>
                  <p className="text-gray-600 mb-4">You have {stats.connections} connection{stats.connections !== 1 ? 's' : ''}</p>
                  <Button variant="primary" className="w-full" onClick={() => navigate('/connections')}>
                    Manage Connections
                  </Button>
                </div>
              ) : (
                <div className="text-center py-4">
                  <div className="text-4xl mb-2">🤝</div>
                  <p className="text-gray-600 mb-4">No connections yet</p>
                  <Button variant="outline" className="w-full" onClick={() => navigate('/discover')}>
                    Find People to Connect
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Recommendations Preview */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">New Recommendations</h2>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => navigate('/discover')}
              >
                View All
              </Button>
            </div>
            <div className="card-body">
              {stats.recommendations > 0 ? (
                <div>
                  <p className="text-gray-600 mb-4">You have {stats.recommendations} new recommendation{stats.recommendations !== 1 ? 's' : ''}</p>
                  <Button variant="primary" className="w-full" onClick={() => navigate('/discover')}>
                    View Recommendations
                  </Button>
                </div>
              ) : (
                <div className="text-center py-4">
                  <div className="text-4xl mb-2">✨</div>
                  <p className="text-gray-600 mb-4">Complete your profile to get recommendations</p>
                  <Button variant="outline" className="w-full" onClick={() => navigate('/profile-setup')}>
                    Complete Profile
                  </Button>
                </div>
              )}
            </div>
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
              <Button variant="outline" className="w-full" onClick={() => navigate('/settings')}>
                Open Settings
              </Button>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Activity</h2>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={handleViewAll}
            >
              View All
            </Button>
          </div>
          <div className="card-body">
            {loadingActivities ? (
              <div className="text-center py-8">
                <div className="text-gray-600">Loading activities...</div>
              </div>
            ) : recentActivities.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-4xl mb-4">📭</div>
                <p className="text-gray-600">No recent activity</p>
                <Button 
                  variant="outline" 
                  className="mt-4"
                  onClick={() => navigate('/discover')}
                >
                  Start Connecting
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {recentActivities.map((activity) => (
                  <div
                    key={activity.id}
                    className={`flex items-center gap-4 p-4 rounded-lg transition-all ${
                      activity.unread 
                        ? 'bg-blue-50 border border-blue-200 cursor-pointer hover:bg-blue-100' 
                        : 'bg-gray-50 cursor-pointer hover:bg-gray-100'
                    }`}
                    onClick={() => handleActivityClick(activity)}
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      activity.type === 'message' ? 'bg-secondary-100' :
                      activity.type === 'connection' ? 'bg-primary-100' :
                      'bg-accent-100'
                    }`}>
                      <span className="text-sm">{activity.icon}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium truncate ${
                        activity.unread ? 'text-blue-900' : 'text-gray-900'
                      }`}>
                        {activity.title}
                      </p>
                      <p className="text-sm text-gray-600">{activity.subtitle}</p>
                    </div>
                    {activity.unread && (
                      <div className="badge badge-primary flex-shrink-0">Unread</div>
                    )}
                    {activity.type === 'connection' && (
                      <div className="badge badge-warning flex-shrink-0">New</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
