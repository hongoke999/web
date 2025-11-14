import axios from 'axios';
import { RegisterRequest, LoginRequest, AuthResponse, User } from '../types/auth';

// Backend URL - consistent across the app
// In development, this is used for static file URLs (avatars, etc.)
// API calls use relative URLs to leverage Vite proxy
export const BACKEND_URL = 'http://localhost:8080';

// Use relative URLs to leverage Vite proxy during development
// In production, this would be the actual backend URL
// Vite sets import.meta.env.MODE - 'development' means use proxy
const API_BASE_URL = (import.meta as any).env?.MODE === 'development' ? '' : BACKEND_URL;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000, // 10 second timeout
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token expiration
api.interceptors.response.use(
  (response) => {
    // Log successful bio requests for debugging
    if (response.config.url?.includes('/api/me/bio')) {
      console.log('[API Interceptor] Bio request successful:', response.status);
    }
    return response;
  },
  (error) => {
    // Don't redirect on 401 for bio endpoint - let the component handle it
    if (error.response?.status === 401) {
      const isBioRequest = error.config?.url?.includes('/api/me/bio');
      if (!isBioRequest) {
        // Only redirect if not already on login/register pages and not a bio request
        const currentPath = window.location.pathname;
        if (currentPath !== '/login' && currentPath !== '/register' && currentPath !== '/') {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          window.location.href = '/';
        }
      } else {
        console.log('[API Interceptor] Bio request returned 401 - user may not be authenticated or bio may not exist');
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: async (data: RegisterRequest): Promise<AuthResponse> => {
    const response = await api.post('/api/register', data);
    const { token, user_id } = response.data;
    
    // Temporarily set token for the /api/me request
    const tempToken = localStorage.getItem('token');
    localStorage.setItem('token', token);
    
    try {
      // Fetch user data after registration
      const userResponse = await api.get('/api/me');
      
      return {
        token,
        user: {
          id: user_id || userResponse.data.id,
          email: data.email,
          name: userResponse.data.username,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
      };
    } finally {
      // Restore previous token if request failed
      if (tempToken) {
        localStorage.setItem('token', tempToken);
      } else {
        localStorage.removeItem('token');
      }
    }
  },

  login: async (data: LoginRequest): Promise<AuthResponse> => {
    const response = await api.post('/api/login', data);
    const { token, user_id } = response.data;
    
    // Temporarily set token for the /api/me request
    const tempToken = localStorage.getItem('token');
    localStorage.setItem('token', token);
    
    try {
      // Fetch user data after login
      const userResponse = await api.get('/api/me');
      
      return {
        token,
        user: {
          id: user_id || userResponse.data.id,
          email: data.email,
          name: userResponse.data.username,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
      };
    } finally {
      // Restore previous token if request failed
      if (tempToken) {
        localStorage.setItem('token', tempToken);
      } else {
        localStorage.removeItem('token');
      }
    }
  },

  logout: async (): Promise<void> => {
    await api.post('/api/logout');
  },
};

export const userAPI = {
  getCurrentUser: async (): Promise<User> => {
    const response = await api.get('/api/protected');
    return response.data;
  },
};

export interface ProfileRequest {
  username: string;
  first_name?: string | null;
  last_name?: string | null;
  about_me?: string | null;
  interests?: string[];
  hobbies?: string[];
  music_genres?: string[];
  food_types?: string[];
  looking_for?: string[];
  latitude?: number | null;
  longitude?: number | null;
  max_radius_km?: number;
}

export interface ProfileResponse {
  user_id: number;
  first_name: string;
  last_name: string;
  bio: string;
  location: string;
  preferred_distance?: string;
  interests: string;
  music: string;
  food: string;
  activities: string;
  looking_for: string;
  avatar_url: string;
  latitude?: number | null;
  longitude?: number | null;
  created_at: string;
  updated_at: string;
}

export const profileAPI = {
  getProfile: async (): Promise<ProfileResponse> => {
    const response = await api.get('/api/me/profile');
    return response.data;
  },

  getBio: async (): Promise<any> => {
    try {
      console.log('[API] Fetching bio from /api/me/bio');
      const token = localStorage.getItem('token');
      console.log('[API] Token exists:', !!token);
      
      const response = await api.get('/api/me/bio');
      console.log('[API] Bio response received:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('[API] Error fetching bio:', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message,
        url: error.config?.url
      });
      throw error;
    }
  },

  createOrUpdateProfile: async (data: ProfileRequest): Promise<ProfileResponse> => {
    const response = await api.put('/api/profile', data);
    return response.data;
  },

  uploadAvatar: async (file: File): Promise<{ url: string }> => {
    const formData = new FormData();
    formData.append('picture', file);
    const response = await api.post('/api/profile/picture', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
};

// User API
export interface UserResponse {
  id: number;
  name?: string;
  avatar_url?: string;
}

export interface UserBioResponse {
  id: number;
  interests: string;
  music: string;
  food: string;
  activities: string;
  looking_for: string;
  location: string;
}

export const usersAPI = {
  getUser: async (id: string | number): Promise<UserResponse> => {
    const response = await api.get(`/api/users/${id}`);
    return response.data;
  },

  getUserProfile: async (id: string | number): Promise<ProfileResponse> => {
    const response = await api.get(`/api/users/${id}/profile`);
    return response.data;
  },

  getUserBio: async (id: string | number): Promise<UserBioResponse> => {
    const response = await api.get(`/api/users/${id}/bio`);
    return response.data;
  },
};

// Recommendations API
export interface RecommendationResponse {
  ids: string[]; // Backend returns {ids: []string}
}

export const recommendationsAPI = {
  getRecommendations: async (): Promise<RecommendationResponse> => {
    const response = await api.get('/api/recommendations');
    return response.data;
  },

  dismissRecommendation: async (userId: string | number): Promise<void> => {
    await api.post(`/api/recommendations/${userId}/dismiss`);
  },
};

// Connections API
export interface ConnectionResponse {
  id: number;
  user_id: number;
  target_user_id: number;
  status: string;
  created_at: string;
}

export interface ConnectionRequestPayload {
  target_user_id: number;
}

export const connectionsAPI = {
  getConnections: async (): Promise<string[]> => {
    // Backend returns {ids: [user_id1, user_id2, ...]}
    const response = await api.get('/api/connections');
    return response.data.ids || [];
  },

  getConnectionRequests: async (): Promise<{
    incoming: string[];
    outgoing: string[];
    incomingMap?: Map<string, string>; // Map of user_id -> connection_id
  }> => {
    // Backend returns array of {requester_id, created_at}
    const response = await api.get('/api/connections/requests');
    const connectionRequests = response.data || [];
    
    // Extract user IDs (backend returns requester_id as string UUID)
    const incomingUserIds: string[] = [];
    const incomingMap = new Map<string, string>();
    
    connectionRequests.forEach((req: { requester_id: string; created_at: string }) => {
      incomingUserIds.push(req.requester_id);
      // No connection_id in response, so we'll use requester_id as key
      incomingMap.set(req.requester_id, req.requester_id);
    });
    
    return {
      incoming: incomingUserIds,
      outgoing: [], // Backend doesn't provide outgoing
      incomingMap: incomingMap,
    };
  },

  sendConnectionRequest: async (targetUserId: string | number): Promise<{ connection_id?: number }> => {
    // Backend uses /api/connections/request/{id} with target user ID in URL
    const response = await api.post(`/api/connections/request/${targetUserId}`);
    return {
      connection_id: response.data.connection?.id || undefined
    };
  },

  // Note: Backend expects requester ID (user ID) for accept/decline, not connection ID
  acceptConnection: async (requesterId: string | number): Promise<void> => {
    await api.post(`/api/connections/accept/${requesterId}`);
  },

  declineConnection: async (requesterId: string | number): Promise<void> => {
    await api.post(`/api/connections/reject/${requesterId}`);
  },

  disconnectUser: async (userId: string | number): Promise<void> => {
    // Backend disconnect endpoint accepts user ID (not connection ID)
    await api.delete(`/api/connections/disconnect/${userId}`);
  },
};

// Messages/Chat API
export interface MessageResponse {
  id: number;
  sender_id: number;
  receiver_id: number;
  content: string;
  read: boolean;
  read_at?: string | null;  // Backend uses *string (nullable)
  created_at: string;
  updated_at: string;  // Backend includes updated_at
}

export interface ChatListResponse {
  user_id: string | number;
  other_user_id: string | number;
  last_message_id?: number;
  last_message_at?: string;
  unread_count: number;
  is_online?: boolean; // Online status from WebSocket
}

export interface SendMessageRequest {
  receiver_id: string | number;
  content: string;
}

export const messagesAPI = {
  getChats: async (): Promise<ChatListResponse[]> => {
    // Backend uses /api/chats
    const response = await api.get('/api/chats');
    return response.data || [];
  },

  getMessages: async (otherUserId: string | number, page: number = 1, limit: number = 50): Promise<{
    messages: MessageResponse[];
    total: number;
    page: number;
    limit: number;
  }> => {
    // Backend uses /api/chats/{id}/messages
    const response = await api.get(`/api/chats/${otherUserId}/messages?page=${page}&limit=${limit}`);
    console.log('[API] getMessages response:', {
      dataType: Array.isArray(response.data) ? 'array' : typeof response.data,
      dataLength: Array.isArray(response.data) ? response.data.length : 'not array',
      data: response.data
    });
    
    // Backend returns {messages: [...]} object
    if (response.data && response.data.messages) {
      return {
        messages: response.data.messages,
        total: response.data.total || response.data.messages.length,
        page: response.data.page || page,
        limit: response.data.limit || limit
      };
    }
    // Fallback if array is returned directly
    if (Array.isArray(response.data)) {
      return {
        messages: response.data,
        total: response.data.length,
        page: page,
        limit: limit
      };
    }
    // If it's already an object, return as-is
    return response.data;
  },

  sendMessage: async (_data: SendMessageRequest): Promise<MessageResponse> => {
    // Messages are sent via WebSocket, but this endpoint exists for fallback
    // Backend doesn't have a REST endpoint for sending messages (WebSocket only)
    throw new Error('Messages should be sent via WebSocket. Use useWebSocket hook.');
  },

  markAsRead: async (otherUserId: string | number): Promise<void> => {
    // Backend uses /api/chats/{id}/read
    await api.post(`/api/chats/${otherUserId}/read`);
  },

  sendTyping: async (_otherUserId: string | number, _isTyping: boolean): Promise<void> => {
    // Typing indicators are sent via WebSocket, not REST
    throw new Error('Typing indicators should be sent via WebSocket. Use useWebSocket hook.');
  },
};

export { api };
export default api;