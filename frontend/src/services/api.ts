import axios from 'axios';
import { RegisterRequest, LoginRequest, AuthResponse, User } from '../types/auth';

const API_BASE_URL = 'http://localhost:8080';

const api = axios.create({
  baseURL: API_BASE_URL,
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
};

export default api;