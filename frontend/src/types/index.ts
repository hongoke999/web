export interface User {
  id: string;
  email?: string;
  username: string;
  profile_picture?: string;
}

export interface Profile {
  id: string;
  username: string;
  first_name?: string;
  last_name?: string;
  about_me?: string;
  latitude?: number;
  longitude?: number;
  profile_picture?: string;
}

export interface Bio {
  id: string;
  interests?: string[];
  hobbies?: string[];
  music_genres?: string[];
  food_types?: string[];
  looking_for?: string[];
  latitude?: number;
  longitude?: number;
  max_radius_km?: number;
  profile_picture?: string;
}

export interface AuthResponse {
  token: string;
  user_id: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface ProfileUpdateRequest {
  username: string;
  first_name?: string;
  last_name?: string;
  about_me?: string;
  interests?: string[];
  hobbies?: string[];
  music_genres?: string[];
  food_types?: string[];
  looking_for?: string[];
  latitude?: number;
  longitude?: number;
  max_radius_km?: number;
}

export interface Connection {
  id: string;
  requester_id: string;
  receiver_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

export interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  read: boolean;
  created_at: string;
}

export interface ChatPreview {
  user_id: string;
  username?: string;
  profile_picture?: string;
  last_message?: string;
  last_message_time?: string;
  unread_count: number;
  is_online?: boolean;
}

export interface LocationRequest {
  latitude: number;
  longitude: number;
}

// Notification types
export interface NotificationCounts {
  unreadMessages: number;
  pendingRequests: number;
}

export interface ConnectionRequest {
  id: string;
  requester_id: string;
  receiver_id: string;
  status: string;
  created_at: string;
  updated_at: string;
}