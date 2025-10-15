import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './components/Login';
import Register from './components/Register';
import ProtectedRoute from './components/ProtectedRoute';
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

const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();

  return (
    <div>
      <header>
        <div className="container header-content">
          <div className="logo">match-me</div>
          <nav>
            <ul>
              <li><a href="#" className="nav-link">Discover</a></li>
              <li><a href="#" className="nav-link">Connections</a></li>
              <li><a href="#" className="nav-link">Messages</a></li>
              <li>
                <a 
                  href="#" 
                  className="nav-link" 
                  onClick={(e) => {
                    e.preventDefault();
                    logout();
                  }}
                >
                  Logout
                </a>
              </li>
            </ul>
          </nav>
          <div className="profile-menu">
            <div className="profile-toggle">
              <div className="avatar">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'ME'}
              </div>
              <div className="username">
                {user?.name || 'Profile'}
              </div>
            </div>
          </div>
        </div>
      </header>
      <main className="container">
        <div style={{ 
          textAlign: 'center', 
          padding: '4rem',
          background: 'var(--pure-white)',
          border: 'var(--border)',
          boxShadow: 'var(--shadow)',
          borderRadius: 'var(--radius)'
        }}>
          <h1>Welcome to match-me, {user?.name || user?.email}!</h1>
          <p>Your dashboard is under construction. Complete your profile to start matching!</p>
          <button 
            className="btn btn-primary"
            onClick={() => {
              // Navigate to profile setup
            }}
          >
            Complete Profile
          </button>
        </div>
      </main>
    </div>
  );
};

const AppRoutes: React.FC = () => {
  const { user } = useAuth();

  return (
    <Routes>
      <Route 
        path="/login" 
        element={user ? <Navigate to="/dashboard" replace /> : <AuthScreen />} 
      />
      <Route 
        path="/register" 
        element={user ? <Navigate to="/dashboard" replace /> : <AuthScreen />} 
      />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        } 
      />
      <Route path="/" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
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