package handlers

import (
	"database/sql"
	"encoding/json"
	"io"
	"log"
	"matchme/backend/internal/auth"
	"matchme/backend/internal/middleware"
	"matchme/backend/internal/models"
	"matchme/backend/internal/websocket"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"github.com/lib/pq"
	"golang.org/x/crypto/bcrypt"
)

type Handler struct {
	db  *sql.DB
	hub *websocket.Hub
}

func New(db *sql.DB, hub *websocket.Hub) *Handler {
	return &Handler{db: db, hub: hub}
}

// City coordinates for location selection
var Cities = []models.City{
	{Name: "New York", Latitude: 40.7128, Longitude: -74.0060},
	{Name: "Los Angeles", Latitude: 34.0522, Longitude: -118.2437},
	{Name: "Chicago", Latitude: 41.8781, Longitude: -87.6298},
	{Name: "Houston", Latitude: 29.7604, Longitude: -95.3698},
	{Name: "Phoenix", Latitude: 33.4484, Longitude: -112.0740},
	{Name: "Philadelphia", Latitude: 39.9526, Longitude: -75.1652},
	{Name: "San Antonio", Latitude: 29.4241, Longitude: -98.4936},
	{Name: "San Diego", Latitude: 32.7157, Longitude: -117.1611},
	{Name: "Dallas", Latitude: 32.7767, Longitude: -96.7970},
	{Name: "San Jose", Latitude: 37.3382, Longitude: -121.8863},
	{Name: "Austin", Latitude: 30.2672, Longitude: -97.7431},
	{Name: "Jacksonville", Latitude: 30.3322, Longitude: -81.6557},
	{Name: "Fort Worth", Latitude: 32.7555, Longitude: -97.3308},
	{Name: "Columbus", Latitude: 39.9612, Longitude: -82.9988},
	{Name: "Charlotte", Latitude: 35.2271, Longitude: -80.8431},
	{Name: "San Francisco", Latitude: 37.7749, Longitude: -122.4194},
	{Name: "Indianapolis", Latitude: 39.7684, Longitude: -86.1581},
	{Name: "Seattle", Latitude: 47.6062, Longitude: -122.3321},
	{Name: "Denver", Latitude: 39.7392, Longitude: -104.9903},
	{Name: "Washington DC", Latitude: 38.9072, Longitude: -77.0369},
}

// NEW: Check if user's profile is complete
func (h *Handler) IsProfileComplete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	var isComplete bool
	err := h.db.QueryRow("SELECT COALESCE(is_complete, false) FROM profiles WHERE user_id = $1", userID).Scan(&isComplete)
	if err != nil {
		// If no profile exists, it's not complete
		isComplete = false
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"is_complete": isComplete,
	})
}

