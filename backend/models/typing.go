package models

import (
	"time"
)

type TypingStatus struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	UserID    uint      `gorm:"not null;index" json:"user_id"`
	ChatID    string    `gorm:"not null;index" json:"chat_id"`
	IsTyping  bool      `gorm:"not null" json:"is_typing"`
	Timestamp time.Time `json:"timestamp"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// TypingTimeout is the duration after which typing status automatically resets
const TypingTimeout = 3 * time.Second