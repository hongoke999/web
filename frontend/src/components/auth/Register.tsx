import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../ui/Button';

interface RegisterProps {
  onSwitchToLogin: () => void;
}

const Register: React.FC<RegisterProps> = ({ onSwitchToLogin }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    
    // Email validation
    if (!email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address';
    }
    
    // Password validation
    if (!password) {
      errors.password = 'Password is required';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters long';
    }
    
    // Confirm password validation
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.password || errors.confirmPassword) {
        setError('Please fix the password errors below');
      } else {
        setError('Please fix the errors below');
      }
      return false;
    }
    
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    // Client-side validation
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      await register(email, password);
      // Redirect to profile setup after successful registration
      navigate('/profile-setup');
    } catch (err: any) {
      console.error('Registration error:', err);
      if (err.response) {
        // Server responded with error status
        const backendError = err.response?.data?.error || `Registration failed: ${err.response.status} ${err.response.statusText}`;
        setError(backendError);
        
        // Check if error is about email
        if (backendError.toLowerCase().includes('email') || backendError.toLowerCase().includes('already exists')) {
          setFieldErrors({ email: 'This email is already registered' });
        }
      } else if (err.request) {
        // Request was made but no response received
        setError('Unable to connect to server. Please check if the backend is running.');
      } else {
        // Something else happened
        setError(err.message || 'Registration failed');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    if (fieldErrors.email) {
      setFieldErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.email;
        return newErrors;
      });
    }
    if (error) setError('');
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    if (fieldErrors.password) {
      setFieldErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.password;
        return newErrors;
      });
    }
    // Clear confirm password error if passwords now match
    if (confirmPassword && e.target.value === confirmPassword && fieldErrors.confirmPassword) {
      setFieldErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.confirmPassword;
        return newErrors;
      });
    }
    if (error) setError('');
  };

  const handleConfirmPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setConfirmPassword(e.target.value);
    if (fieldErrors.confirmPassword) {
      setFieldErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.confirmPassword;
        return newErrors;
      });
    }
    if (error) setError('');
  };

  return (
    <div className="signup-card">
      <div className="card-header">
        <h3>Sign Up</h3>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="signup-email">Email</label>
          <input
            type="email"
            id="signup-email"
            placeholder="Email"
            value={email}
            onChange={handleEmailChange}
            required
            disabled={isLoading}
            style={{
              borderColor: fieldErrors.email ? '#f44336' : undefined
            }}
          />
          {fieldErrors.email && (
            <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
              {fieldErrors.email}
            </div>
          )}
        </div>
        <div className="form-group">
          <label htmlFor="signup-password">Password</label>
          <input
            type="password"
            id="signup-password"
            placeholder="Password (min. 6 characters)"
            value={password}
            onChange={handlePasswordChange}
            required
            disabled={isLoading}
            style={{
              borderColor: fieldErrors.password ? '#f44336' : undefined
            }}
          />
          {fieldErrors.password && (
            <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
              {fieldErrors.password}
            </div>
          )}
        </div>
        <div className="form-group">
          <label htmlFor="signup-confirm">Confirm Password</label>
          <input
            type="password"
            id="signup-confirm"
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={handleConfirmPasswordChange}
            required
            disabled={isLoading}
            style={{
              borderColor: fieldErrors.confirmPassword ? '#f44336' : undefined
            }}
          />
          {fieldErrors.confirmPassword && (
            <div style={{ color: '#f44336', fontSize: '0.85rem', marginTop: '4px' }}>
              {fieldErrors.confirmPassword}
            </div>
          )}
        </div>
        {error && (
          <div className="error-message" style={{ 
            marginBottom: '1rem', 
            textAlign: 'center',
            padding: '12px',
            backgroundColor: '#fee',
            border: '1px solid #fcc',
            borderRadius: '8px',
            color: '#c33'
          }}>
            {error}
          </div>
        )}
        <Button type="submit" variant="primary" loading={isLoading} className="w-100">
          Register
        </Button>
      </form>
      <p className="login-text">
        Already have an account?{' '}
        <a href="#" onClick={onSwitchToLogin} className="nav-link">
          Login
        </a>
      </p>
    </div>
  );
};

export default Register;