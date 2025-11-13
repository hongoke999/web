import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { recommendationsAPI, usersAPI, connectionsAPI, profileAPI, BACKEND_URL } from '../../services/api';
import Button from '../ui/Button';
import Header from '../ui/Header';
import { UserBioResponse, ProfileResponse } from '../../services/api';

interface RecommendationUser {
  id: number;
  name: string;
  avatar_url: string;
  bio?: UserBioResponse;
  profile?: ProfileResponse;
}

const Recommendations: React.FC = () => {
  const navigate = useNavigate();
  const [recommendations, setRecommendations] = useState<RecommendationUser[]>([]);
  const [peopleInCity, setPeopleInCity] = useState<RecommendationUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingCity, setLoadingCity] = useState(true);
  const [error, setError] = useState('');
  const [connecting, setConnecting] = useState<number | null>(null);
  const [dismissing, setDismissing] = useState<number | null>(null);
  const [currentUserLocation, setCurrentUserLocation] = useState<string>('');

  useEffect(() => {
    loadRecommendations();
    loadPeopleInCity();
  }, []);

  const loadRecommendations = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Get recommendation IDs
      console.log('[RECOMMENDATIONS] Fetching recommendations...');
      const response = await recommendationsAPI.getRecommendations();
      console.log('[RECOMMENDATIONS] API Response:', response);
      
      const userIds = response?.users || [];
      console.log('[RECOMMENDATIONS] User IDs received:', userIds);
      
      if (!userIds || userIds.length === 0) {
        console.log('[RECOMMENDATIONS] No user IDs found in response');
        setRecommendations([]);
        setLoading(false);
        return;
      }
      
      console.log(`[RECOMMENDATIONS] Loading data for ${userIds.length} users...`);

      // Fetch user data for each recommendation
      const userPromises = userIds.map(async (userId) => {
        try {
          const [userData, userProfile, userBio] = await Promise.all([
            usersAPI.getUser(userId),
            usersAPI.getUserProfile(userId).catch(() => null),
            usersAPI.getUserBio(userId).catch(() => null),
          ]);

          // Convert avatar URL to full URL if it's relative
          let avatarUrl = userData.avatar_url || '';
          if (avatarUrl && !avatarUrl.startsWith('http')) {
            avatarUrl = `${BACKEND_URL}${avatarUrl}`;
          }
          
          // Also check profile avatar_url
          if (!avatarUrl && userProfile?.avatar_url) {
            avatarUrl = userProfile.avatar_url;
            if (!avatarUrl.startsWith('http')) {
              avatarUrl = `${BACKEND_URL}${avatarUrl}`;
            }
          }

          // Get full name from profile if available
          let fullName = userData.name || `User ${userId}`;
          if (userProfile) {
            const profileName = `${userProfile.first_name || ''} ${userProfile.last_name || ''}`.trim();
            if (profileName) {
              fullName = profileName;
            }
          }
          
          const recUser: RecommendationUser = {
            id: userId,
            name: fullName,
            avatar_url: avatarUrl,
          };
          if (userBio) recUser.bio = userBio;
          if (userProfile) {
            // Also fix avatar_url in profile if needed
            if (userProfile.avatar_url && !userProfile.avatar_url.startsWith('http')) {
              userProfile.avatar_url = `${BACKEND_URL}${userProfile.avatar_url}`;
            }
            recUser.profile = userProfile;
          }
          return recUser;
        } catch (err) {
          console.error(`Error loading user ${userId}:`, err);
          return null;
        }
      });

      const loadedUsers: RecommendationUser[] = (await Promise.all(userPromises))
        .filter((u): u is RecommendationUser => u !== null && u !== undefined);

      console.log(`[RECOMMENDATIONS] Successfully loaded ${loadedUsers.length} recommendations`);
      setRecommendations(loadedUsers);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to load recommendations';
      setError(errorMessage);
      console.error('[RECOMMENDATIONS] Error loading recommendations:', err);
      console.error('[RECOMMENDATIONS] Error details:', {
        status: err.response?.status,
        statusText: err.response?.statusText,
        data: err.response?.data,
        message: err.message,
        url: err.config?.url,
        method: err.config?.method
      });
      
      // Check if it's a 404 or profile not complete error
      if (err.response?.status === 404) {
        setError('Profile not found. Please complete your profile first.');
      } else if (err.response?.status === 403) {
        setError('Please complete your profile to see recommendations.');
      }
    } finally {
      setLoading(false);
    }
  };

  const loadPeopleInCity = async () => {
    try {
      setLoadingCity(true);
      
      // Get current user's profile to find their location
      const currentProfile = await profileAPI.getProfile().catch(() => null);
      
      if (currentProfile?.location) {
        setCurrentUserLocation(currentProfile.location);
        
        // Get recommendations (these are already filtered by location/city)
        const response = await recommendationsAPI.getRecommendations();
        const userIds = response?.users || [];
        
        if (userIds.length > 0) {
          // Fetch user data for each recommendation
          const userPromises = userIds.map(async (userId) => {
            try {
              const [userData, userProfile] = await Promise.all([
                usersAPI.getUser(userId),
                usersAPI.getUserProfile(userId).catch(() => null),
              ]);

              let avatarUrl = userData.avatar_url || '';
              if (avatarUrl && !avatarUrl.startsWith('http')) {
                avatarUrl = `${BACKEND_URL}${avatarUrl}`;
              }
              
              if (!avatarUrl && userProfile?.avatar_url) {
                avatarUrl = userProfile.avatar_url;
                if (!avatarUrl.startsWith('http')) {
                  avatarUrl = `${BACKEND_URL}${avatarUrl}`;
                }
              }

              let fullName = userData.name || `User ${userId}`;
              if (userProfile) {
                const profileName = `${userProfile.first_name || ''} ${userProfile.last_name || ''}`.trim();
                if (profileName) {
                  fullName = profileName;
                }
              }
              
              return {
                id: userId,
                name: fullName,
                avatar_url: avatarUrl,
                profile: userProfile || undefined,
              };
            } catch (err) {
              console.error(`Error loading user ${userId}:`, err);
              return null;
            }
          });

          const loadedUsers: RecommendationUser[] = (await Promise.all(userPromises))
            .filter((u): u is RecommendationUser => u !== null && u !== undefined);
          
          setPeopleInCity(loadedUsers);
        } else {
          setPeopleInCity([]);
        }
      } else {
        setPeopleInCity([]);
      }
    } catch (err: any) {
      console.error('[RECOMMENDATIONS] Error loading people in city:', err);
      setPeopleInCity([]);
    } finally {
      setLoadingCity(false);
    }
  };

  const handleConnect = async (userId: number) => {
    try {
      setConnecting(userId);
      await connectionsAPI.sendConnectionRequest(userId);
      
      // Remove from both lists
      setRecommendations(prev => prev.filter(u => u.id !== userId));
      setPeopleInCity(prev => prev.filter(u => u.id !== userId));
      
      // Refresh recommendations to potentially show new ones
      setTimeout(() => {
        loadRecommendations();
      }, 500);
      
      // Navigate to connections to see pending request
      // navigate('/connections');
    } catch (err: any) {
      console.error('Error connecting:', err);
      const errorMsg = err.response?.data?.error || 'Failed to send connection request';
      setError(errorMsg);
      setTimeout(() => setError(''), 3000);
    } finally {
      setConnecting(null);
    }
  };

  const handleDismiss = async (userId: number) => {
    try {
      setDismissing(userId);
      await recommendationsAPI.dismissRecommendation(userId);
      setRecommendations(prev => prev.filter(u => u.id !== userId));
      
      // Refresh recommendations to potentially show new ones
      setTimeout(() => {
        loadRecommendations();
      }, 500);
    } catch (err: any) {
      console.error('Error dismissing:', err);
    } finally {
      setDismissing(null);
    }
  };

  const handleViewProfile = (userId: number) => {
    navigate(`/users/${userId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-warm-white">
        <div className="text-center">
          <div className="text-xl font-semibold mb-2">Loading recommendations...</div>
          <div className="text-gray-600">Finding your perfect matches</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-warm-white">
        <div className="card" style={{ maxWidth: '500px' }}>
          <div className="error-message">{error}</div>
          <Button onClick={loadRecommendations} variant="primary" className="w-full mt-4">
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)' }}>
      <Header />

      <main className="container" style={{ paddingTop: '40px', paddingBottom: '40px' }}>
        {/* People in Your City Section */}
        {currentUserLocation && (
          <div className="card mb-8">
            <div className="card-header">
              <h2 className="card-title">People in {currentUserLocation.split(',')[0]}</h2>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {loadingCity ? (
                  <div className="badge badge-secondary">Loading...</div>
                ) : (
                  <div className="badge badge-primary">{peopleInCity.length} people</div>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    loadPeopleInCity();
                    loadRecommendations();
                  }}
                  disabled={loadingCity || loading}
                >
                  🔄 Refresh
                </Button>
              </div>
            </div>
            <div className="card-body">
              {loadingCity ? (
                <div className="text-center py-8">
                  <div className="text-gray-600">Loading people in your city...</div>
                </div>
              ) : peopleInCity.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-4xl mb-4">🏙️</div>
                  <p className="text-gray-600 mb-2">No people found in {currentUserLocation.split(',')[0]}</p>
                  <p className="text-sm text-gray-500">These are filtered by compatibility - complete your profile to see more matches!</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {peopleInCity.map((person) => (
                    <div key={person.id} className="card hover:shadow-lg transition-all">
                      <div className="card-body text-center">
                        <div style={{ position: 'relative', display: 'inline-block', marginBottom: '16px' }}>
                          <div className="avatar mx-auto" style={{ width: '80px', height: '80px', fontSize: '2rem' }}>
                            {person.avatar_url ? (
                              <img src={person.avatar_url} alt={person.name} />
                            ) : (
                              person.name.charAt(0).toUpperCase()
                            )}
                          </div>
                        </div>
                        <h3 className="card-title mb-2">{person.name}</h3>
                        {person.profile?.location && (
                          <p className="text-sm text-gray-600 mb-3">📍 {person.profile.location}</p>
                        )}
                        {person.profile?.bio && (
                          <p className="text-sm text-gray-700 mb-4 line-clamp-3">{person.profile.bio}</p>
                        )}
                        <div className="flex gap-2 justify-center">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleConnect(person.id)}
                            loading={connecting === person.id}
                            disabled={connecting === person.id || dismissing === person.id}
                          >
                            Connect
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewProfile(person.id)}
                          >
                            View
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Recommendations Section */}
        <div className="card mb-8">
<<<<<<< HEAD
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <h2 className="card-title">Discover People</h2>
              <div className="badge badge-primary">{recommendations.length} matches</div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadRecommendations}
              disabled={loading}
            >
              🔄 Refresh
            </Button>
=======
          <div className="card-header">
            <h2 className="card-title">Top Recommendations</h2>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <div className="badge badge-primary">{recommendations.length} matches</div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  loadRecommendations();
                  loadPeopleInCity();
                }}
                disabled={loading || loadingCity}
              >
                🔄 Refresh
              </Button>
            </div>
>>>>>>> 5e9a977 (Fix message visibility issues and remove debug displays)
          </div>
          <div className="card-body">
            {recommendations.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-4">🎯</div>
                <h3 className="text-xl font-semibold mb-2">No recommendations available</h3>
                <p className="text-gray-600 mb-4">
                  {error 
                    ? error 
                    : 'Complete your profile to get better recommendations, or check back later!'}
                </p>
                {!error && (
                  <div className="max-w-2xl mx-auto text-left">
                    <p className="text-sm text-gray-600 mb-3">
                      <strong>Why no recommendations?</strong> Users are matched based on:
                    </p>
                    <ul className="text-sm text-gray-600 space-y-2 mb-4">
                      <li>• <strong>Location (30%):</strong> Must be in the same city</li>
                      <li>• <strong>Interests (25%):</strong> Common hobbies and preferences</li>
                      <li>• <strong>Music (15%):</strong> Similar music taste</li>
                      <li>• <strong>Food (15%):</strong> Similar food preferences</li>
                      <li>• <strong>Activities (15%):</strong> Common activities</li>
                    </ul>
                    <p className="text-sm text-gray-500 mb-4">
                      Users need a <strong>minimum score of 30 points</strong> to appear as recommendations.
                      Make sure your profile is complete with at least 5 biographical data points!
                    </p>
                    <Button onClick={loadRecommendations} variant="outline" size="sm">
                      Refresh Recommendations
                    </Button>
                  </div>
                )}
                {error && (
                  <div className="mt-4">
                    <Button onClick={loadRecommendations} variant="primary">
                      Try Again
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recommendations.map((rec) => (
                  <div key={rec.id} className="card hover:shadow-lg transition-all">
                    <div className="card-body text-center">
                      <div style={{ position: 'relative', display: 'inline-block', marginBottom: '16px' }}>
                        <div className="avatar mx-auto" style={{ width: '80px', height: '80px', fontSize: '2rem' }}>
                          {rec.avatar_url ? (
                            <img src={rec.avatar_url} alt={rec.name} />
                          ) : (
                            rec.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        {/* Online indicator */}
                        <span style={{
                          position: 'absolute',
                          bottom: '4px',
                          right: '4px',
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--secondary-mint)',
                          border: '3px solid white',
                          display: 'inline-block'
                        }}></span>
                      </div>
                      <h3 className="card-title mb-2">{rec.name}</h3>
                      {rec.profile?.location && (
                        <p className="text-sm text-gray-600 mb-3">📍 {rec.profile.location}</p>
                      )}
                      {rec.profile?.bio && (
                        <p className="text-sm text-gray-700 mb-4 line-clamp-3">{rec.profile.bio}</p>
                      )}
                      <div className="flex gap-2 justify-center">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleConnect(rec.id)}
                          loading={connecting === rec.id}
                          disabled={connecting === rec.id || dismissing === rec.id}
                        >
                          Connect
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleViewProfile(rec.id)}
                        >
                          View
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDismiss(rec.id)}
                          loading={dismissing === rec.id}
                          disabled={connecting === rec.id || dismissing === rec.id}
                        >
                          Dismiss
                        </Button>
                      </div>
                    </div>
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

export default Recommendations;

