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
	
	var profile models.ProfileResponse
	var profilePicture sql.NullString
	var firstName, lastName, aboutMe sql.NullString
	var latitude, longitude sql.NullFloat64
	
	// Use LEFT JOIN and handle NULL values properly
	err := h.db.QueryRow(`
		SELECT 
			COALESCE(p.user_id::text, u.id::text) as user_id,
			COALESCE(p.username, u.id::text) as username,
			COALESCE(p.first_name, '') as first_name, 
			COALESCE(p.last_name, '') as last_name, 
			COALESCE(p.about_me, '') as about_me, 
			p.latitude, 
			p.longitude, 
			u.profile_picture
		FROM users u
		LEFT JOIN profiles p ON u.id = p.user_id
		WHERE u.id = $1
	`, userID).Scan(
		&profile.ID, 
		&profile.Username, 
		&firstName, 
		&lastName, 
		&aboutMe, 
		&latitude, 
		&longitude, 
		&profilePicture,
	)

	if err != nil {
		log.Printf("Error fetching profile for user %s: %v", userID, err)
		http.Error(w, "Error fetching profile", http.StatusInternalServerError)
		return
	}

	// Handle NULL values
	if firstName.Valid && firstName.String != "" {
		profile.FirstName = &firstName.String
	}
	if lastName.Valid && lastName.String != "" {
		profile.LastName = &lastName.String
	}
	if aboutMe.Valid && aboutMe.String != "" {
		profile.AboutMe = &aboutMe.String
	}
	if latitude.Valid {
		profile.Latitude = &latitude.Float64
	}
	if longitude.Valid {
		profile.Longitude = &longitude.Float64
	}

	// Use placeholder avatar if no profile picture is set
	var profilePicturePtr *string
	if profilePicture.Valid && profilePicture.String != "" {
		profilePicturePtr = &profilePicture.String
	} else {
		placeholder := "👤"
		profilePicturePtr = &placeholder
	}

	// Add profile picture to the response
	profileWithPicture := struct {
		models.ProfileResponse
		ProfilePicture *string `json:"profile_picture"`
	}{
		ProfileResponse: profile,
		ProfilePicture:  profilePicturePtr,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(profileWithPicture)
}

