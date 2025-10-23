export interface AppUser {
  id: number;
  name: string;
  bio: string;
  messages: Message[];
  online: boolean;
  typing: boolean;
  responsePattern: number[];
  location: {
    city: string;
    lat: number;
    lng: number;
  };
  distance?: number;
}

export interface Message {
  text: string;
  timestamp: number;
  incoming: boolean;
  read: boolean;
}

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

export interface ProximityFilter {
  enabled: boolean;
  maxDistance: number;
  userLocation: {
    lat: number;
    lng: number;
    name: string;
  } | null;
}

export interface AppState {
  recommendations: AppUser[];
  pending: {
    incoming: AppUser[];
    outgoing: AppUser[];
  };
  connections: AppUser[];
  profile: UserProfile;
  isLoggedIn: boolean;
  isAdmin: boolean;
  activePreviewChat: number | null;
  currentScreen: string;
  viewingUserId: number | null;
  proximityFilter: ProximityFilter;
}