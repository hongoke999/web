package models

import (
	"fmt"
	"time"

	"gorm.io/gorm"
)

type Connection struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	UserID       uint      `gorm:"not null;index" json:"user_id"`
	TargetUserID uint      `gorm:"not null;index" json:"target_user_id"`
	Status       string    `gorm:"size:20;not null;default:'pending'" json:"status"` // "pending", "accepted", "declined", "dismissed"
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

// BeforeCreate hook
func (c *Connection) BeforeCreate(tx *gorm.DB) error {
	c.CreatedAt = time.Now()
	c.UpdatedAt = time.Now()
	return nil
}

// BeforeUpdate hook
func (c *Connection) BeforeUpdate(tx *gorm.DB) error {
	c.UpdatedAt = time.Now()
	return nil
}

// Validate checks if connection is valid
func (c *Connection) Validate() error {
	if c.UserID == c.TargetUserID {
		return fmt.Errorf("cannot connect to yourself")
	}
	
	validStatuses := map[string]bool{
		"pending":  true,
		"accepted": true,
		"declined": true,
		"dismissed": true,
	}
	
	if !validStatuses[c.Status] {
		return fmt.Errorf("invalid connection status")
	}
	
	return nil
}