func (h *Handler) GetMyBio(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	
	var bio models.BioResponse
	var profilePicture sql.NullString
	var latitude, longitude sql.NullFloat64
	
	// FIXED: Corrected query to select exactly 9 columns that match the scan parameters
	err := h.db.QueryRow(`
		SELECT 
			COALESCE(p.user_id::text, u.id::text) as user_id,
			COALESCE(p.interests, '{}') as interests,
			COALESCE(p.hobbies, '{}') as hobbies,
			COALESCE(p.music_genres, '{}') as music_genres,
			COALESCE(p.food_types, '{}') as food_types,
			p.latitude, 
			p.longitude, 
			COALESCE(p.max_radius_km, 50) as max_radius_km,
			COALESCE(p.looking_for, '{}') as looking_for
		FROM users u
		LEFT JOIN profiles p ON u.id = p.user_id
		WHERE u.id = $1
	`, userID).Scan(
		&bio.ID, 
		pq.Array(&bio.Interests), 
		pq.Array(&bio.Hobbies),
		pq.Array(&bio.MusicGenres), 
		pq.Array(&bio.FoodTypes),
		&latitude, 
		&longitude, 
		&bio.MaxRadiusKm,
		pq.Array(&bio.LookingFor),
	)

	if err != nil {
		log.Printf("Error fetching bio for user %s: %v", userID, err)
		// For own bio, if error occurs, return empty bio
		bio.ID = userID
		bio.Interests = []string{}
		bio.Hobbies = []string{}
		bio.MusicGenres = []string{}
		bio.FoodTypes = []string{}
		bio.LookingFor = []string{}
		bio.MaxRadiusKm = 50
		profilePicture = sql.NullString{}
		latitude = sql.NullFloat64{}
		longitude = sql.NullFloat64{}
	}

	// Handle NULL location values
	if latitude.Valid {
		bio.Latitude = &latitude.Float64
	}
	if longitude.Valid {
		bio.Longitude = &longitude.Float64
	}

	// Use placeholder avatar if no profile picture is set
	var profilePicturePtr *string
	if profilePicture.Valid && profilePicture.String != "" {
		profilePicturePtr = &profilePicture.String
	} else {
		placeholder := "👤"
		profilePicturePtr = &placeholder
	}

	// Add profile picture to the response
	bioWithPicture := struct {
		models.BioResponse
		ProfilePicture *string `json:"profile_picture"`
	}{
		BioResponse:    bio,
		ProfilePicture: profilePicturePtr,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(bioWithPicture)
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

	var username sql.NullString
	var profilePicture sql.NullString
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

	// Handle NULL username
	usernameStr := targetUserID
	if username.Valid {
		usernameStr = username.String
	}

	// Handle NULL profile picture
	var profilePicturePtr *string
	if profilePicture.Valid && profilePicture.String != "" {
		profilePicturePtr = &profilePicture.String
	} else {
		placeholder := "👤"
		profilePicturePtr = &placeholder
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(models.UserResponse{
		ID:             targetUserID,
		Username:       usernameStr,
		ProfilePicture: profilePicturePtr,
	})
}

func (h *Handler) getUserProfile(w http.ResponseWriter, r *http.Request, targetUserID, currentUserID string) {
	// For own profile, use LEFT JOIN to allow viewing even if profile doesn't exist yet
	// For other users, require profile to exist (INNER JOIN)
	isOwnProfile := currentUserID == targetUserID
	
	if !isOwnProfile && !h.canViewProfile(currentUserID, targetUserID) {
		http.NotFound(w, r)
		return
	}

	var profile models.ProfileResponse
	var profilePicture sql.NullString
	var firstName, lastName, aboutMe sql.NullString
	var latitude, longitude sql.NullFloat64
	var query string
	
	if isOwnProfile {
		// Use LEFT JOIN for own profile - allows viewing even if profile row doesn't exist
		query = `
			SELECT 
				COALESCE(p.user_id::text, u.id::text) as user_id,
				COALESCE(p.username, u.id::text) as username,
				COALESCE(p.first_name, '') as first_name, 
				COALESCE(p.last_name, '') as last_name, 
				COALESCE(p.about_me, '') as about_me, 
				p.latitude, 
				p.longitude, 
				u.profile_picture
			FROM users u
			LEFT JOIN profiles p ON u.id = p.user_id
			WHERE u.id = $1
		`
	} else {
		// Use INNER JOIN for other users - profile must exist
		query = `
			SELECT 
				p.user_id::text, 
				p.username, 
				COALESCE(p.first_name, '') as first_name, 
				COALESCE(p.last_name, '') as last_name, 
				COALESCE(p.about_me, '') as about_me, 
				p.latitude, 
				p.longitude, 
				u.profile_picture
			FROM profiles p
			JOIN users u ON p.user_id = u.id
			WHERE p.user_id = $1
		`
	}
	
	err := h.db.QueryRow(query, targetUserID).Scan(
		&profile.ID, 
		&profile.Username, 
		&firstName, 
		&lastName, 
		&aboutMe, 
		&latitude, 
		&longitude, 
		&profilePicture,
	)

	if err != nil {
		if isOwnProfile && err == sql.ErrNoRows {
			// For own profile, if no row found, return default profile
			profile.ID = targetUserID
			profile.Username = targetUserID
			profilePicture = sql.NullString{}
		} else {
			http.NotFound(w, r)
			return
		}
	}

	// Handle NULL values
	if firstName.Valid && firstName.String != "" {
		profile.FirstName = &firstName.String
	}
	if lastName.Valid && lastName.String != "" {
		profile.LastName = &lastName.String
	}
	if aboutMe.Valid && aboutMe.String != "" {
		profile.AboutMe = &aboutMe.String
	}
	if latitude.Valid {
		profile.Latitude = &latitude.Float64
	}
	if longitude.Valid {
		profile.Longitude = &longitude.Float64
	}

	// Use placeholder avatar if no profile picture is set
	var profilePicturePtr *string
	if profilePicture.Valid && profilePicture.String != "" {
		profilePicturePtr = &profilePicture.String
	} else {
		placeholder := "👤"
		profilePicturePtr = &placeholder
	}

	// Add profile picture to the response
	profileWithPicture := struct {
		models.ProfileResponse
		ProfilePicture *string `json:"profile_picture"`
	}{
		ProfileResponse: profile,
		ProfilePicture:  profilePicturePtr,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(profileWithPicture)
}

func (h *Handler) getUserBio(w http.ResponseWriter, r *http.Request, targetUserID, currentUserID string) {
	// Users can always view their own bio, even if profile is not complete
	// Other users can only view bio if profile is complete (enforced by canViewProfile)
	isOwnBio := currentUserID == targetUserID
	
	if !isOwnBio && !h.canViewProfile(currentUserID, targetUserID) {
		http.NotFound(w, r)
		return
	}

	var bio models.BioResponse
	var profilePicture sql.NullString
	var latitude, longitude sql.NullFloat64
	var query string
	
	if isOwnBio {
		// For own bio, don't require is_complete - use LEFT JOIN
		query = `
			SELECT 
				COALESCE(p.user_id::text, u.id::text) as user_id,
				COALESCE(p.interests, '{}') as interests,
				COALESCE(p.hobbies, '{}') as hobbies,
				COALESCE(p.music_genres, '{}') as music_genres,
				COALESCE(p.food_types, '{}') as food_types,
				p.latitude, 
				p.longitude, 
				COALESCE(p.max_radius_km, 50) as max_radius_km,
				COALESCE(p.looking_for, '{}') as looking_for
			FROM users u
			LEFT JOIN profiles p ON u.id = p.user_id
			WHERE u.id = $1
		`
	} else {
		// For other users' bios, require is_complete = true
		query = `
			SELECT 
				p.user_id::text,
				p.interests,
				p.hobbies,
				p.music_genres,
				p.food_types,
				p.latitude, 
				p.longitude, 
				p.max_radius_km,
				p.looking_for
			FROM profiles p
			JOIN users u ON p.user_id = u.id
			WHERE p.user_id = $1 AND p.is_complete = true
		`
	}
	
	err := h.db.QueryRow(query, targetUserID).Scan(
		&bio.ID, 
		pq.Array(&bio.Interests), 
		pq.Array(&bio.Hobbies),
		pq.Array(&bio.MusicGenres), 
		pq.Array(&bio.FoodTypes),
		&latitude, 
		&longitude, 
		&bio.MaxRadiusKm,
		pq.Array(&bio.LookingFor),
	)

	if err != nil {
		// For own bio, if no row found, return empty bio
		if isOwnBio && err == sql.ErrNoRows {
			bio.ID = targetUserID
			bio.Interests = []string{}
			bio.Hobbies = []string{}
			bio.MusicGenres = []string{}
			bio.FoodTypes = []string{}
			bio.LookingFor = []string{}
			bio.MaxRadiusKm = 50
			profilePicture = sql.NullString{}
			latitude = sql.NullFloat64{}
			longitude = sql.NullFloat64{}
		} else {
			http.NotFound(w, r)
			return
		}
	}

	// Handle NULL location values
	if latitude.Valid {
		bio.Latitude = &latitude.Float64
	}
	if longitude.Valid {
		bio.Longitude = &longitude.Float64
	}

	// Use placeholder avatar if no profile picture is set
	var profilePicturePtr *string
	if profilePicture.Valid && profilePicture.String != "" {
		profilePicturePtr = &profilePicture.String
	} else {
		placeholder := "👤"
		profilePicturePtr = &placeholder
	}

	// Add profile picture to the response
	bioWithPicture := struct {
		models.BioResponse
		ProfilePicture *string `json:"profile_picture"`
	}{
		BioResponse:    bio,
		ProfilePicture: profilePicturePtr,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(bioWithPicture)
}

func (h *Handler) canViewProfile(viewerID, targetID string) bool {
	if viewerID == targetID {
		return true
	}

	var exists bool
	err := h.db.QueryRow(`
		SELECT EXISTS(
			SELECT 1 FROM connections
			WHERE ((requester_id = $1 AND receiver_id = $2)
			   OR (requester_id = $2 AND receiver_id = $1))
			  AND status IN ('pending', 'accepted')
		)
	`, viewerID, targetID).Scan(&exists)

	if err == nil && exists {
		return true
	}

	var myComplete bool
	err = h.db.QueryRow(`
		SELECT COALESCE(is_complete, false) FROM profiles WHERE user_id = $1
	`, viewerID).Scan(&myComplete)

	if err != nil || !myComplete {
		return false
	}

	if h.isRecommendedUser(viewerID, targetID) {
		return true
	}

	return false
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

	// Check if both users have location data
	if myProfile.Latitude == nil || myProfile.Longitude == nil || targetProfile.Latitude == nil || targetProfile.Longitude == nil {
		return false
	}

	// Calculate distance between users
	distance := haversineDistance(*myProfile.Latitude, *myProfile.Longitude, *targetProfile.Latitude, *targetProfile.Longitude)
	
	// Check if within both users' radius preferences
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
	return score >= 0.2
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

	// Set default radius if not provided
	maxRadiusKm := 50
	if req.MaxRadiusKm != nil {
		maxRadiusKm = *req.MaxRadiusKm
	}

	// Count biographical data points (minimum 5 required)
	// Match frontend validation: first_name, last_name, location, bio, and any of interests/hobbies/music/food/looking_for
	points := 0
	if req.FirstName != nil && *req.FirstName != "" {
		points++
	}
	if req.LastName != nil && *req.LastName != "" {
		points++
	}
	// Location counts as 1 point if both latitude and longitude are provided
	if req.Latitude != nil && req.Longitude != nil {
		points++
	}
	if req.AboutMe != nil && *req.AboutMe != "" {
		points++
	}
	if len(req.Interests) > 0 {
		points++
	}
	if len(req.Hobbies) > 0 {
		points++
	}
	if len(req.MusicGenres) > 0 {
		points++
	}
	if len(req.FoodTypes) > 0 {
		points++
	}
	if len(req.LookingFor) > 0 {
		points++
	}

	// Profile is complete if user has at least 5 biographical points
	isComplete := points >= 5

	// First check if profile exists
	var profileExists bool
	h.db.QueryRow("SELECT EXISTS(SELECT 1 FROM profiles WHERE user_id = $1)", userID).Scan(&profileExists)

	var err error
	if profileExists {
		// Update existing profile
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
		// Insert new profile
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

func (h *Handler) UpdateLocation(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	var req models.LocationRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	// Validate coordinates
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

	// Create uploads directory if it doesn't exist
	if err := os.MkdirAll("uploads", 0755); err != nil {
		http.Error(w, "Error creating upload directory", http.StatusInternalServerError)
		return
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
	if err != nil || !isComplete {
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

	// Use PostGIS earth_distance for efficient proximity filtering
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
		http.Error(w, "Error fetching recommendations", http.StatusInternalServerError)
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
		
		if score >= 0.2 {
			candidates = append(candidates, scoredUser{
				userID: profile.UserID, 
				score: score,
				distance: distance,
			})
	}
	}

	// Sort by score (descending) and then by distance (ascending)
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
	score += myLookingForMatch * 0.1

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
		SELECT requester_id, created_at
		FROM connections
		WHERE receiver_id = $1 AND status = 'pending'
		ORDER BY created_at DESC
	`, userID)

	if err != nil {
		http.Error(w, "Error fetching connection requests", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	type Request struct {
		RequesterID string    `json:"requester_id"`
		CreatedAt   time.Time `json:"created_at"`
	}

	var requests []Request
	for rows.Next() {
		var req Request
		if err := rows.Scan(&req.RequesterID, &req.CreatedAt); err != nil {
			continue
		}
		requests = append(requests, req)
	}

	if requests == nil {
		requests = []Request{}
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

	_, err := h.db.Exec(`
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

	rows, err := h.db.Query(`
		WITH latest_messages AS (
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
			lm.other_user_id,
			COALESCE(p.username, ''),
			COALESCE(u.profile_picture, '👤'),
			lm.last_message,
			lm.last_message_at,
			COALESCE(uc.unread_count, 0)
		FROM latest_messages lm
		JOIN users u ON u.id = lm.other_user_id
		LEFT JOIN profiles p ON p.user_id = lm.other_user_id
		LEFT JOIN unread_counts uc ON uc.other_user_id = lm.other_user_id
		WHERE EXISTS (
			SELECT 1 FROM connections c
			WHERE ((c.requester_id = $1 AND c.receiver_id = lm.other_user_id)
				OR (c.requester_id = lm.other_user_id AND c.receiver_id = $1))
			  AND c.status = 'accepted'
		)
		ORDER BY lm.last_message_at DESC
	`, userID)

	if err != nil {
		http.Error(w, "Error fetching chats", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var chats []models.ChatPreview
	for rows.Next() {
		var chat models.ChatPreview
		var profilePicture string
		if err := rows.Scan(&chat.UserID, &chat.Username, &profilePicture,
			&chat.LastMessage, &chat.LastMessageAt, &chat.UnreadCount); err != nil {
			continue
		}
		// Use placeholder if no profile picture
		if profilePicture == "" {
			profilePicture = "👤"
		}
		chat.ProfilePicture = &profilePicture
		
		// Add online status from WebSocket hub
		chat.IsOnline = h.hub.IsUserOnline(chat.UserID)
		
		chats = append(chats, chat)
	}

	if chats == nil {
		chats = []models.ChatPreview{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(chats)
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

	// Reverse to get chronological order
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

// GetUserOnlineStatus returns the online status of a connected user
func (h *Handler) GetUserOnlineStatus(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	vars := mux.Vars(r)
	targetUserID := vars["id"]

	// Check if users are connected using the hub's exported method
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