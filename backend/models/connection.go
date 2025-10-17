package models

import (
	"time"
)

type Connection struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	UserID       uint      `gorm:"not null" json:"user_id"`
	TargetUserID uint      `gorm:"not null" json:"target_user_id"`
	Status       string    `gorm:"not null" json:"status"` // pending, accepted, declined, dismissed
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}