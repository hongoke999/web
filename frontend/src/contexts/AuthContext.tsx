import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, Profile, Bio } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  bio: Bio | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  refreshProfile: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bio, setBio] = useState<Bio | null>(null);
  const [loading, setLoading] = useState(true);

  const persistUser = (userData: User | null) => {
    if (userData) {
      localStorage.setItem('user', JSON.stringify(userData));
    } else {
      localStorage.removeItem('user');
    }
  };

  const persistProfile = (profileData: Profile | null) => {
    if (profileData) {
      localStorage.setItem('profile', JSON.stringify(profileData));
    } else {
      localStorage.removeItem('profile');
    }
  };

  const persistBio = (bioData: Bio | null) => {
    if (bioData) {
      localStorage.setItem('bio', JSON.stringify(bioData));
    } else {
      localStorage.removeItem('bio');
    }
  };

  const loadProfileData = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setProfile(null);
      setBio(null);
      persistProfile(null);
      persistBio(null);
      return;
    }

    try {
      const [profileResponse, bioResponse] = await Promise.all([
        api.getMyProfile().catch(() => null),
        api.getMyBio().catch(() => null),
      ]);
      setProfile(profileResponse);
      setBio(bioResponse);
      persistProfile(profileResponse);
      persistBio(bioResponse);
    } catch {
      setProfile(null);
      setBio(null);
      persistProfile(null);
      persistBio(null);
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');
      const storedProfile = localStorage.getItem('profile');
      const storedBio = localStorage.getItem('bio');

      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch {
          localStorage.removeItem('user');
        }
      }

      if (storedProfile) {
        try {
          setProfile(JSON.parse(storedProfile));
        } catch {
          localStorage.removeItem('profile');
        }
      }

      if (storedBio) {
        try {
          setBio(JSON.parse(storedBio));
        } catch {
          localStorage.removeItem('bio');
        }
      }

      if (token) {
        try {
          const current = await api.getMe();
          setUser(current);
          persistUser(current);
          await loadProfileData();
        } catch {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          localStorage.removeItem('profile');
          localStorage.removeItem('bio');
          setUser(null);
          setProfile(null);
          setBio(null);
        }
      } else if (!storedUser) {
        setUser(null);
        setProfile(null);
        setBio(null);
      }

      setLoading(false);
    };

    initAuth();
  }, []);

  const refreshUser = async () => {
    try {
      const current = await api.getMe();
      setUser(current);
      persistUser(current);
      await loadProfileData();
      return current;
    } catch (error) {
      setUser(null);
      persistUser(null);
      setProfile(null);
      setBio(null);
      persistProfile(null);
      persistBio(null);
      throw error;
    }
  };

  const refreshProfile = async () => {
    await loadProfileData();
  };

  const login = async (email: string, password: string) => {
    await api.login({ email, password });
    await refreshUser();
  };

  const register = async (email: string, password: string) => {
    await api.register({ email, password });
    await refreshUser();
  };

  const logout = async () => {
    await api.logout();
    localStorage.removeItem('token');
    persistUser(null);
    persistProfile(null);
    persistBio(null);
    setUser(null);
    setProfile(null);
    setBio(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        bio,
        loading,
        login,
        register,
        logout,
        refreshUser,
        refreshProfile,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

