import axios, { AxiosInstance } from 'axios';
import { 
  User, 
  Profile, 
  Bio, 
  AuthResponse, 
  LoginRequest, 
  RegisterRequest,
  ProfileUpdateRequest,
  Message,
  LocationRequest,
  ConnectionRequest,
  NotificationCounts
} from '../types';

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: '/api',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add token to requests
    this.api.interceptors.request.use((config) => {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // Handle 401 errors (but not on login/register endpoints)
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        // Log 404 errors for debugging
        if (error.response?.status === 404) {
          console.warn(`[API] 404 Not Found: ${error.config?.method?.toUpperCase()} ${error.config?.url}`);
        }
        
        if (error.response?.status === 401) {
          const url = error.config?.url || '';
          // Don't redirect on login/register failures
          if (!url.includes('/login') && !url.includes('/register')) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            // Only redirect if not already on login page
            if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
              window.location.href = '/login';
            }
          }
        }
        return Promise.reject(error);
      }
    );
  }

  // Auth endpoints
  async register(data: RegisterRequest): Promise<AuthResponse> {
    const response = await this.api.post('/register', data);
    const { token, user_id } = response.data;
    localStorage.setItem('token', token);
    
    // Fetch user details
    const userResponse = await this.api.get('/me');
    localStorage.setItem('user', JSON.stringify(userResponse.data));
    
    return { token, user_id };
  }

  async login(data: LoginRequest): Promise<AuthResponse> {
    try {
      const response = await this.api.post('/login', data);
      const { token, user_id } = response.data;
      
      if (!token || !user_id) {
        throw new Error('Invalid response from server');
      }
      
      localStorage.setItem('token', token);
      
      // Fetch user details
      try {
        const userResponse = await this.api.get('/me');
        localStorage.setItem('user', JSON.stringify(userResponse.data));
      } catch (userErr: any) {
        console.warn('Could not fetch user details:', userErr);
        // Still allow login even if /me fails
      }
      
      return { token, user_id };
    } catch (error: any) {
      console.error('Login API error:', error);
      if (error.response) {
        // Server responded with error
        throw error;
      } else if (error.request) {
        // Request made but no response
        throw new Error('Network error. Please check if the backend is running.');
      } else {
        // Something else happened
        throw new Error('Login failed. Please try again.');
      }
    }
  }

  async logout(): Promise<void> {
    await this.api.post('/logout');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  // NEW: Check if profile is complete
  async isProfileComplete(): Promise<{ is_complete: boolean }> {
    const response = await this.api.get('/me/profile/complete');
    return response.data;
  }

  // User endpoints
  async getMe(): Promise<User> {
    const response = await this.api.get('/me');
    return response.data;
  }

  async getUser(id: string): Promise<User> {
    try {
      const response = await this.api.get(`/users/${id}`);
      return response.data;
    } catch (error: any) {
      console.error(`[API] Error fetching user ${id}:`, error.response?.status, error.response?.data);
      throw error;
    }
  }

  async getUserProfile(id: string): Promise<Profile> {
    try {
      const response = await this.api.get(`/users/${id}/profile`);
      return response.data;
    } catch (error: any) {
      console.error(`[API] Error fetching profile for user ${id}:`, error.response?.status, error.response?.data);
      throw error;
    }
  }

  async getUserBio(id: string): Promise<Bio> {
    try {
      const response = await this.api.get(`/users/${id}/bio`);
      return response.data;
    } catch (error: any) {
      // Bio might not be available (404) or user might not have permission
      if (error.response?.status === 404) {
        console.warn(`[API] Bio not found for user ${id}`);
        throw error;
      }
      console.error(`[API] Error fetching bio for user ${id}:`, error.response?.status, error.response?.data);
      throw error;
    }
  }

  async getMyProfile(): Promise<Profile> {
    try {
      const response = await this.api.get('/me/profile');
      return response.data;
    } catch (error: any) {
      // If 404, profile doesn't exist yet - return null instead of throwing
      if (error.response?.status === 404) {
        console.warn('[API] Profile not found (404)');
        return null as any; // Return null so caller can handle it
      }
      console.error('[API] Error fetching my profile:', error.response?.status, error.response?.data);
      throw error;
    }
  }

  async getMyBio(): Promise<Bio> {
    try {
      const response = await this.api.get('/me/bio');
      return response.data;
    } catch (error: any) {
      // If 404, user doesn't have bio yet - return empty bio
      if (error.response?.status === 404) {
        console.warn('[API] Bio not found (404), returning empty bio');
        return {
          id: '',
          interests: [],
          hobbies: [],
          music_genres: [],
          food_types: [],
          looking_for: [],
        };
      }
      console.error('[API] Error fetching my bio:', error.response?.status, error.response?.data);
      throw error;
    }
  }

  async updateProfile(data: ProfileUpdateRequest): Promise<void> {
    await this.api.put('/profile', data);
  }

  async updateLocation(data: LocationRequest): Promise<void> {
    await this.api.put('/profile/location', data);
  }

  // NEW: Set location from city list
  async setLocationFromList(cityName: string): Promise<void> {
    await this.api.post('/profile/location/list', { city_name: cityName });
  }

  // NEW: Get user's current location
  async getMyLocation(): Promise<{ city_name?: string; latitude?: number; longitude?: number }> {
    const response = await this.api.get('/me/location');
    return response.data;
  }

  async uploadProfilePicture(file: File): Promise<{ profile_picture: string }> {
    const formData = new FormData();
    formData.append('picture', file);
    const response = await this.api.post('/profile/picture', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  async deleteProfilePicture(): Promise<void> {
    await this.api.delete('/profile/picture');
  }

  // Recommendations
  async getRecommendations(params?: { latitude?: number; longitude?: number; max_radius_km?: number }): Promise<string[]> {
    const config = params ? { params } : {};
    const response = await this.api.get('/recommendations', config);
    return response.data.ids || [];
  }

  async dismissRecommendation(userId: string): Promise<void> {
    await this.api.post(`/recommendations/${userId}/dismiss`);
  }

  // Connections
  async getConnections(): Promise<string[]> {
    const response = await this.api.get('/connections');
    return response.data.ids || [];
  }

  async requestConnection(userId: string): Promise<void> {
    await this.api.post(`/connections/request/${userId}`);
  }

  // NEW: Get sent connection requests
  async getSentConnectionRequests(): Promise<ConnectionRequest[]> {
    const response = await this.api.get('/connections/requests/sent');
    return response.data;
  }

  // NEW: Cancel sent connection request
  async cancelConnectionRequest(userId: string): Promise<void> {
    await this.api.delete(`/connections/request/${userId}/cancel`);
  }

  async acceptConnection(userId: string): Promise<void> {
    await this.api.post(`/connections/accept/${userId}`);
  }

  async rejectConnection(userId: string): Promise<void> {
    await this.api.post(`/connections/reject/${userId}`);
  }

  async disconnect(userId: string): Promise<void> {
    await this.api.delete(`/connections/disconnect/${userId}`);
  }

  async getConnectionRequests(): Promise<ConnectionRequest[]> {
    const response = await this.api.get('/connections/requests');
    return response.data;
  }

  // Messages - return messages in chronological order (oldest first)
  async getMessages(userId: string, page: number = 1, limit: number = 50): Promise<Message[]> {
    const response = await this.api.get(`/chats/${userId}/messages`, {
      params: { page, limit },
    });
    return response.data.messages || [];
  }

  async sendMessage(userId: string, content: string): Promise<Message> {
    const response = await this.api.post(`/chats/${userId}/messages`, { content });
    return response.data;
  }

  async markMessagesAsRead(senderId: string): Promise<void> {
    await this.api.put(`/chats/${senderId}/messages/read`);
  }

  async getChats(): Promise<any[]> {
    try {
      const response = await this.api.get('/chats');
      return response.data.chats || [];
    } catch (error: any) {
      console.error('[API] Error fetching chats:', error.response?.status, error.response?.data);
      throw error;
    }
  }

  // Online Status
  async getUserOnlineStatus(userId: string): Promise<{ user_id: string; is_online: boolean }> {
    const response = await this.api.get(`/users/${userId}/online`);
    return response.data;
  }

  // NEW: Get available cities for location selection
  async getCities(): Promise<{ cities: Array<{ name: string; latitude: number; longitude: number }> }> {
    const response = await this.api.get('/locations');
    return response.data;
  }

  // NEW: Get notification counts for dashboard
  async getNotificationCounts(): Promise<NotificationCounts> {
    try {
      // Load unread messages count
      const chats = await this.getChats();
      const unreadMessages = chats.reduce((total, chat) => total + (chat.unread_count || 0), 0);
      
      // Load pending connection requests count
      const pendingRequests = await this.getConnectionRequests();
      
      return {
        unreadMessages,
        pendingRequests: pendingRequests.length,
      };
    } catch (error) {
      console.error('[API] Error loading notification counts:', error);
      // Return default values on error
      return {
        unreadMessages: 0,
        pendingRequests: 0,
      };
    }
  }

  // Debug method to check API connectivity
  async checkConnection(): Promise<boolean> {
    try {
      await this.api.get('/me');
      return true;
    } catch (error) {
      console.error('API connection check failed:', error);
      return false;
    }
  }

  // Utility method to get full user data (user + profile + bio)
  async getFullUserData(userId: string): Promise<{ user: User; profile: Profile; bio: Bio }> {
    try {
      const [user, profile, bio] = await Promise.all([
        this.getUser(userId),
        this.getUserProfile(userId),
        this.getUserBio(userId).catch(() => null),
      ]);
      
      return {
        user,
        profile,
        bio: bio || {
          id: userId,
          interests: [],
          hobbies: [],
          music_genres: [],
          food_types: [],
          looking_for: [],
        },
      };
    } catch (error) {
      console.error(`[API] Error fetching full user data for ${userId}:`, error);
      throw error;
    }
  }

  // Check if users are connected
  async checkConnectionStatus(userId: string): Promise<boolean> {
    try {
      const connections = await this.getConnections();
      return connections.includes(userId);
    } catch (error) {
      console.error(`[API] Error checking connection status with ${userId}:`, error);
      return false;
    }
  }
}

export const api = new ApiService();