// NEW: Get sent connection requests
func (h *Handler) GetSentConnectionRequests(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	rows, err := h.db.Query(`
		SELECT id, requester_id, receiver_id, status, created_at
		FROM connections
		WHERE requester_id = $1 AND status = 'pending'
		ORDER BY created_at DESC
	`, userID)

	if err != nil {
		http.Error(w, "Error fetching sent connection requests", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var requests []models.Connection
	for rows.Next() {
		var req models.Connection
		if err := rows.Scan(&req.ID, &req.RequesterID, &req.ReceiverID, &req.Status, &req.CreatedAt); err != nil {
			continue
		}
		requests = append(requests, req)
	}

	if requests == nil {
		requests = []models.Connection{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(requests)
}

// NEW: Cancel sent connection request
func (h *Handler) CancelConnectionRequest(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	receiverID := vars["id"]

	result, err := h.db.Exec(`
		DELETE FROM connections
		WHERE requester_id = $1 AND receiver_id = $2 AND status = 'pending'
	`, userID, receiverID)

	if err != nil {
		http.Error(w, "Error canceling connection request", http.StatusInternalServerError)
		return
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		http.Error(w, "Connection request not found", http.StatusNotFound)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Connection request canceled"})
}

// GetCities returns the list of available cities for location selection
func (h *Handler) GetCities(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"cities": Cities,
	})
}

// SetLocationFromList allows users to set location by selecting from city list
func (h *Handler) SetLocationFromList(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	var req struct {
		CityName string `json:"city_name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	// Find the selected city
	var selectedCity *models.City
	for _, city := range Cities {
		if strings.EqualFold(city.Name, req.CityName) {
			selectedCity = &city
			break
		}
	}

	if selectedCity == nil {
		http.Error(w, "Invalid city selection", http.StatusBadRequest)
		return
	}

	// Update profile with selected city coordinates
	_, err := h.db.Exec(`
		UPDATE profiles 
		SET latitude = $1, longitude = $2, updated_at = CURRENT_TIMESTAMP
		WHERE user_id = $3
	`, selectedCity.Latitude, selectedCity.Longitude, userID)

	if err != nil {
		log.Printf("Error updating location from list: %v", err)
		http.Error(w, "Error updating location", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message":   "Location updated successfully",
		"city":      selectedCity.Name,
		"latitude":  selectedCity.Latitude,
		"longitude": selectedCity.Longitude,
	})
}

// GetMyLocation returns the current user's location information
func (h *Handler) GetMyLocation(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	var latitude, longitude *float64
	var cityName *string
	
	err := h.db.QueryRow(`
		SELECT latitude, longitude
		FROM profiles 
		WHERE user_id = $1
	`, userID).Scan(&latitude, &longitude)

	if err != nil {
		// Return empty location if not set
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"city_name": nil,
			"latitude":  nil,
			"longitude": nil,
		})
		return
	}

	// Find the closest city name
	if latitude != nil && longitude != nil {
		closestCity := h.findClosestCity(*latitude, *longitude)
		cityName = &closestCity.Name
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"city_name": cityName,
		"latitude":  latitude,
		"longitude": longitude,
	})
}

// findClosestCity finds the closest city to the given coordinates
func (h *Handler) findClosestCity(lat, lon float64) models.City {
	var closestCity models.City
	minDistance := math.MaxFloat64

	for _, city := range Cities {
		distance := haversineDistance(lat, lon, city.Latitude, city.Longitude)
		if distance < minDistance {
			minDistance = distance
			closestCity = city
		}
	}

	return closestCity
}

// haversineDistance calculates the distance between two coordinates in kilometers
func haversineDistance(lat1, lon1, lat2, lon2 float64) float64 {
	const R = 6371 // Earth radius in kilometers

	dLat := (lat2 - lat1) * math.Pi / 180
	dLon := (lon2 - lon1) * math.Pi / 180

	lat1 = lat1 * math.Pi / 180
	lat2 = lat2 * math.Pi / 180

	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Sin(dLon/2)*math.Sin(dLon/2)*math.Cos(lat1)*math.Cos(lat2)
	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))

	return R * c
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	var req models.RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if req.Email == "" || req.Password == "" {
		http.Error(w, "Email and password are required", http.StatusBadRequest)
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		http.Error(w, "Error hashing password", http.StatusInternalServerError)
		return
	}

	var userID string
	err = h.db.QueryRow(
		"INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id",
		req.Email, string(hashedPassword),
	).Scan(&userID)

	if err != nil {
		if strings.Contains(err.Error(), "duplicate") {
			http.Error(w, "Email already exists", http.StatusConflict)
			return
		}
		http.Error(w, "Error creating user", http.StatusInternalServerError)
		return
	}

	token, err := auth.GenerateToken(userID)
	if err != nil {
		http.Error(w, "Error generating token", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"token":   token,
		"user_id": userID,
	})
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req models.LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	var userID, passwordHash string
	err := h.db.QueryRow("SELECT id, password_hash FROM users WHERE email = $1", req.Email).Scan(&userID, &passwordHash)
	if err != nil {
		http.Error(w, "Invalid credentials", http.StatusUnauthorized)
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(req.Password)); err != nil {
		http.Error(w, "Invalid credentials", http.StatusUnauthorized)
		return
	}

	token, err := auth.GenerateToken(userID)
	if err != nil {
		http.Error(w, "Error generating token", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"token":   token,
		"user_id": userID,
	})
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Logged out successfully"})
}

func (h *Handler) GetMe(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	h.getUserByID(w, r, userID, userID)
}

func (h *Handler) GetMyProfile(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	h.getUserProfile(w, r, userID, userID)
}

func (h *Handler) GetMyBio(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	h.getUserBio(w, r, userID, userID)
}

func (h *Handler) GetUser(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	targetUserID := vars["id"]
	currentUserID := middleware.GetUserID(r)

	h.getUserByID(w, r, targetUserID, currentUserID)
}

func (h *Handler) GetUserProfile(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	targetUserID := vars["id"]
	currentUserID := middleware.GetUserID(r)

	h.getUserProfile(w, r, targetUserID, currentUserID)
}

func (h *Handler) GetUserBio(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	targetUserID := vars["id"]
	currentUserID := middleware.GetUserID(r)

	h.getUserBio(w, r, targetUserID, currentUserID)
}

func (h *Handler) getUserByID(w http.ResponseWriter, r *http.Request, targetUserID, currentUserID string) {
	if !h.canViewProfile(currentUserID, targetUserID) {
		http.NotFound(w, r)
		return
	}

	var username string
	var profilePicture *string
	err := h.db.QueryRow(`
		SELECT COALESCE(p.username, u.id::text), u.profile_picture
		FROM users u
		LEFT JOIN profiles p ON u.id = p.user_id
		WHERE u.id = $1
	`, targetUserID).Scan(&username, &profilePicture)

	if err != nil {
		http.NotFound(w, r)
		return
	}

	// Use proper placeholder image if no profile picture is set
	if profilePicture == nil || *profilePicture == "" {
		defaultAvatar := "/uploads/default-avatar.png"
		profilePicture = &defaultAvatar
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(models.UserResponse{
		ID:             targetUserID,
		Username:       username,
		ProfilePicture: profilePicture,
	})
}

func (h *Handler) getUserProfile(w http.ResponseWriter, r *http.Request, targetUserID, currentUserID string) {
	isOwnProfile := currentUserID == targetUserID
	
	if !isOwnProfile && !h.canViewProfile(currentUserID, targetUserID) {
		http.NotFound(w, r)
		return
	}

	var profile models.ProfileResponse
	
	if isOwnProfile {
		var username, firstName, lastName, aboutMe sql.NullString
		var latitude, longitude sql.NullFloat64
		
		err := h.db.QueryRow(`
			SELECT COALESCE(p.user_id::text, u.id::text), 
			       COALESCE(p.username, u.id::text), 
			       p.first_name, p.last_name, p.about_me, p.latitude, p.longitude
			FROM users u
			LEFT JOIN profiles p ON u.id = p.user_id
			WHERE u.id = $1
		`, targetUserID).Scan(&profile.ID, &username, &firstName, 
			&lastName, &aboutMe, &latitude, &longitude)

		if err != nil {
			if err == sql.ErrNoRows {
				profile.ID = targetUserID
				profile.Username = targetUserID
			} else {
				log.Printf("Error getting own profile: %v", err)
				http.NotFound(w, r)
				return
			}
		} else {
			profile.Username = username.String
			if firstName.Valid {
				profile.FirstName = &firstName.String
			}
			if lastName.Valid {
				profile.LastName = &lastName.String
			}
			if aboutMe.Valid {
				profile.AboutMe = &aboutMe.String
			}
			if latitude.Valid {
				profile.Latitude = &latitude.Float64
			}
			if longitude.Valid {
				profile.Longitude = &longitude.Float64
			}
		}
	} else {
		var firstName, lastName, aboutMe sql.NullString
		var latitude, longitude sql.NullFloat64
		
		err := h.db.QueryRow(`
			SELECT p.user_id, p.username, p.first_name, p.last_name, p.about_me, p.latitude, p.longitude
			FROM profiles p
			WHERE p.user_id = $1 AND p.is_complete = true
		`, targetUserID).Scan(&profile.ID, &profile.Username, &firstName, 
			&lastName, &aboutMe, &latitude, &longitude)

		if err != nil {
			if err == sql.ErrNoRows {
				http.NotFound(w, r)
				return
			}
			log.Printf("Error getting other user profile: %v", err)
			http.NotFound(w, r)
			return
		}
		
		if firstName.Valid {
			profile.FirstName = &firstName.String
		}
		if lastName.Valid {
			profile.LastName = &lastName.String
		}
		if aboutMe.Valid {
			profile.AboutMe = &aboutMe.String
		}
		if latitude.Valid {
			profile.Latitude = &latitude.Float64
		}
		if longitude.Valid {
			profile.Longitude = &longitude.Float64
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(profile)
}

func (h *Handler) getUserBio(w http.ResponseWriter, r *http.Request, targetUserID, currentUserID string) {
	isOwnBio := currentUserID == targetUserID
	
	if !isOwnBio && !h.canViewProfile(currentUserID, targetUserID) {
		http.NotFound(w, r)
		return
	}

	var bio models.BioResponse
	var query string
	if isOwnBio {
		query = `
			SELECT p.user_id, p.interests, p.hobbies, p.music_genres, p.food_types, p.latitude, p.longitude, p.max_radius_km, p.looking_for
			FROM profiles p
			JOIN users u ON p.user_id = u.id
			WHERE p.user_id = $1
		`
	} else {
		query = `
			SELECT p.user_id, p.interests, p.hobbies, p.music_genres, p.food_types, p.latitude, p.longitude, p.max_radius_km, p.looking_for
			FROM profiles p
			JOIN users u ON p.user_id = u.id
			WHERE p.user_id = $1 AND p.is_complete = true
		`
	}
	
	err := h.db.QueryRow(query, targetUserID).Scan(&bio.ID, pq.Array(&bio.Interests), pq.Array(&bio.Hobbies), 
		pq.Array(&bio.MusicGenres), pq.Array(&bio.FoodTypes), &bio.Latitude, &bio.Longitude, &bio.MaxRadiusKm, pq.Array(&bio.LookingFor))

	if err != nil {
		if isOwnBio && err == sql.ErrNoRows {
			bio.ID = targetUserID
			bio.Interests = []string{}
			bio.Hobbies = []string{}
			bio.MusicGenres = []string{}
			bio.FoodTypes = []string{}
			bio.LookingFor = []string{}
		} else {
			http.NotFound(w, r)
			return
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(bio)
}

func (h *Handler) canViewProfile(viewerID, targetID string) bool {
	if viewerID == targetID {
		return true
	}

	var hasConnection bool
	err := h.db.QueryRow(`
		SELECT EXISTS(
			SELECT 1 FROM connections
			WHERE ((requester_id = $1 AND receiver_id = $2)
			   OR (requester_id = $2 AND receiver_id = $1))
			  AND status IN ('pending', 'accepted')
		)
	`, viewerID, targetID).Scan(&hasConnection)
	
	if err == nil && hasConnection {
		return true
	}

	var viewerComplete, targetComplete bool
	h.db.QueryRow("SELECT COALESCE(is_complete, false) FROM profiles WHERE user_id = $1", viewerID).Scan(&viewerComplete)
	h.db.QueryRow("SELECT COALESCE(is_complete, false) FROM profiles WHERE user_id = $1", targetID).Scan(&targetComplete)
	
	if !viewerComplete || !targetComplete {
		return false
	}

	return h.isRecommendedUser(viewerID, targetID)
}

func (h *Handler) isRecommendedUser(viewerID, targetID string) bool {
	var myProfile models.Profile
	err := h.db.QueryRow(`
		SELECT user_id, interests, hobbies, music_genres, food_types, latitude, longitude, max_radius_km, looking_for
		FROM profiles WHERE user_id = $1 AND is_complete = true
	`, viewerID).Scan(&myProfile.UserID, pq.Array(&myProfile.Interests), pq.Array(&myProfile.Hobbies),
		pq.Array(&myProfile.MusicGenres), pq.Array(&myProfile.FoodTypes), &myProfile.Latitude, &myProfile.Longitude, &myProfile.MaxRadiusKm, pq.Array(&myProfile.LookingFor))

	if err != nil {
		return false
	}

	var targetProfile models.Profile
	err = h.db.QueryRow(`
		SELECT user_id, interests, hobbies, music_genres, food_types, latitude, longitude, max_radius_km, looking_for
		FROM profiles WHERE user_id = $1 AND is_complete = true
	`, targetID).Scan(&targetProfile.UserID, pq.Array(&targetProfile.Interests), pq.Array(&targetProfile.Hobbies),
		pq.Array(&targetProfile.MusicGenres), pq.Array(&targetProfile.FoodTypes), &targetProfile.Latitude, &targetProfile.Longitude, &targetProfile.MaxRadiusKm, pq.Array(&targetProfile.LookingFor))

	if err != nil {
		return false
	}

	if myProfile.Latitude == nil || myProfile.Longitude == nil || targetProfile.Latitude == nil || targetProfile.Longitude == nil {
		return false
	}

	distance := haversineDistance(*myProfile.Latitude, *myProfile.Longitude, *targetProfile.Latitude, *targetProfile.Longitude)
	
	if distance > float64(myProfile.MaxRadiusKm) || distance > float64(targetProfile.MaxRadiusKm) {
		return false
	}

	var hasConnection bool
	h.db.QueryRow(`
		SELECT EXISTS(
			SELECT 1 FROM connections
			WHERE (requester_id = $1 AND receiver_id = $2)
			   OR (requester_id = $2 AND receiver_id = $1)
		)
	`, viewerID, targetID).Scan(&hasConnection)

	if hasConnection {
		return false
	}

	var dismissed bool
	h.db.QueryRow(`
		SELECT EXISTS(
			SELECT 1 FROM dismissals WHERE user_id = $1 AND dismissed_id = $2
		)
	`, viewerID, targetID).Scan(&dismissed)

	if dismissed {
		return false
	}

	score := h.calculateMatchScore(myProfile, targetProfile)
	return score >= 0.1
}

func (h *Handler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	var req models.ProfileUpdateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if req.Username == "" {
		http.Error(w, "Username is required", http.StatusBadRequest)
		return
	}

	maxRadiusKm := 50
	if req.MaxRadiusKm != nil {
		maxRadiusKm = *req.MaxRadiusKm
	}

	points := 0
	biographicalFields := []int{
		countNonEmptyStrings(req.Interests),
		countNonEmptyStrings(req.Hobbies),
		countNonEmptyStrings(req.MusicGenres),
		countNonEmptyStrings(req.FoodTypes),
		countNonEmptyStrings(req.LookingFor),
	}
	
	for _, count := range biographicalFields {
		if count > 0 {
			points++
		}
	}
	
	if req.FirstName != nil && *req.FirstName != "" {
		points++
	}
	if req.LastName != nil && *req.LastName != "" {
		points++
	}
	if req.AboutMe != nil && *req.AboutMe != "" {
		points++
	}
	if req.Latitude != nil && req.Longitude != nil {
		points++
	}
	
	isComplete := points >= 5

	var profileExists bool
	h.db.QueryRow("SELECT EXISTS(SELECT 1 FROM profiles WHERE user_id = $1)", userID).Scan(&profileExists)

	var err error
	if profileExists {
		_, err = h.db.Exec(`
			UPDATE profiles SET
				username = $1,
				first_name = $2,
				last_name = $3,
				about_me = $4,
				interests = $5,
				hobbies = $6,
				music_genres = $7,
				food_types = $8,
				latitude = $9,
				longitude = $10,
				max_radius_km = $11,
				looking_for = $12,
				is_complete = $13,
				updated_at = CURRENT_TIMESTAMP
			WHERE user_id = $14
		`, req.Username, req.FirstName, req.LastName, req.AboutMe,
			pq.Array(req.Interests), pq.Array(req.Hobbies), pq.Array(req.MusicGenres), 
			pq.Array(req.FoodTypes), req.Latitude, req.Longitude, maxRadiusKm, 
			pq.Array(req.LookingFor), isComplete, userID)
	} else {
		_, err = h.db.Exec(`
			INSERT INTO profiles (user_id, username, first_name, last_name, about_me, interests, hobbies, music_genres, food_types, latitude, longitude, max_radius_km, looking_for, is_complete)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
		`, userID, req.Username, req.FirstName, req.LastName, req.AboutMe,
			pq.Array(req.Interests), pq.Array(req.Hobbies), pq.Array(req.MusicGenres), 
			pq.Array(req.FoodTypes), req.Latitude, req.Longitude, maxRadiusKm, 
			pq.Array(req.LookingFor), isComplete)
	}

	if err != nil {
		log.Printf("Error updating profile: %v", err)
		http.Error(w, "Error updating profile", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Profile updated successfully"})
}

func countNonEmptyStrings(arr []string) int {
	count := 0
	for _, item := range arr {
		if strings.TrimSpace(item) != "" {
			count++
		}
	}
	return count
}

func (h *Handler) UpdateLocation(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	var req models.LocationRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if req.Latitude < -90 || req.Latitude > 90 || req.Longitude < -180 || req.Longitude > 180 {
		http.Error(w, "Invalid coordinates", http.StatusBadRequest)
		return
	}

	_, err := h.db.Exec(`
		UPDATE profiles 
		SET latitude = $1, longitude = $2, updated_at = CURRENT_TIMESTAMP
		WHERE user_id = $3
	`, req.Latitude, req.Longitude, userID)

	if err != nil {
		log.Printf("Error updating location: %v", err)
		http.Error(w, "Error updating location", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Location updated successfully"})
}

func (h *Handler) UploadProfilePicture(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	if err := r.ParseMultipartForm(10 << 20); err != nil {
		http.Error(w, "File too large", http.StatusBadRequest)
		return
	}

	file, header, err := r.FormFile("picture")
	if err != nil {
		http.Error(w, "Error retrieving file", http.StatusBadRequest)
		return
	}
	defer file.Close()

	ext := filepath.Ext(header.Filename)
	if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".gif" {
		http.Error(w, "Invalid file type. Only jpg, jpeg, png, and gif are allowed", http.StatusBadRequest)
		return
	}

	if err := os.MkdirAll("uploads", 0755); err != nil {
		http.Error(w, "Error creating upload directory", http.StatusInternalServerError)
		return
	}

	defaultAvatarPath := "uploads/default-avatar.png"
	if _, err := os.Stat(defaultAvatarPath); os.IsNotExist(err) {
		defaultFile, err := os.Create(defaultAvatarPath)
		if err == nil {
			defaultFile.Close()
		}
	}

	filename := uuid.New().String() + ext
	filepath := filepath.Join("uploads", filename)

	dst, err := os.Create(filepath)
	if err != nil {
		http.Error(w, "Error saving file", http.StatusInternalServerError)
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		http.Error(w, "Error saving file", http.StatusInternalServerError)
		return
	}

	pictureURL := "/uploads/" + filename

	_, err = h.db.Exec("UPDATE users SET profile_picture = $1 WHERE id = $2", pictureURL, userID)
	if err != nil {
		http.Error(w, "Error updating profile picture", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"profile_picture": pictureURL})
}

func (h *Handler) DeleteProfilePicture(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	_, err := h.db.Exec("UPDATE users SET profile_picture = NULL WHERE id = $1", userID)
	if err != nil {
		http.Error(w, "Error deleting profile picture", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Profile picture deleted"})
}

func (h *Handler) GetRecommendations(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	var isComplete bool
	err := h.db.QueryRow("SELECT COALESCE(is_complete, false) FROM profiles WHERE user_id = $1", userID).Scan(&isComplete)
	if err != nil {
		isComplete = false
	}
	
	if !isComplete {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(models.RecommendationsResponse{IDs: []string{}})
		return
	}

	var myProfile models.Profile
	err = h.db.QueryRow(`
		SELECT user_id, interests, hobbies, music_genres, food_types, latitude, longitude, max_radius_km, looking_for
		FROM profiles WHERE user_id = $1 AND is_complete = true
	`, userID).Scan(&myProfile.UserID, pq.Array(&myProfile.Interests), pq.Array(&myProfile.Hobbies),
		pq.Array(&myProfile.MusicGenres), pq.Array(&myProfile.FoodTypes), &myProfile.Latitude, &myProfile.Longitude, &myProfile.MaxRadiusKm, pq.Array(&myProfile.LookingFor))

	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(models.RecommendationsResponse{IDs: []string{}})
		return
	}

	rows, err := h.db.Query(`
		SELECT p.user_id, p.interests, p.hobbies, p.music_genres, p.food_types, p.latitude, p.longitude, p.max_radius_km, p.looking_for
		FROM profiles p
		WHERE p.user_id != $1
		  AND p.is_complete = true
		  AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL
		  AND earth_distance(ll_to_earth($2, $3), ll_to_earth(p.latitude, p.longitude)) <= ($4 * 1000)
		  AND earth_distance(ll_to_earth($2, $3), ll_to_earth(p.latitude, p.longitude)) <= (p.max_radius_km * 1000)
		  AND NOT EXISTS (
				SELECT 1 FROM connections c
				WHERE (c.requester_id = $1 AND c.receiver_id = p.user_id)
					   OR (c.receiver_id = $1 AND c.requester_id = p.user_id)
		  )
		  AND NOT EXISTS (
				SELECT 1 FROM dismissals d
				WHERE d.user_id = $1 AND d.dismissed_id = p.user_id
		  )
	`, userID, myProfile.Latitude, myProfile.Longitude, myProfile.MaxRadiusKm)

	if err != nil {
		log.Printf("Error fetching recommendations: %v", err)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(models.RecommendationsResponse{IDs: []string{}})
		return
	}
	defer rows.Close()

	type scoredUser struct {
		userID string
		score  float64
		distance float64
	}

	var candidates []scoredUser
	for rows.Next() {
		var profile models.Profile
		if err := rows.Scan(&profile.UserID, pq.Array(&profile.Interests), pq.Array(&profile.Hobbies),
			pq.Array(&profile.MusicGenres), pq.Array(&profile.FoodTypes), &profile.Latitude, &profile.Longitude, &profile.MaxRadiusKm, pq.Array(&profile.LookingFor)); err != nil {
			continue
		}

		score := h.calculateMatchScore(myProfile, profile)
		distance := haversineDistance(*myProfile.Latitude, *myProfile.Longitude, *profile.Latitude, *profile.Longitude)
		
		if score >= 0.1 {
			candidates = append(candidates, scoredUser{
				userID: profile.UserID, 
				score: score,
				distance: distance,
			})
		}
	}

	for i := 0; i < len(candidates); i++ {
		for j := i + 1; j < len(candidates); j++ {
			if candidates[i].score < candidates[j].score || 
			   (candidates[i].score == candidates[j].score && candidates[i].distance > candidates[j].distance) {
				candidates[i], candidates[j] = candidates[j], candidates[i]
			}
		}
	}

	var ids []string
	limit := 10
	if len(candidates) < limit {
		limit = len(candidates)
	}
	for i := 0; i < limit; i++ {
		ids = append(ids, candidates[i].userID)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(models.RecommendationsResponse{IDs: ids})
}

func (h *Handler) calculateMatchScore(myProfile, otherProfile models.Profile) float64 {
	var score float64

	interestsMatch := calculateArrayOverlap(myProfile.Interests, otherProfile.Interests)
	hobbiesMatch := calculateArrayOverlap(myProfile.Hobbies, otherProfile.Hobbies)
	musicMatch := calculateArrayOverlap(myProfile.MusicGenres, otherProfile.MusicGenres)
	foodMatch := calculateArrayOverlap(myProfile.FoodTypes, otherProfile.FoodTypes)

	score += interestsMatch * 0.3
	score += hobbiesMatch * 0.3
	score += musicMatch * 0.2
	score += foodMatch * 0.1

	myLookingForMatch := calculateArrayOverlap(myProfile.LookingFor, otherProfile.LookingFor)
	theirLookingForMatch := calculateArrayOverlap(otherProfile.LookingFor, myProfile.LookingFor)
	score += (myLookingForMatch + theirLookingForMatch) * 0.05

	return score
}

func calculateArrayOverlap(arr1, arr2 []string) float64 {
	if len(arr1) == 0 && len(arr2) == 0 {
		return 0
	}

	if len(arr1) == 0 || len(arr2) == 0 {
		return 0
	}

	set := make(map[string]bool)
	for _, item := range arr1 {
		set[strings.ToLower(item)] = true
	}

	matches := 0
	for _, item := range arr2 {
		if set[strings.ToLower(item)] {
			matches++
		}
	}

	return float64(matches) / float64(len(arr1)+len(arr2)-matches)
}

func (h *Handler) DismissRecommendation(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	dismissedID := vars["id"]

	_, err := h.db.Exec(`
		INSERT INTO dismissals (user_id, dismissed_id) VALUES ($1, $2)
		ON CONFLICT (user_id, dismissed_id) DO NOTHING
	`, userID, dismissedID)

	if err != nil {
		http.Error(w, "Error dismissing recommendation", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Recommendation dismissed"})
}

func (h *Handler) GetConnections(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	rows, err := h.db.Query(`
		SELECT CASE
			WHEN requester_id = $1 THEN receiver_id
			ELSE requester_id
		END as connection_id
		FROM connections
		WHERE (requester_id = $1 OR receiver_id = $1) AND status = 'accepted'
	`, userID)

	if err != nil {
		http.Error(w, "Error fetching connections", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			continue
		}
		ids = append(ids, id)
	}

	if ids == nil {
		ids = []string{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(models.ConnectionsResponse{IDs: ids})
}

func (h *Handler) GetConnectionRequests(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	rows, err := h.db.Query(`
		SELECT id, requester_id, receiver_id, status, created_at
		FROM connections
		WHERE receiver_id = $1 AND status = 'pending'
		ORDER BY created_at DESC
	`, userID)

	if err != nil {
		http.Error(w, "Error fetching connection requests", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var requests []models.Connection
	for rows.Next() {
		var req models.Connection
		if err := rows.Scan(&req.ID, &req.RequesterID, &req.ReceiverID, &req.Status, &req.CreatedAt); err != nil {
			continue
		}
		requests = append(requests, req)
	}

	if requests == nil {
		requests = []models.Connection{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(requests)
}

func (h *Handler) SendConnectionRequest(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	receiverID := vars["id"]

	if userID == receiverID {
		http.Error(w, "Cannot send connection request to yourself", http.StatusBadRequest)
		return
	}

	var receiverComplete bool
	err := h.db.QueryRow("SELECT COALESCE(is_complete, false) FROM profiles WHERE user_id = $1", receiverID).Scan(&receiverComplete)
	if err != nil || !receiverComplete {
		http.Error(w, "User not found or profile not complete", http.StatusNotFound)
		return
	}

	var existingRequest bool
	h.db.QueryRow(`
		SELECT EXISTS(
			SELECT 1 FROM connections 
			WHERE ((requester_id = $1 AND receiver_id = $2) OR (requester_id = $2 AND receiver_id = $1))
		)
	`, userID, receiverID).Scan(&existingRequest)

	if existingRequest {
		http.Error(w, "Connection request already exists", http.StatusConflict)
		return
	}

	_, err = h.db.Exec(`
		INSERT INTO connections (requester_id, receiver_id, status)
		VALUES ($1, $2, 'pending')
	`, userID, receiverID)

	if err != nil {
		if strings.Contains(err.Error(), "duplicate") {
			http.Error(w, "Connection request already exists", http.StatusConflict)
			return
		}
		http.Error(w, "Error sending connection request", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Connection request sent"})
}

func (h *Handler) AcceptConnectionRequest(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	requesterID := vars["id"]

	result, err := h.db.Exec(`
		UPDATE connections
		SET status = 'accepted', updated_at = CURRENT_TIMESTAMP
		WHERE requester_id = $1 AND receiver_id = $2 AND status = 'pending'
	`, requesterID, userID)

	if err != nil {
		http.Error(w, "Error accepting connection request", http.StatusInternalServerError)
		return
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		http.Error(w, "Connection request not found", http.StatusNotFound)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Connection request accepted"})
}

func (h *Handler) RejectConnectionRequest(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	requesterID := vars["id"]

	result, err := h.db.Exec(`
		UPDATE connections
		SET status = 'rejected', updated_at = CURRENT_TIMESTAMP
		WHERE requester_id = $1 AND receiver_id = $2 AND status = 'pending'
	`, requesterID, userID)

	if err != nil {
		http.Error(w, "Error rejecting connection request", http.StatusInternalServerError)
		return
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		http.Error(w, "Connection request not found", http.StatusNotFound)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Connection request rejected"})
}

func (h *Handler) Disconnect(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	otherUserID := vars["id"]

	result, err := h.db.Exec(`
		DELETE FROM connections
		WHERE ((requester_id = $1 AND receiver_id = $2) OR (requester_id = $2 AND receiver_id = $1))
		  AND status = 'accepted'
	`, userID, otherUserID)

	if err != nil {
		http.Error(w, "Error disconnecting", http.StatusInternalServerError)
		return
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		http.Error(w, "Connection not found", http.StatusNotFound)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Disconnected successfully"})
}

func (h *Handler) GetChats(w http.ResponseWriter, r *http.Request) {
    userID := middleware.GetUserID(r)
    
    log.Printf("[GetChats] Fetching chats for user: %s", userID)

    rows, err := h.db.Query(`
        WITH user_connections AS (
            SELECT CASE
                WHEN requester_id = $1 THEN receiver_id
                ELSE requester_id
            END as connected_user_id
            FROM connections
            WHERE (requester_id = $1 OR receiver_id = $1) AND status = 'accepted'
        ),
        latest_messages AS (
            SELECT DISTINCT ON (
                CASE
                    WHEN sender_id = $1 THEN receiver_id
                    ELSE sender_id
                END
            )
            CASE WHEN sender_id = $1 THEN receiver_id ELSE sender_id END as other_user_id,
            content as last_message,
            created_at as last_message_at
            FROM messages
            WHERE sender_id = $1 OR receiver_id = $1
            ORDER BY
                CASE WHEN sender_id = $1 THEN receiver_id ELSE sender_id END,
                created_at DESC
        ),
        unread_counts AS (
            SELECT sender_id as other_user_id, COUNT(*) as unread_count
            FROM messages
            WHERE receiver_id = $1 AND read = false
            GROUP BY sender_id
        )
        SELECT
            uc.connected_user_id,
            COALESCE(p.username, u.id::text),
            COALESCE(u.profile_picture, '/uploads/default-avatar.png'),
            lm.last_message,
            lm.last_message_at,
            COALESCE(uc_unread.unread_count, 0)
        FROM user_connections uc
        JOIN users u ON u.id = uc.connected_user_id
        LEFT JOIN profiles p ON p.user_id = uc.connected_user_id
        LEFT JOIN latest_messages lm ON lm.other_user_id = uc.connected_user_id
        LEFT JOIN unread_counts uc_unread ON uc_unread.other_user_id = uc.connected_user_id
        ORDER BY lm.last_message_at DESC NULLS LAST, u.id
    `, userID)

    if err != nil {
        log.Printf("[GetChats] Database query error: %v", err)
        http.Error(w, "Error fetching chats", http.StatusInternalServerError)
        return
    }
    defer rows.Close()

    type ChatPreview struct {
        UserID       string  `json:"user_id"`
        Username     string  `json:"username"`
        ProfilePicture string `json:"profile_picture"`
        LastMessage  *string `json:"last_message"`
        LastMessageAt *string `json:"last_message_at"`
        UnreadCount  int     `json:"unread_count"`
        IsOnline     bool    `json:"is_online"`
    }

    var chats []ChatPreview
    for rows.Next() {
        var chat ChatPreview
        var lastMessage *string
        var lastMessageAt *string
        
        if err := rows.Scan(&chat.UserID, &chat.Username, &chat.ProfilePicture,
            &lastMessage, &lastMessageAt, &chat.UnreadCount); err != nil {
            log.Printf("[GetChats] Row scan error: %v", err)
            continue
        }
        
        chat.LastMessage = lastMessage
        chat.LastMessageAt = lastMessageAt
        chat.IsOnline = h.hub.IsUserOnline(chat.UserID)
        
        chats = append(chats, chat)
    }

    if err = rows.Err(); err != nil {
        log.Printf("[GetChats] Rows iteration error: %v", err)
        http.Error(w, "Error reading chat data", http.StatusInternalServerError)
        return
    }

    if chats == nil {
        chats = []ChatPreview{}
    }

    log.Printf("[GetChats] Successfully fetched %d chats for user: %s", len(chats), userID)

    w.Header().Set("Content-Type", "application/json")
    json.NewEncoder(w).Encode(map[string]interface{}{
        "chats": chats,
    })
}

func (h *Handler) GetChatMessages(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	otherUserID := vars["id"]

	var connected bool
	err := h.db.QueryRow(`
		SELECT EXISTS(
			SELECT 1 FROM connections
			WHERE ((requester_id = $1 AND receiver_id = $2) OR (requester_id = $2 AND receiver_id = $1))
			  AND status = 'accepted'
		)
	`, userID, otherUserID).Scan(&connected)

	if err != nil || !connected {
		http.Error(w, "Not connected with this user", http.StatusForbidden)
		return
	}

	page := 1
	limit := 50
	if pageStr := r.URL.Query().Get("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}
	if limitStr := r.URL.Query().Get("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}

	offset := (page - 1) * limit

	rows, err := h.db.Query(`
		SELECT id, sender_id, receiver_id, content, read, created_at
		FROM messages
		WHERE (sender_id = $1 AND receiver_id = $2) OR (sender_id = $2 AND receiver_id = $1)
		ORDER BY created_at DESC
		LIMIT $3 OFFSET $4
	`, userID, otherUserID, limit, offset)

	if err != nil {
		http.Error(w, "Error fetching messages", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var messages []models.Message
	for rows.Next() {
		var msg models.Message
		if err := rows.Scan(&msg.ID, &msg.SenderID, &msg.ReceiverID, &msg.Content, &msg.Read, &msg.CreatedAt); err != nil {
			continue
		}
		messages = append(messages, msg)
	}

	for i, j := 0, len(messages)-1; i < j; i, j = i+1, j-1 {
		messages[i], messages[j] = messages[j], messages[i]
	}

	if messages == nil {
		messages = []models.Message{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"messages": messages,
		"page":     page,
		"limit":    limit,
	})
}

func (h *Handler) SendChatMessage(w http.ResponseWriter, r *http.Request) {
    userID := middleware.GetUserID(r)
    vars := mux.Vars(r)
    receiverID := vars["id"]

    if receiverID == "" {
        http.Error(w, "Missing receiver ID", http.StatusBadRequest)
        return
    }

    var req struct {
        Content string `json:"content"`
    }
    if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
        http.Error(w, "Invalid request body", http.StatusBadRequest)
        return
    }

    if req.Content == "" {
        http.Error(w, "Message content cannot be empty", http.StatusBadRequest)
        return
    }

    log.Printf("[SendChatMessage] User %s sending message to %s", userID, receiverID)

    var messageID string
    var createdAt time.Time
    err := h.db.QueryRow(`
        INSERT INTO messages (id, sender_id, receiver_id, content, created_at, read)
        VALUES ($1, $2, $3, $4, NOW(), false)
        RETURNING id, created_at
    `, uuid.New().String(), userID, receiverID, req.Content).Scan(&messageID, &createdAt)

    if err != nil {
        log.Printf("[SendChatMessage] Database error: %v", err)
        http.Error(w, "Failed to save message", http.StatusInternalServerError)
        return
    }

    message := models.Message{
        ID:         messageID,
        SenderID:   userID,
        ReceiverID: receiverID,
        Content:    req.Content,
        CreatedAt:  createdAt,
        Read:       false,
    }

    w.Header().Set("Content-Type", "application/json")
    json.NewEncoder(w).Encode(message)
}

func (h *Handler) MarkMessagesAsRead(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	senderID := vars["id"]

	_, err := h.db.Exec(`
		UPDATE messages
		SET read = true
		WHERE sender_id = $1 AND receiver_id = $2 AND read = false
	`, senderID, userID)

	if err != nil {
		http.Error(w, "Error marking messages as read", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Messages marked as read"})
}

func (h *Handler) GetUserOnlineStatus(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	targetUserID := vars["id"]

	if !h.hub.AreUsersConnected(userID, targetUserID) {
		http.Error(w, "Not connected with this user", http.StatusForbidden)
		return
	}

	isOnline := h.hub.IsUserOnline(targetUserID)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"user_id":   targetUserID,
		"is_online": isOnline,
	})
}