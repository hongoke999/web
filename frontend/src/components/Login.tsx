import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';

interface LoginProps {
  onSwitchToRegister: () => void;
}

const Login: React.FC<LoginProps> = ({ onSwitchToRegister }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const { setCurrentScreen, setLoggedIn } = useApp();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      console.log('Attempting login with:', { email });
      await login(email, password);
      console.log('Login successful');
      
      // Set logged in state
      setLoggedIn(true);
      
      // Check if profile needs setup
      const hasProfile = localStorage.getItem('userProfile');
      if (!hasProfile) {
        setCurrentScreen('profile-setup');
      } else {
        setCurrentScreen('recommendations');
      }
    } catch (err: any) {
      console.error('Login error:', err);
      const errorMessage = err.response?.data?.error 
        || err.message 
        || 'Login failed. Please check your credentials and try again.';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-card">
      <div className="card-header">
        <h3>Login to match-me</h3>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="login-email">Email</label>
          <input
            type="email"
            id="login-email"
            placeholder="Your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isLoading}
          />
        </div>
        <div className="form-group">
          <label htmlFor="login-password">Password</label>
          <input
            type="password"
            id="login-password"
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isLoading}
          />
        </div>
        {error && (
          <div style={{ 
            color: 'var(--primary-coral)', 
            marginBottom: '1rem', 
            textAlign: 'center',
            padding: '8px',
            background: 'rgba(255, 158, 109, 0.1)',
            borderRadius: '4px'
          }}>
            {error}
          </div>
        )}
        <Button type="submit" variant="primary" disabled={isLoading} className="w-100">
          {isLoading ? 'Logging in...' : 'Login'}
        </Button>
      </form>
      <p className="register-text">
        Don't have an account?{' '}
        <a href="#" onClick={onSwitchToRegister} className="nav-link">
          Register here
        </a>
      </p>
    </div>
  );
};

export default Login;