package models

import "time"

// City represents a selectable location
type City struct {
	Name      string  `json:"name"`
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

type User struct {
	ID             string    `json:"id"`
	Email          string    `json:"email"`
	PasswordHash   string    `json:"-"`
	CreatedAt      time.Time `json:"created_at"`
	ProfilePicture *string   `json:"profile_picture"`
}

type Profile struct {
	UserID       string   `json:"user_id"`
	Username     string   `json:"username"`
	FirstName    *string  `json:"first_name"`
	LastName     *string  `json:"last_name"`
	AboutMe      *string  `json:"about_me"`
	Interests    []string `json:"interests"`
	Hobbies      []string `json:"hobbies"`
	MusicGenres  []string `json:"music_genres"`
	FoodTypes    []string `json:"food_types"`
	Latitude     *float64 `json:"latitude,omitempty"`
	Longitude    *float64 `json:"longitude,omitempty"`
	MaxRadiusKm  int      `json:"max_radius_km"`
	LookingFor   []string `json:"looking_for"`
	IsComplete   bool     `json:"is_complete"`
	UpdatedAt    time.Time `json:"updated_at"`
}

type Connection struct {
	ID          string    `json:"id"`
	RequesterID string    `json:"requester_id"`
	ReceiverID  string    `json:"receiver_id"`
	Status      string    `json:"status"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type Message struct {
	ID         string    `json:"id"`
	SenderID   string    `json:"sender_id"`
	ReceiverID string    `json:"receiver_id"`
	Content    string    `json:"content"`
	Read       bool      `json:"read"`
	CreatedAt  time.Time `json:"created_at"`
}

type Dismissal struct {
	UserID      string    `json:"user_id"`
	DismissedID string    `json:"dismissed_id"`
	CreatedAt   time.Time `json:"created_at"`
}

type RegisterRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type ProfileUpdateRequest struct {
	Username    string   `json:"username"`
	FirstName   *string  `json:"first_name"`
	LastName    *string  `json:"last_name"`
	AboutMe     *string  `json:"about_me"`
	Interests   []string `json:"interests"`
	Hobbies     []string `json:"hobbies"`
	MusicGenres []string `json:"music_genres"`
	FoodTypes   []string `json:"food_types"`
	Latitude    *float64 `json:"latitude"`
	Longitude   *float64 `json:"longitude"`
	MaxRadiusKm *int     `json:"max_radius_km"`
	LookingFor  []string `json:"looking_for"`
}

type UserResponse struct {
	ID             string  `json:"id"`
	Username       string  `json:"username"`
	ProfilePicture *string `json:"profile_picture"`
}

type ProfileResponse struct {
	ID        string   `json:"id"`
	Username  string   `json:"username"`
	FirstName *string  `json:"first_name"`
	LastName  *string  `json:"last_name"`
	AboutMe   *string  `json:"about_me"`
	Latitude  *float64 `json:"latitude,omitempty"`
	Longitude *float64 `json:"longitude,omitempty"`
}

type BioResponse struct {
	ID          string   `json:"id"`
	Interests   []string `json:"interests"`
	Hobbies     []string `json:"hobbies"`
	MusicGenres []string `json:"music_genres"`
	FoodTypes   []string `json:"food_types"`
	Latitude    *float64 `json:"latitude,omitempty"`
	Longitude   *float64 `json:"longitude,omitempty"`
	MaxRadiusKm int      `json:"max_radius_km"`
	LookingFor  []string `json:"looking_for"`
}

type RecommendationsResponse struct {
	IDs []string `json:"ids"`
}

type ConnectionsResponse struct {
	IDs []string `json:"ids"`
}

type ChatPreview struct {
	UserID         string     `json:"user_id"`
	Username       string     `json:"username"`
	ProfilePicture *string    `json:"profile_picture"`
	LastMessage    *string    `json:"last_message"`
	LastMessageAt  *time.Time `json:"last_message_at"`
	UnreadCount    int        `json:"unread_count"`
	IsOnline       bool       `json:"is_online"`
}

type WebSocketMessage struct {
	Type      string                 `json:"type"`
	Payload   map[string]interface{} `json:"payload,omitempty"`
}

type LocationRequest struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

type CitySelectionRequest struct {
	CityName string `json:"city_name"`
}