package models

import (
	"encoding/json"
	"fmt"
	"time"

	"gorm.io/gorm"
)

type Profile struct {
	UserID     uint   `gorm:"primaryKey" json:"user_id"`
	FirstName  string `gorm:"size:100;not null" json:"first_name"`
	LastName   string `gorm:"size:100;not null" json:"last_name"`
	Bio        string `gorm:"type:text" json:"bio"`
	Location   string `gorm:"size:100;not null" json:"location"`
	Interests  string `gorm:"type:text" json:"interests"` // JSON string
	Music      string `gorm:"type:text" json:"music"`
	Food       string `gorm:"type:text" json:"food"`
	Activities string `gorm:"type:text" json:"activities"`
	LookingFor string `gorm:"type:text" json:"looking_for"`
	AvatarURL  string `gorm:"size:500" json:"avatar_url"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

// InterestsData struct for JSON unmarshaling
type InterestsData struct {
	Hobbies     []string `json:"hobbies"`
	MusicGenres []string `json:"music_genres"`
	FoodTypes   []string `json:"food_types"`
	Activities  []string `json:"activities"`
}

// BeforeCreate hook
func (p *Profile) BeforeCreate(tx *gorm.DB) error {
	p.CreatedAt = time.Now()
	p.UpdatedAt = time.Now()
	return nil
}

// BeforeUpdate hook
func (p *Profile) BeforeUpdate(tx *gorm.DB) error {
	p.UpdatedAt = time.Now()
	return nil
}

// GetBiographicalPoints returns count of completed biographical data points
func (p *Profile) GetBiographicalPoints() int {
	points := 0
	if p.FirstName != "" {
		points++
	}
	if p.LastName != "" {
		points++
	}
	if p.Bio != "" {
		points++
	}
	if p.Location != "" {
		points++
	}
	if p.Interests != "" {
		points++
	}
	if p.Music != "" {
		points++
	}
	if p.Food != "" {
		points++
	}
	if p.Activities != "" {
		points++
	}
	if p.LookingFor != "" {
		points++
	}
	return points
}

// ValidateProfile checks if profile meets minimum requirements
func (p *Profile) ValidateProfile() error {
	if p.GetBiographicalPoints() < 5 {
		return fmt.Errorf("profile must have at least 5 biographical data points")
	}
	if p.FirstName == "" {
		return fmt.Errorf("first name is required")
	}
	if p.LastName == "" {
		return fmt.Errorf("last name is required")
	}
	if p.Location == "" {
		return fmt.Errorf("location is required")
	}
	return nil
}

// ParseInterests parses the Interests JSON string into InterestsData
func (p *Profile) ParseInterests() (*InterestsData, error) {
	var interests InterestsData
	if p.Interests != "" {
		if err := json.Unmarshal([]byte(p.Interests), &interests); err != nil {
			return nil, err
		}
	}
	return &interests, nil
}

// ParseLookingFor parses the LookingFor JSON string into string slice
func (p *Profile) ParseLookingFor() ([]string, error) {
	var lookingFor []string
	if p.LookingFor != "" {
		if err := json.Unmarshal([]byte(p.LookingFor), &lookingFor); err != nil {
			return nil, err
		}
	}
	return lookingFor, nil
}