import React, { createContext, useContext, useState, ReactNode } from 'react';
import { AppState, AppUser, UserProfile, ProximityFilter } from '../types/app';

// Seed users data matching the original prototype
const seedUsers: AppUser[] = [
  { id: 1, name: 'Alex Boardgame', bio: 'Loves board games 🎲', messages: [], online: true, typing: false, responsePattern: [1000, 2000, 3000], location: { city: 'Helsinki', lat: 60.1699, lng: 24.9384 } },
  { id: 2, name: 'Jules Music', bio: 'Into gigs & vinyl 🎵', messages: [], online: false, typing: false, responsePattern: [2000, 3000, 4000], location: { city: 'Espoo', lat: 60.2055, lng: 24.6559 } },
  { id: 3, name: 'Markus Dev', bio: 'Tech/professional interests 💻', messages: [], online: true, typing: false, responsePattern: [1500, 2500, 3500], location: { city: 'Tampere', lat: 61.4978, lng: 23.7610 } },
  { id: 4, name: 'Aisha Hiking', bio: 'Outdoor activities 🥾', messages: [], online: true, typing: false, responsePattern: [1200, 2200, 3200], location: { city: 'Vantaa', lat: 60.2934, lng: 25.0378 } },
  { id: 5, name: 'Taylor Swift', bio: 'Singer-songwriter 🎤', messages: [], online: true, typing: false, responsePattern: [1500, 2500, 3500], location: { city: 'Oulu', lat: 65.0121, lng: 25.4651 } },
  { id: 6, name: 'Chris Hiking', bio: 'Mountain lover ⛰️', messages: [], online: false, typing: false, responsePattern: [1800, 2800, 3800], location: { city: 'Turku', lat: 60.4518, lng: 22.2666 } },
];

const sampleIncomingRequests: AppUser[] = [
  { id: 25, name: 'Lena Traveler', bio: 'Globetrotter and culture enthusiast 🌍', messages: [], online: true, typing: false, responsePattern: [1200, 2200, 3200], location: { city: 'Hämeenlinna', lat: 61.0000, lng: 24.4667 } },
  { id: 26, name: 'Marcus Chef', bio: 'Pastry chef with a sweet tooth 🍰', messages: [], online: false, typing: false, responsePattern: [1800, 2800, 3800], location: { city: 'Mikkeli', lat: 61.6886, lng: 27.2723 } },
];

const initialProfile: UserProfile = {
  name: '',
  bio: '',
  location: '',
  interests: [],
  music: [],
  food: [],
  activities: [],
  lookingFor: '',
};

const initialProximityFilter: ProximityFilter = {
  enabled: false,
  maxDistance: 50,
  userLocation: null,
};

const initialAppState: AppState = {
  recommendations: [...seedUsers],
  pending: {
    incoming: [...sampleIncomingRequests],
    outgoing: [],
  },
  connections: [],
  profile: initialProfile,
  isLoggedIn: false, // This should be updated when user logs in
  isAdmin: false,
  activePreviewChat: null,
  currentScreen: 'login',
  viewingUserId: null,
  proximityFilter: initialProximityFilter,
};

interface AppContextType {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  updateProfile: (profile: Partial<UserProfile>) => void;
  connectUser: (userId: number) => void;
  dismissUser: (userId: number) => void;
  acceptRequest: (userId: number) => void;
  declineRequest: (userId: number) => void;
  cancelRequest: (userId: number) => void;
  sendMessage: (userId: number, text: string) => void;
  setCurrentScreen: (screen: string) => void;
  setViewingUser: (userId: number | null) => void;
  updateProximityFilter: (filter: Partial<ProximityFilter>) => void;
  setLoggedIn: (loggedIn: boolean) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

interface AppProviderProps {
  children: ReactNode;
}

export const AppProvider: React.FC<AppProviderProps> = ({ children }) => {
  const [state, setState] = useState<AppState>(initialAppState);

  const updateProfile = (profile: Partial<UserProfile>) => {
    setState(prev => ({
      ...prev,
      profile: { ...prev.profile, ...profile }
    }));
  };

  const connectUser = (userId: number) => {
    setState(prev => {
      const user = prev.recommendations.find(u => u.id === userId);
      if (!user) return prev;

      return {
        ...prev,
        recommendations: prev.recommendations.filter(u => u.id !== userId),
        pending: {
          ...prev.pending,
          outgoing: [...prev.pending.outgoing, user]
        }
      };
    });
  };

  const dismissUser = (userId: number) => {
    setState(prev => ({
      ...prev,
      recommendations: prev.recommendations.filter(u => u.id !== userId)
    }));
  };

  const acceptRequest = (userId: number) => {
    setState(prev => {
      const user = prev.pending.incoming.find(u => u.id === userId);
      if (!user) return prev;

      return {
        ...prev,
        pending: {
          ...prev.pending,
          incoming: prev.pending.incoming.filter(u => u.id !== userId)
        },
        connections: [...prev.connections, user]
      };
    });
  };

  const declineRequest = (userId: number) => {
    setState(prev => ({
      ...prev,
      pending: {
        ...prev.pending,
        incoming: prev.pending.incoming.filter(u => u.id !== userId)
      }
    }));
  };

  const cancelRequest = (userId: number) => {
    setState(prev => {
      const user = prev.pending.outgoing.find(u => u.id === userId);
      if (!user) return prev;

      return {
        ...prev,
        pending: {
          ...prev.pending,
          outgoing: prev.pending.outgoing.filter(u => u.id !== userId)
        },
        recommendations: [...prev.recommendations, user]
      };
    });
  };

  const sendMessage = (userId: number, text: string) => {
    setState(prev => ({
      ...prev,
      connections: prev.connections.map(user => 
        user.id === userId 
          ? {
              ...user,
              messages: [
                ...user.messages,
                { text, timestamp: Date.now(), incoming: false, read: true }
              ]
            }
          : user
      )
    }));
  };

  const setCurrentScreen = (screen: string) => {
    setState(prev => ({ ...prev, currentScreen: screen }));
  };

  const setViewingUser = (userId: number | null) => {
    setState(prev => ({ ...prev, viewingUserId: userId }));
  };

  const updateProximityFilter = (filter: Partial<ProximityFilter>) => {
    setState(prev => ({
      ...prev,
      proximityFilter: { ...prev.proximityFilter, ...filter }
    }));
  };

  const setLoggedIn = (loggedIn: boolean) => {
    setState(prev => ({ ...prev, isLoggedIn: loggedIn }));
  };

  const value: AppContextType = {
    state,
    setState,
    updateProfile,
    connectUser,
    dismissUser,
    acceptRequest,
    declineRequest,
    cancelRequest,
    sendMessage,
    setCurrentScreen,
    setViewingUser,
    updateProximityFilter,
    setLoggedIn,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = (): AppContextType => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};