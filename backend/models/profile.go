package models

import (
	"time"
)

type Profile struct {
	UserID     uint      `gorm:"primaryKey" json:"user_id"`
	FirstName  string    `json:"first_name"`
	LastName   string    `json:"last_name"`
	Bio        string    `json:"bio"`
	Location   string    `json:"location"`
	Latitude   float64   `json:"latitude"`    // Add this field
	Longitude  float64   `json:"longitude"`   // Add this field
	Interests  string    `json:"interests"`   // JSON string
	Music      string    `json:"music"`
	Food       string    `json:"food"`
	Activities string    `json:"activities"`
	LookingFor string    `json:"looking_for"`
	AvatarURL  string    `json:"avatar_url"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

type InterestsData struct {
	Hobbies     []string `json:"hobbies"`
	MusicGenres []string `json:"music_genres"`
	FoodTypes   []string `json:"food_types"`
	Activities  []string `json:"activities"`
}