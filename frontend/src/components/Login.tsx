import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed');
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
          <div style={{ color: 'var(--primary-coral)', marginBottom: '1rem', textAlign: 'center' }}>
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