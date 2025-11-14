import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './components/auth/Login';
import Register from './components/auth/Register';
import Dashboard from './components/dashboard/Dashboard';
import ProfileSetup from './components/profile/ProfileSetup';
import Recommendations from './components/recommendations/Recommendations';
import Connections from './components/connections/Connections';
import Messages from './components/messages/Messages';
import UserProfile from './components/profile/UserProfile';
import Settings from './components/settings/Settings';
import ProtectedRoute from './components/auth/ProtectedRoute';
import { profileAPI } from './services/api';
import './styles/globals.css';

const AuthScreen: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);

  // Always show login screen - no redirects based on auth state
  return (
    <div style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #fef8f3 0%, #fff5ed 25%, #fff2e8 50%, #fef0e6 75%, #feede3 100%)',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Animated background decorative elements */}
      <div style={{
        position: 'absolute',
        top: '10%',
        left: '5%',
        width: '200px',
        height: '200px',
        background: 'radial-gradient(circle, rgba(255, 107, 74, 0.15) 0%, transparent 70%)',
        borderRadius: '50%',
        animation: 'float 6s ease-in-out infinite',
        zIndex: 0
      }} />
      <div style={{
        position: 'absolute',
        bottom: '15%',
        right: '8%',
        width: '250px',
        height: '250px',
        background: 'radial-gradient(circle, rgba(125, 211, 192, 0.15) 0%, transparent 70%)',
        borderRadius: '50%',
        animation: 'float 8s ease-in-out infinite reverse',
        zIndex: 0
      }} />
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-20px) scale(1.1); }
        }
      `}</style>
      
      <header style={{ position: 'relative', zIndex: 10 }}>
        <div className="container header-content">
          <div className="logo">match-me</div>
          <nav>
            <ul>
              <li><a href="#" className="nav-link">Discover</a></li>
              <li><a href="#" className="nav-link">Connections</a></li>
              <li><a href="#" className="nav-link">Messages</a></li>
              <li><a href="#" className="nav-link">Login</a></li>
            </ul>
          </nav>
        </div>
      </header>
      <div id="screen-login" className="screen active" style={{ position: 'relative', zIndex: 5 }}>
        {isLogin ? (
          <Login onSwitchToRegister={() => setIsLogin(false)} />
        ) : (
          <Register onSwitchToLogin={() => setIsLogin(true)} />
        )}
      </div>
    </div>
  );
};


// Component to handle profile check and redirect
const ProfileGuard: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isChecking, setIsChecking] = useState(true);
  const location = useLocation();

  useEffect(() => {
    const checkProfile = async () => {
      if (!user) {
        setIsChecking(false);
        return;
      }

      // Don't redirect if we're already on profile-setup
      if (location.pathname === '/profile-setup') {
        setIsChecking(false);
        return;
      }

      try {
        await profileAPI.getProfile();
        // Profile exists, allow access
        setIsChecking(false);
      } catch (err: any) {
        // Profile doesn't exist (404), redirect to profile setup
        // But only if we're not already there
        if (err.response?.status === 404 && location.pathname !== '/profile-setup') {
          navigate('/profile-setup', { replace: true });
        } else {
          // Other errors or already on profile-setup, allow access
          setIsChecking(false);
        }
      }
    };

    checkProfile();
  }, [user, navigate, location.pathname]);

  if (isChecking) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return children;
};

// Component to handle root path redirects for logged-in users
const RootRedirect: React.FC = () => {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) {
      return; // Wait for auth state to load
    }

    if (user) {
      // User is logged in, check profile and redirect
      const checkProfileAndRedirect = async () => {
        try {
          await profileAPI.getProfile();
          // Profile exists, go to dashboard
          navigate('/dashboard', { replace: true });
        } catch (err: any) {
          // Profile doesn't exist (404), go to profile setup
          if (err.response?.status === 404) {
            navigate('/profile-setup', { replace: true });
          } else {
            // Other error, still go to dashboard
            navigate('/dashboard', { replace: true });
          }
        }
      };
      checkProfileAndRedirect();
    }
    // If no user, AuthScreen will be shown
  }, [user, isLoading, navigate]);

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

  // Show login screen if not logged in
  return <AuthScreen />;
};

const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route 
        path="/login" 
        element={<AuthScreen />} 
      />
      <Route 
        path="/register" 
        element={<AuthScreen />} 
      />
      <Route 
        path="/profile-setup" 
        element={
          <ProtectedRoute>
            <ProfileSetup />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <ProfileGuard>
              <Dashboard />
            </ProfileGuard>
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/discover" 
        element={
          <ProtectedRoute>
            <ProfileGuard>
              <Recommendations />
            </ProfileGuard>
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/connections" 
        element={
          <ProtectedRoute>
            <ProfileGuard>
              <Connections />
            </ProfileGuard>
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/messages" 
        element={
          <ProtectedRoute>
            <ProfileGuard>
              <Messages />
            </ProfileGuard>
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/users/:id" 
        element={
          <ProtectedRoute>
            <ProfileGuard>
              <UserProfile />
            </ProfileGuard>
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/settings" 
        element={
          <ProtectedRoute>
            <ProfileGuard>
              <Settings />
            </ProfileGuard>
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/" 
        element={<RootRedirect />} 
      />
      <Route 
        path="*" 
        element={<Navigate to="/" replace />} 
      />
    </Routes>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
};

export default App;