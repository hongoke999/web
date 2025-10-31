import axios, { AxiosResponse, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { RegisterRequest, LoginRequest, AuthResponse, User } from '../types/auth';

// Define types for the API responses and requests
export interface UserProfile {
  name: string;
  bio: string;
  location: string;
  interests: string[];
  music: string[];
  food: string[];
  activities: string[];
  lookingFor: string;
  avatar?: string;
}

export interface Recommendation {
  id: number;
  name: string;
  bio: string;
  location: {
    city: string;
    lat: number;
    lng: number;
  };
  distance?: number;
  online: boolean;
  commonInterests?: string[];
}

export interface Connection {
  id: number;
  name: string;
  bio: string;
  online: boolean;
  lastSeen?: string;
}

export interface Chat {
  id: number;
  userId: number;
  userName: string;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount: number;
  online: boolean;
}

export interface Message {
  id: number;
  text: string;
  timestamp: number;
  incoming: boolean;
  read: boolean;
  chatId?: number;
  userId?: number;
}

export interface ConnectionRequest {
  targetUserId: number;
}

export interface SendMessageRequest {
  chatId?: number;
  recipientId?: number;
  text: string;
}

const API_BASE_URL = 'http://localhost:8080';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    console.log('API Request:', config.method?.toUpperCase(), config.url);
    return config;
  },
  (error: AxiosError) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response: AxiosResponse) => {
    console.log('API Response:', response.status, response.config.url);
    return response;
  },
  (error: AxiosError) => {
    console.error('API Response Error:', {
      url: error.config?.url,
      status: error.response?.status,
      data: error.response?.data,
      message: error.message
    });
    
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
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

  getCurrentUserBasicInfo: async (): Promise<User> => {
    const response = await api.get('/api/me');
    return response.data;
  },

  getCurrentUserBio: async (): Promise<{ bio: string }> => {
    const response = await api.get('/api/me/bio');
    return response.data;
  },

  getUserBasicInfo: async (userId: number): Promise<User> => {
    const response = await api.get(`/api/users/${userId}`);
    return response.data;
  },

  getUserPublicProfile: async (userId: number): Promise<UserProfile> => {
    const response = await api.get(`/api/users/${userId}/profile`);
    return response.data;
  },

  getUserBio: async (userId: number): Promise<{ bio: string }> => {
    const response = await api.get(`/api/users/${userId}/bio`);
    return response.data;
  },
};

export const profileAPI = {
  getCurrentUserProfile: async (): Promise<UserProfile> => {
    const response = await api.get('/api/me/profile');
    return response.data;
  },

  createOrUpdateProfile: async (profile: Partial<UserProfile>): Promise<UserProfile> => {
    const response = await api.put('/api/me/profile', profile);
    return response.data;
  },

  uploadAvatar: async (avatarData: FormData): Promise<{ avatarUrl: string }> => {
    const response = await api.post('/api/me/avatar', avatarData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
};

export const recommendationsAPI = {
  getRecommendations: async (): Promise<Recommendation[]> => {
    const response = await api.get('/api/recommendations');
    return response.data;
  },

  getEnhancedRecommendations: async (): Promise<Recommendation[]> => {
    const response = await api.get('/api/recommendations/enhanced');
    return response.data;
  },

  dismissRecommendation: async (userId: number): Promise<void> => {
    await api.post(`/api/recommendations/${userId}/dismiss`);
  },
};

export const connectionsAPI = {
  getConnections: async (): Promise<Connection[]> => {
    const response = await api.get('/api/connections');
    return response.data;
  },

  getPendingIncoming: async (): Promise<Connection[]> => {
    const response = await api.get('/api/connections/pending/incoming');
    return response.data;
  },

  getPendingOutgoing: async (): Promise<Connection[]> => {
    const response = await api.get('/api/connections/pending/outgoing');
    return response.data;
  },

  sendConnectionRequest: async (targetUserId: number): Promise<void> => {
    await api.post('/api/connections/request', { targetUserId });
  },

  acceptConnection: async (connectionId: number): Promise<void> => {
    await api.post(`/api/connections/${connectionId}/accept`);
  },

  declineConnection: async (connectionId: number): Promise<void> => {
    await api.post(`/api/connections/${connectionId}/decline`);
  },

  disconnect: async (connectionId: number): Promise<void> => {
    await api.post(`/api/connections/${connectionId}/disconnect`);
  },
};

export const chatAPI = {
  getChats: async (): Promise<Chat[]> => {
    const response = await api.get('/api/chats');
    return response.data;
  },

  getChatMessages: async (chatId: number): Promise<Message[]> => {
    const response = await api.get(`/api/chats/${chatId}/messages`);
    return response.data;
  },

  sendMessage: async (messageData: SendMessageRequest): Promise<Message> => {
    const response = await api.post('/api/chats/messages', messageData);
    return response.data;
  },

  markMessageAsRead: async (messageId: number): Promise<void> => {
    await api.put(`/api/chats/messages/${messageId}/read`);
  },

  markChatAsRead: async (chatId: number): Promise<void> => {
    await api.put(`/api/chats/${chatId}/read`);
  },

  getUnreadCount: async (): Promise<{ count: number }> => {
    const response = await api.get('/api/chats/unread-count');
    return response.data;
  },

  sendTypingIndicator: async (chatId: number, isTyping: boolean): Promise<void> => {
    await api.post('/api/chats/typing', { chatId, isTyping });
  },

  getOnlineStatus: async (userId: number): Promise<{ online: boolean; lastSeen?: string }> => {
    const response = await api.get(`/api/users/${userId}/online`);
    return response.data;
  },

  getMultipleOnlineStatuses: async (userIds: number[]): Promise<Record<number, { online: boolean; lastSeen?: string }>> => {
    const response = await api.post('/api/online-status', { userIds });
    return response.data;
  },
};

export const websocketAPI = {
  getOnlineUsers: async (): Promise<number[]> => {
    const response = await api.get('/api/ws/online-users');
    return response.data;
  },
};

export const healthAPI = {
  healthCheck: async (): Promise<{ status: string; timestamp: string }> => {
    const response = await api.get('/health');
    return response.data;
  },

  readinessCheck: async (): Promise<{ status: string; timestamp: string }> => {
    const response = await api.get('/ready');
    return response.data;
  },

  livenessCheck: async (): Promise<{ status: string; timestamp: string }> => {
    const response = await api.get('/live');
    return response.data;
  },

  websocketHealth: async (): Promise<{ status: string; connectedClients: number }> => {
    const response = await api.get('/ws-health');
    return response.data;
  },
};

export const devAPI = {
  getDatabaseInfo: async (): Promise<any> => {
    const response = await api.get('/dev/db-info');
    return response.data;
  },

  resetDatabase: async (): Promise<void> => {
    await api.post('/dev/reset-db');
  },

  seedTestData: async (): Promise<void> => {
    await api.post('/dev/seed-data');
  },

  testMatchingAlgorithm: async (): Promise<any> => {
    const response = await api.post('/dev/test-matching');
    return response.data;
  },
};

export default api;