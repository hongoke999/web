package models

import (
	"fmt"
	"time"

	"gorm.io/gorm"
)

type Message struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	SenderID  uint      `gorm:"not null;index" json:"sender_id"`
	ReceiverID uint     `gorm:"not null;index" json:"receiver_id"`
	Content   string    `gorm:"type:text;not null" json:"content"`
	Read      bool      `gorm:"default:false;index" json:"read"`
	ReadAt    *time.Time `json:"read_at"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// Chat represents a conversation between two users
type Chat struct {
	UserID      uint      `gorm:"primaryKey;autoIncrement:false" json:"user_id"`
	OtherUserID uint      `gorm:"primaryKey;autoIncrement:false" json:"other_user_id"`
	LastMessageID *uint   `json:"last_message_id"`
	LastMessageAt *time.Time `json:"last_message_at"`
	UnreadCount uint      `gorm:"default:0" json:"unread_count"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// BeforeCreate hook
func (m *Message) BeforeCreate(tx *gorm.DB) error {
	m.CreatedAt = time.Now()
	m.UpdatedAt = time.Now()
	return nil
}

// BeforeUpdate hook
func (m *Message) BeforeUpdate(tx *gorm.DB) error {
	m.UpdatedAt = time.Now()
	return nil
}

// Validate checks if message is valid
func (m *Message) Validate() error {
	if m.SenderID == m.ReceiverID {
		return fmt.Errorf("cannot send message to yourself")
	}
	
	if m.Content == "" {
		return fmt.Errorf("message content cannot be empty")
	}
	
	if len(m.Content) > 5000 {
		return fmt.Errorf("message content too long (max 5000 characters)")
	}
	
	return nil
}

// GetChatPartnerID returns the other user's ID in a chat
func GetChatPartnerID(userID, chatUserID uint) uint {
	if userID == chatUserID {
		return 0 // Invalid
	}
	return chatUserID
}

// CreateChatKey creates a consistent key for a chat between two users
func CreateChatKey(user1ID, user2ID uint) (uint, uint) {
	if user1ID < user2ID {
		return user1ID, user2ID
	}
	return user2ID, user1ID
}

