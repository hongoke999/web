import React, { ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface LayoutProps {
  children: ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, user } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <nav
        className="glass"
        style={{
          background: 'rgba(15, 15, 35, 0.8)',
          backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          padding: '1.25rem 0',
          position: 'sticky',
          top: 0,
          zIndex: 1000,
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
        }}
      >
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '2.5rem', alignItems: 'center' }}>
            <h1 
              className="gradient-text"
              style={{ 
                fontSize: '1.75rem', 
                fontWeight: '800',
                letterSpacing: '-0.5px',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
              }}
              onClick={() => navigate('/')}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              Match Me
            </h1>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {[
                { path: '/', label: 'Dashboard', icon: '🏠' },
                { path: '/recommendations', label: 'Discover', icon: '✨' },
                { path: '/connections', label: 'Connections', icon: '👥' },
                { path: '/messages', label: 'Messages', icon: '💬' },
              ].map(({ path, label, icon }) => (
                <button
                  key={path}
                  onClick={() => navigate(path)}
                  style={{
                    padding: '0.75rem 1.5rem',
                    background: isActive(path) 
                      ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' 
                      : 'transparent',
                    color: isActive(path) ? 'white' : 'var(--text-light)',
                    border: isActive(path) ? 'none' : '1px solid var(--border)',
                    borderRadius: '1rem',
                    cursor: 'pointer',
                    fontWeight: isActive(path) ? '600' : '500',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    boxShadow: isActive(path) ? '0 4px 15px rgba(99, 102, 241, 0.4)' : 'none',
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive(path)) {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive(path)) {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }
                  }}
                >
                  <span style={{ fontSize: '1.1rem' }}>{icon}</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {user && (
              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.75rem',
                  padding: '0.5rem 1rem',
                  background: 'rgba(255, 255, 255, 0.05)',
                  borderRadius: '1rem',
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                }}
                onClick={() => navigate('/profile-setup')}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                  e.currentTarget.style.transform = 'scale(1.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                <div
                  style={{
                    width: '2.5rem',
                    height: '2.5rem',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.25rem',
                    border: '2px solid rgba(255, 255, 255, 0.2)',
                    boxShadow: '0 4px 15px rgba(99, 102, 241, 0.3)',
                    overflow: 'hidden',
                  }}
                >
                  {user.profile_picture && user.profile_picture !== '👤' ? (
                    <img
                      src={user.profile_picture}
                      alt={user.username}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                      }}
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    '👤'
                  )}
                </div>
                <span style={{ fontWeight: '600' }}>{user.username}</span>
              </div>
            )}
            <button 
              onClick={() => navigate('/profile-setup')} 
              className="btn btn-secondary"
              style={{
                padding: '0.75rem 1.5rem',
                fontSize: '0.9rem',
              }}
            >
              Profile
            </button>
            <button 
              onClick={handleLogout} 
              className="btn btn-secondary"
              style={{
                padding: '0.75rem 1.5rem',
                fontSize: '0.9rem',
                background: 'rgba(239, 68, 68, 0.1)',
                borderColor: 'rgba(239, 68, 68, 0.3)',
                color: '#ef4444',
              }}
            >
              Logout
            </button>
          </div>
        </div>
      </nav>
      <main style={{ flex: 1, padding: '2.5rem 0', position: 'relative' }}>
        <div className="container fade-in">{children}</div>
      </main>
    </div>
  );
};

export default Layout;
