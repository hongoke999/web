package models

import (
	"fmt"
	"time"
)

type Message struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	ChatID      string    `gorm:"index;not null" json:"chat_id"`
	SenderID    uint      `gorm:"not null" json:"sender_id"`
	ReceiverID  uint      `gorm:"not null" json:"receiver_id"`
	Content     string    `gorm:"type:text;not null" json:"content"`
	MessageType string    `gorm:"default:'text'" json:"message_type"`
	Timestamp   time.Time `json:"timestamp"`
	Read        bool      `gorm:"default:false" json:"read"`
	ReadAt      time.Time `json:"read_at"`
}

// GenerateChatID creates a unique chat ID for two users
func GenerateChatID(userID1, userID2 uint) string {
	if userID1 < userID2 {
		return fmt.Sprintf("chat_%d_%d", userID1, userID2)
	}
	return fmt.Sprintf("chat_%d_%d", userID2, userID1)
}