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
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Only redirect if not already on login/register pages
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register' && currentPath !== '/') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: async (data: RegisterRequest): Promise<AuthResponse> => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },

  login: async (data: LoginRequest): Promise<AuthResponse> => {
    const response = await api.post('/auth/login', data);
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },
};

export const userAPI = {
  getCurrentUser: async (): Promise<User> => {
    const response = await api.get('/api/protected');
    return response.data;
  },
};

export interface ProfileRequest {
  first_name: string;
  last_name: string;
  bio?: string;
  location: string;
  interests?: string;
  music?: string;
  food?: string;
  activities?: string;
  looking_for?: string;
  avatar_url?: string;
}

export interface ProfileResponse {
  user_id: number;
  first_name: string;
  last_name: string;
  bio: string;
  location: string;
  interests: string;
  music: string;
  food: string;
  activities: string;
  looking_for: string;
  avatar_url: string;
  created_at: string;
  updated_at: string;
}

export const profileAPI = {
  getProfile: async (): Promise<ProfileResponse> => {
    const response = await api.get('/api/me/profile');
    return response.data;
  },

  createOrUpdateProfile: async (data: ProfileRequest): Promise<ProfileResponse> => {
    const response = await api.put('/api/me/profile', data);
    return response.data;
  },

  uploadAvatar: async (file: File): Promise<{ url: string }> => {
    const formData = new FormData();
    formData.append('avatar', file);
    const response = await api.post('/api/me/avatar', formData, {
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
  getUser: async (id: number): Promise<UserResponse> => {
    const response = await api.get(`/api/users/${id}`);
    return response.data;
  },

  getUserProfile: async (id: number): Promise<ProfileResponse> => {
    const response = await api.get(`/api/users/${id}/profile`);
    return response.data;
  },

  getUserBio: async (id: number): Promise<UserBioResponse> => {
    const response = await api.get(`/api/users/${id}/bio`);
    return response.data;
  },
};

// Recommendations API
export interface RecommendationResponse {
  users: number[];
}

export const recommendationsAPI = {
  getRecommendations: async (): Promise<RecommendationResponse> => {
    const response = await api.get('/api/recommendations');
    return response.data;
  },

  dismissRecommendation: async (userId: number): Promise<void> => {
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
  getConnections: async (): Promise<number[]> => {
    // Backend returns {connections: [user_id1, user_id2, ...]}
    const response = await api.get('/api/connections');
    return response.data.connections || [];
  },

  getConnectionRequests: async (): Promise<{
    incoming: number[];
    outgoing: number[];
    incomingMap?: Map<number, number>; // Map of user_id -> connection_id (if available)
  }> => {
    // Backend returns {connections: [user_id1, user_id2, ...]} for incoming only
    // We'll need to fetch outgoing separately or handle it differently
    const response = await api.get('/api/connections/requests');
    return {
      incoming: response.data.connections || [],
      outgoing: [] // Backend doesn't provide outgoing, will need to handle differently
      // Note: Backend doesn't return connection IDs, so we can't map user_id -> connection_id
    };
  },

  sendConnectionRequest: async (targetUserId: number): Promise<{ connection_id?: number }> => {
    // Backend returns connection object with ID when sending request
    // This is useful for tracking outgoing requests
    const response = await api.post('/api/connections/request', { target_user_id: targetUserId });
    return {
      connection_id: response.data.connection?.id || undefined
    };
  },

  // Helper function to get connection ID from user ID for pending requests
  // Since backend doesn't return connection IDs, we need to query the connection
  // by making a request that finds the connection between current user and other user
  // Note: This is a workaround - ideally backend should return connection IDs
  getConnectionIdByUserId: async (otherUserId: number, currentUserId: number): Promise<number | null> => {
    try {
      // Unfortunately, we can't query for connection ID directly from frontend
      // The backend would need to provide an endpoint or return connection IDs
      // For now, we'll return null and the accept/decline will fail
      // This is a known limitation that requires backend changes
      console.warn('Cannot get connection ID from user ID - backend limitation');
      return null;
    } catch (err) {
      console.error('Error getting connection ID:', err);
      return null;
    }
  },

  // Note: Backend expects connection ID, but we often only have user ID
  // This is a limitation that may need backend partner to fix
  acceptConnection: async (connectionIdOrUserId: number, otherUserId?: number): Promise<void> => {
    // Backend expects connection ID, but we may only have user ID
    // If we have otherUserId, we can try to find the connection ID
    // For now, we'll try with the provided value - if it's a user ID, backend will reject
    // TODO: Backend should be updated to either:
    // 1. Return connection IDs along with user IDs in /api/connections/requests
    // 2. Accept user IDs instead of connection IDs for accept/decline
    await api.post(`/api/connections/${connectionIdOrUserId}/accept`);
  },

  declineConnection: async (connectionIdOrUserId: number, otherUserId?: number): Promise<void> => {
    // Backend expects connection ID, but we may only have user ID
    // If we have otherUserId, we can try to find the connection ID
    // For now, we'll try with the provided value - if it's a user ID, backend will reject
    // TODO: Backend should be updated to either:
    // 1. Return connection IDs along with user IDs in /api/connections/requests
    // 2. Accept user IDs instead of connection IDs for accept/decline
    await api.post(`/api/connections/${connectionIdOrUserId}/decline`);
  },

  disconnectUser: async (userId: number): Promise<void> => {
    // Backend disconnect endpoint accepts user ID (not connection ID)
    await api.delete(`/api/connections/${userId}`);
  },
};

// Messages/Chat API
export interface MessageResponse {
  id: number;
  sender_id: number;
  receiver_id: number;
  content: string;
  read: boolean;
  read_at?: string;
  created_at: string;
}

export interface ChatListResponse {
  user_id: number;
  other_user_id: number;
  last_message_id?: number;
  last_message_at?: string;
  unread_count: number;
}

export interface SendMessageRequest {
  receiver_id: number;
  content: string;
}

export const messagesAPI = {
  getChats: async (): Promise<ChatListResponse[]> => {
    const response = await api.get('/api/messages/chats');
    return response.data;
  },

  getMessages: async (otherUserId: number, page: number = 1, limit: number = 50): Promise<{
    messages: MessageResponse[];
    total: number;
    page: number;
    limit: number;
  }> => {
    const response = await api.get(`/api/messages/${otherUserId}?page=${page}&limit=${limit}`);
    return response.data;
  },

  sendMessage: async (data: SendMessageRequest): Promise<MessageResponse> => {
    const response = await api.post('/api/messages', data);
    return response.data;
  },

  markAsRead: async (messageId: number): Promise<void> => {
    await api.put(`/api/messages/${messageId}/read`);
  },
};

export default api;