import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AppProvider, useApp } from './contexts/AppContext';
import Navigation from './components/Navigation';
import Login from './components/Login';
import Register from './components/Register';
import ProfileSetup from './components/ProfileSetup';
import ProfileView from './components/ProfileView';
import ProfileEdit from './components/ProfileEdit';
import Recommendations from './components/Recommendations';
import UserProfile from './components/UserProfile';
import Connections from './components/Connections';
import ChatList from './components/ChatList';
import Settings from './components/Settings';
import Admin from './components/Admin';
import './styles/globals.css';

const AuthScreen: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);

  return (
    <div id="screen-login" className="screen active">
      {isLogin ? (
        <Login onSwitchToRegister={() => setIsLogin(false)} />
      ) : (
        <Register onSwitchToLogin={() => setIsLogin(true)} />
      )}
    </div>
  );
};

const ScreenManager: React.FC = () => {
  const { state } = useApp();
  const { currentScreen, isLoggedIn } = state;

  const renderScreen = () => {
    switch (currentScreen) {
      case 'login':
        return <AuthScreen />;
      case 'profile-setup':
        return <ProfileSetup />;
      case 'profile-view':
        return <ProfileView />;
      case 'profile-edit':
        return <ProfileEdit />;
      case 'recommendations':
        return <Recommendations />;
      case 'user-profile':
        return <UserProfile />;
      case 'connections':
        return <Connections />;
      case 'chat-list':
        return <ChatList />;
      case 'settings':
        return <Settings />;
      case 'admin':
        return <Admin />;
      default:
        return <Recommendations />;
    }
  };

  return (
    <div>
      {isLoggedIn && <Navigation />}
      <main className="container">
        {renderScreen()}
      </main>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { user, isLoading } = useAuth();
  const { state, setLoggedIn } = useApp();
  
  // Sync authentication state between AuthContext and AppContext
  useEffect(() => {
    if (user) {
      setLoggedIn(true);
      
      // If user exists but no profile data in localStorage, they should complete profile
      // This handles edge cases where profile data might be lost
      const hasProfile = localStorage.getItem('userProfile');
      if (!hasProfile && state.currentScreen !== 'profile-setup') {
        // This would normally be handled by the backend, but for demo purposes
        // we'll assume returning users have profiles
        console.log('User logged in but no profile found - this should not happen for returning users');
      }
    }
  }, [user, setLoggedIn, state.currentScreen]);

  if (isLoading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        background: 'var(--warm-white)'
      }}>
        <div>Loading...</div>
      </div>
    );
  }

  return <ScreenManager />;
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </AuthProvider>
  );
};

export default App;