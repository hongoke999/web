import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { profileAPI, BACKEND_URL } from '../../services/api';
import Button from './Button';

const Header: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load avatar URL
  useEffect(() => {
    const loadAvatar = async () => {
      try {
        const profileData = await profileAPI.getProfile();
        if (profileData.avatar_url) {
          const fullAvatarUrl = profileData.avatar_url.startsWith('http') 
            ? profileData.avatar_url 
            : `${BACKEND_URL}${profileData.avatar_url}`;
          setAvatarUrl(fullAvatarUrl);
        } else {
          setAvatarUrl('');
        }
      } catch (err) {
        // Profile doesn't exist or error loading - that's fine
        setAvatarUrl('');
      }
    };
    loadAvatar();
  }, [location.pathname]); // Reload when navigating to different pages

  const isActive = (path: string) => {
    return location.pathname === path ? 'active' : '';
  };

  const handleLogoClick = () => {
    // If already on dashboard, refresh the page
    if (location.pathname === '/dashboard') {
      window.location.reload();
    } else {
      // Otherwise navigate to dashboard
      navigate('/dashboard');
    }
  };

  const handleAvatarClick = (e: React.MouseEvent) => {
    // Only open modal if clicking directly on avatar, not if clicking through username
    e.stopPropagation();
    setShowAvatarModal(true);
    setAvatarPreview(avatarUrl);
  };

  const handleProfileClick = () => {
    // Navigate to profile setup to view/edit profile
    navigate('/profile-setup');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      alert('Please select a valid image file (JPG, PNG, or GIF)');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5MB');
      return;
    }

    // Show preview
    const reader = new FileReader();
    reader.onload = (event) => {
      setAvatarPreview(event.target?.result as string);
    };
    reader.readAsDataURL(file);

    // Upload avatar
    try {
      setUploadingAvatar(true);
      const response = await profileAPI.uploadAvatar(file);
      // Backend returns relative URL like /uploads/avatars/filename.jpg
      const fullAvatarUrl = response.url.startsWith('http') 
        ? response.url 
        : `${BACKEND_URL}${response.url}`;
      setAvatarUrl(fullAvatarUrl);
      setAvatarPreview(fullAvatarUrl);
      
      // Reload page to show updated avatar everywhere
      setTimeout(() => {
        window.location.reload();
      }, 500);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to upload avatar. Please try again.');
      setAvatarPreview(avatarUrl); // Revert preview on error
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!confirm('Are you sure you want to remove your profile picture?')) {
      return;
    }

    try {
      // Navigate to profile setup to remove avatar
      navigate('/profile-setup');
      setShowAvatarModal(false);
    } catch (err) {
      console.error('Error removing avatar:', err);
    }
  };

  const closeModal = () => {
    if (!uploadingAvatar) {
      setShowAvatarModal(false);
      setAvatarPreview('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <header>
      <div className="container header-content">
        <div 
          className="logo" 
          onClick={handleLogoClick}
          style={{ 
            cursor: 'pointer',
            fontSize: '2.5rem',
            fontWeight: 800,
            letterSpacing: '-1px',
            background: 'linear-gradient(135deg, var(--primary-coral) 0%, var(--accent-pink) 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            transition: 'transform 0.2s ease',
            lineHeight: '1',
            fontFamily: 'var(--font-display)',
            textTransform: 'lowercase'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'scale(1.05)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
          }}
        >
          match-me
        </div>
        <nav>
          <ul>
            <li>
              <Link to="/dashboard" className={`nav-link ${isActive('/dashboard')}`}>
                Dashboard
              </Link>
            </li>
            <li>
              <Link to="/discover" className={`nav-link ${isActive('/discover')}`}>
                Discover
              </Link>
            </li>
            <li>
              <Link to="/connections" className={`nav-link ${isActive('/connections')}`}>
                Connections
              </Link>
            </li>
            <li>
              <Link to="/messages" className={`nav-link ${isActive('/messages')}`}>
                Messages
              </Link>
            </li>
            <li>
              <Link to="/settings" className={`nav-link ${isActive('/settings')}`}>
                Settings
              </Link>
            </li>
          </ul>
        </nav>
        <div className="profile-menu">
          <div 
            className="profile-toggle" 
            onClick={handleProfileClick}
            style={{ cursor: 'pointer' }}
          >
            <div 
              className="avatar status-online" 
              style={{ position: 'relative', cursor: 'pointer' }}
              onClick={handleAvatarClick}
            >
              {avatarUrl ? (
                <img 
                  src={avatarUrl} 
                  alt={user?.name || 'Profile'} 
                  style={{ 
                    width: '100%', 
                    height: '100%', 
                    objectFit: 'cover',
                    borderRadius: '50%'
                  }} 
                />
              ) : (
                user?.name ? user.name.charAt(0).toUpperCase() : 'ME'
              )}
            </div>
            <div className="username">{user?.name || 'Profile'}</div>
          </div>
          <Button variant="ghost" onClick={logout} size="sm">
            Logout
          </Button>
        </div>

        {/* Avatar Edit Modal */}
        {showAvatarModal && (
          <div 
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              backdropFilter: 'blur(4px)'
            }}
            onClick={closeModal}
          >
            <div 
              className="card"
              style={{
                maxWidth: '500px',
                width: '90%',
                maxHeight: '90vh',
                overflow: 'auto',
                position: 'relative'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="card-header">
                <h3>Profile Picture</h3>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={closeModal}
                  disabled={uploadingAvatar}
                >
                  ✕
                </Button>
              </div>
              <div className="card-body" style={{ textAlign: 'center' }}>
                <div style={{ 
                  position: 'relative', 
                  display: 'inline-block',
                  marginBottom: '24px'
                }}>
                  <div 
                    className="avatar" 
                    style={{ 
                      width: '200px', 
                      height: '200px', 
                      fontSize: '4rem',
                      border: '4px solid var(--border-black)',
                      boxShadow: 'var(--shadow-lg)'
                    }}
                  >
                    {avatarPreview ? (
                      <img 
                        src={avatarPreview} 
                        alt="Avatar preview" 
                        style={{ 
                          width: '100%', 
                          height: '100%', 
                          objectFit: 'cover',
                          borderRadius: '50%'
                        }} 
                      />
                    ) : (
                      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                        👤
                      </span>
                    )}
                    {uploadingAvatar && (
                      <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0,0,0,0.7)',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontSize: '1rem',
                        fontWeight: 600
                      }}>
                        Uploading...
                      </div>
                    )}
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/jpg"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                  disabled={uploadingAvatar}
                />

                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <Button
                    variant="primary"
                    onClick={() => !uploadingAvatar && fileInputRef.current?.click()}
                    disabled={uploadingAvatar}
                  >
                    {avatarUrl ? 'Change Photo' : 'Upload Photo'}
                  </Button>
                  {avatarUrl && (
                    <Button
                      variant="outline"
                      onClick={handleRemoveAvatar}
                      disabled={uploadingAvatar}
                    >
                      Remove
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={closeModal}
                    disabled={uploadingAvatar}
                  >
                    Cancel
                  </Button>
                </div>

                <p style={{ 
                  marginTop: '16px', 
                  fontSize: '0.875rem', 
                  color: 'var(--text-gray)',
                  maxWidth: '400px',
                  margin: '16px auto 0'
                }}>
                  Click "Upload Photo" to select a new profile picture. 
                  Supported formats: JPG, PNG, GIF (max 5MB)
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;

