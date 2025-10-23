import React, { useRef } from 'react';
import { useApp } from '../../contexts/AppContext';

interface AvatarUploadProps {
  onAvatarChange: (avatarData: string) => void;
  currentAvatar?: string;
}

const AvatarUpload: React.FC<AvatarUploadProps> = ({ onAvatarChange, currentAvatar }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image size should be less than 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const imageData = e.target?.result as string;
      onAvatarChange(imageData);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    onAvatarChange('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="avatar-container">
      <div 
        className="profile-avatar" 
        onClick={() => fileInputRef.current?.click()}
        style={{ cursor: 'pointer' }}
      >
        {currentAvatar ? (
          <img 
            src={currentAvatar} 
            alt="Profile Avatar" 
            style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
          />
        ) : (
          <span>👤</span>
        )}
      </div>
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
      />
      <div className="avatar-actions">
        <button 
          type="button" 
          className="btn" 
          onClick={() => fileInputRef.current?.click()}
        >
          Upload Photo
        </button>
        {currentAvatar && (
          <button 
            type="button" 
            className="btn btn-error" 
            onClick={handleRemoveAvatar}
          >
            Remove Photo
          </button>
        )}
      </div>
    </div>
  );
};

export default AvatarUpload;