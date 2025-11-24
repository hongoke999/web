import React, { ReactNode, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { cleanUsername } from '../utils/username';

interface LayoutProps {
  children: ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        /* Mobile-first responsive rules */

        .mobile-menu-toggle {
          display: block;
          color: white;
          background: none;
          border: none;
          font-size: 1.75rem;
          cursor: pointer;
        }

        .nav-links {
          width: 100%;
          display: none;
          flex-direction: column;
          gap: 0.75rem;
          margin-top: 1rem;
        }

        .nav-user {
          display: none;
          flex-direction: column;
          gap: 1rem;
          margin-top: 1rem;
        }

        /* Desktop */
        @media (min-width: 768px) {
          .mobile-menu-toggle {
            display: none;
          }

          .nav-links {
            display: flex !important;
            flex-direction: row !important;
            gap: 1rem !important;
            margin-top: 0 !important;
            width: auto !important;
          }

          .nav-user {
            display: flex !important;
            flex-direction: row !important;
            margin-top: 0 !important;
            gap: 1rem !important;
          }
        }
      `}</style>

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
        <div
          className="container"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
        >
          {/* Left Section */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <h1
              className="gradient-text"
              style={{
                fontSize: '1.75rem',
                fontWeight: 800,
                letterSpacing: '-0.5px',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
              }}
              onClick={() => navigate('/')}
            >
              Match Me
            </h1>

            <button
              className="mobile-menu-toggle"
              onClick={() => setMenuOpen((o) => !o)}
            >
              ☰
            </button>

            <div className="nav-links" style={{ display: menuOpen ? 'flex' : 'none' }}>
              {[
                { path: '/', label: 'Dashboard', icon: '🏠' },
                { path: '/recommendations', label: 'Discover', icon: '✨' },
                { path: '/connections', label: 'Connections', icon: '👥' },
                { path: '/messages', label: 'Messages', icon: '💬' },
              ].map(({ path, label, icon }) => (
                <button
                  key={path}
                  onClick={() => {
                    navigate(path);
                    setMenuOpen(false);
                  }}
                  style={{
                    padding: '0.6rem 1rem',
                    background: isActive(path)
                      ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                      : 'transparent',
                    color: isActive(path) ? 'white' : 'var(--text-light)',
                    border: isActive(path) ? 'none' : '1px solid var(--border)',
                    borderRadius: '1rem',
                    fontWeight: isActive(path) ? 600 : 500,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    flexShrink: 1,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ fontSize: '1.1rem' }}>{icon}</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Right Section */}
          <div className="nav-user" style={{ display: menuOpen ? 'flex' : undefined }}>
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
                onClick={() => {
                  navigate('/profile-setup');
                  setMenuOpen(false);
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
                    overflow: 'hidden',
                  }}
                >
                  {user.profile_picture && user.profile_picture !== '👤' ? (
                    <img
                      src={user.profile_picture}
                      alt={user.username}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    '👤'
                  )}
                </div>
                {cleanUsername(user.username) && (
                  <span style={{ fontWeight: 600 }}>{cleanUsername(user.username)}</span>
                )}
              </div>
            )}

            <button
              onClick={handleLogout}
              className="btn btn-secondary"
              style={{
                padding: '0.6rem 1rem',
                fontSize: '0.9rem',
                background: 'rgba(239, 68, 68, 0.1)',
                borderColor: 'rgba(239, 68, 68, 0.3)',
                color: '#ef4444',
                whiteSpace: 'nowrap',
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