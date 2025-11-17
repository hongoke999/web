import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      // Check if profile exists
      try {
        await import('../services/api').then(({ api }) => api.getMyProfile());
        navigate('/');
      } catch (profileErr: any) {
        // Profile doesn't exist yet, that's okay - go to setup
        console.log('Profile not found, redirecting to setup');
        navigate('/profile-setup');
      }
    } catch (err: any) {
      console.error('Login error:', err);
      console.error('Error response:', err.response?.data);
      console.error('Error status:', err.response?.status);
      
      if (err.response?.status === 401) {
        setError('Invalid email or password. Please check your credentials.');
      } else if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else if (err.message) {
        setError(err.message);
      } else {
        setError('Login failed. Please check your credentials and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Animated background elements */}
      <div style={{
        position: 'absolute',
        width: '500px',
        height: '500px',
        background: 'radial-gradient(circle, rgba(99, 102, 241, 0.3) 0%, transparent 70%)',
        borderRadius: '50%',
        top: '-250px',
        left: '-250px',
        animation: 'float 20s ease-in-out infinite',
      }} />
      <div style={{
        position: 'absolute',
        width: '400px',
        height: '400px',
        background: 'radial-gradient(circle, rgba(139, 92, 246, 0.3) 0%, transparent 70%)',
        borderRadius: '50%',
        bottom: '-200px',
        right: '-200px',
        animation: 'float 15s ease-in-out infinite reverse',
      }} />

      <div 
        className="card slide-up"
        style={{ 
          maxWidth: '450px', 
          width: '100%',
          position: 'relative',
          zIndex: 1,
          background: 'rgba(15, 15, 35, 0.9)',
          backdropFilter: 'blur(30px)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 
            className="gradient-text"
            style={{ 
              fontSize: '2.5rem', 
              fontWeight: '800',
              marginBottom: '0.5rem',
              letterSpacing: '-1px',
            }}
          >
            Welcome Back
          </h1>
          <p style={{ color: 'var(--text-light)', fontSize: '1.1rem' }}>
            Sign in to continue your journey
          </p>
        </div>

        <div style={{ 
          background: 'rgba(99, 102, 241, 0.1)',
          padding: '1rem',
          borderRadius: '1rem',
          marginBottom: '1.5rem',
          fontSize: '0.9rem',
          color: 'var(--text-light)',
          border: '1px solid rgba(99, 102, 241, 0.2)',
        }}>
          <strong style={{ color: 'var(--primary-light)' }}>Test Users:</strong> user1@example.com, user2@example.com, etc.<br/>
          <strong style={{ color: 'var(--primary-light)' }}>Password:</strong> password123
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1.5rem' }}>
            <label className="label">Email</label>
            <input
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="Enter your email"
            />
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label className="label">Password</label>
            <input
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Enter your password"
            />
          </div>

          {error && (
            <div className="error" style={{ marginBottom: '1.5rem' }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{ 
              width: '100%',
              marginBottom: '1.5rem',
              position: 'relative',
            }}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

          <div style={{ textAlign: 'center', color: 'var(--text-light)' }}>
            Don't have an account?{' '}
            <Link 
              to="/register" 
              style={{ 
                color: 'var(--primary-light)',
                fontWeight: '600',
                textDecoration: 'none',
              }}
            >
              Sign up
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;
