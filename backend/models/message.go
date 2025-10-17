package models

import (
	"strconv"
	"time"
)

type Message struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	ChatID      string    `gorm:"index;not null" json:"chat_id"` // Unique ID for each conversation
	SenderID    uint      `gorm:"not null" json:"sender_id"`
	ReceiverID  uint      `gorm:"not null" json:"receiver_id"`
	Content     string    `gorm:"type:text;not null" json:"content"`
	MessageType string    `gorm:"default:'text'" json:"message_type"` // text, image, system
	Timestamp   time.Time `json:"timestamp"`
	Read        bool      `gorm:"default:false" json:"read"`
	ReadAt      time.Time `json:"read_at"`
}

// GenerateChatID creates a unique chat ID for two users
func GenerateChatID(userID1, userID2 uint) string {
	if userID1 < userID2 {
		return strconv.FormatUint(uint64(userID1), 10) + "_" + strconv.FormatUint(uint64(userID2), 10)
	}
	return strconv.FormatUint(uint64(userID2), 10) + "_" + strconv.FormatUint(uint64(userID1), 10)
}