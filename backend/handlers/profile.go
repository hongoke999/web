package handlers

import (
	"fmt"
	"matchme/backend/models"
	"matchme/database"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ProfileRequest struct {
	FirstName        string  `json:"first_name" binding:"required,max=100"`
	LastName         string  `json:"last_name" binding:"required,max=100"`
	Bio              string  `json:"bio" max:"1000"`
	Location         string  `json:"location" binding:"required,max=100"`
	Latitude         float64 `json:"latitude"`                    // ✅ For proximity
	Longitude        float64 `json:"longitude"`                   // ✅ For proximity
	MaxDistance      int     `json:"max_distance"`                // ✅ Max distance in km
	PreferredDistance string `json:"preferred_distance"`          // ✅ NEW: Preferred distance filter
	Interests        string  `json:"interests"`
	Music            string  `json:"music"`
	Food             string  `json:"food"`
	Activities       string  `json:"activities"`
	LookingFor       string  `json:"looking_for"`
	AvatarURL        string  `json:"avatar_url" max:"500"`
}

type ProfileResponse struct {
	UserID           uint    `json:"user_id"`
	FirstName        string  `json:"first_name"`
	LastName         string  `json:"last_name"`
	Bio              string  `json:"bio"`
	Location         string  `json:"location"`
	Latitude         float64 `json:"latitude"`                    // ✅ For proximity
	Longitude        float64 `json:"longitude"`                   // ✅ For proximity
	MaxDistance      int     `json:"max_distance"`                // ✅ Max distance in km
	PreferredDistance string `json:"preferred_distance"`          // ✅ NEW: Preferred distance filter
	Interests        string  `json:"interests"`
	Music            string  `json:"music"`
	Food             string  `json:"food"`
	Activities       string  `json:"activities"`
	LookingFor       string  `json:"looking_for"`
	AvatarURL        string  `json:"avatar_url"`
	CreatedAt        string  `json:"created_at"`
	UpdatedAt        string  `json:"updated_at"`
}

// GetCurrentUserProfile returns the authenticated user's profile
func GetCurrentUserProfile(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	var profile models.Profile
	switch err := database.DB.Where("user_id = ?", userID).First(&profile).Error; err {
	case nil:
		// Success case - profile exists
		response := ProfileResponse{
			UserID:           profile.UserID,
			FirstName:        profile.FirstName,
			LastName:         profile.LastName,
			Bio:              profile.Bio,
			Location:         profile.Location,
			Latitude:         profile.Latitude,                    // ✅ For proximity
			Longitude:        profile.Longitude,                   // ✅ For proximity
			MaxDistance:      profile.MaxDistance,                 // ✅ Max distance in km
			PreferredDistance: profile.PreferredDistance,          // ✅ NEW: Preferred distance filter
			Interests:        profile.Interests,
			Music:            profile.Music,
			Food:             profile.Food,
			Activities:       profile.Activities,
			LookingFor:       profile.LookingFor,
			AvatarURL:        getAvatarURL(profile.AvatarURL, profile.UserID, profile.FirstName, profile.LastName),
			CreatedAt:        profile.CreatedAt.Format(time.RFC3339),
			UpdatedAt:        profile.UpdatedAt.Format(time.RFC3339),
		}
		c.JSON(http.StatusOK, response)
	case gorm.ErrRecordNotFound:
		// ✅ FIXED: Return proper empty profile structure
		c.JSON(http.StatusOK, ProfileResponse{
			UserID:           userID.(uint),
			FirstName:        "",
			LastName:         "",
			Bio:              "",
			Location:         "",
			Latitude:         0,
			Longitude:        0,
			MaxDistance:      50, // Default value
			PreferredDistance: "any", // Default value
			Interests:        "",
			Music:            "",
			Food:             "",
			Activities:       "",
			LookingFor:       "",
			AvatarURL:        "",
			CreatedAt:        time.Now().Format(time.RFC3339),
			UpdatedAt:        time.Now().Format(time.RFC3339),
		})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error: " + err.Error()})
	}
}

// CreateOrUpdateProfile creates or updates the user's profile
func CreateOrUpdateProfile(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	var req ProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data: " + err.Error()})
		return
	}

	// Sanitize input data
	req.FirstName = strings.TrimSpace(req.FirstName)
	req.LastName = strings.TrimSpace(req.LastName)
	req.Bio = strings.TrimSpace(req.Bio)
	req.Location = strings.TrimSpace(req.Location)

	// ✅ Validate and set preferred distance
	allowedDistances := map[string]bool{"5": true, "10": true, "25": true, "50": true, "any": true}
	if !allowedDistances[req.PreferredDistance] {
		req.PreferredDistance = "any" // Default to "any"
	}

	// ✅ Validate max distance
	if req.MaxDistance <= 0 {
		req.MaxDistance = 50 // Default to 50km
	}
	if req.MaxDistance > 1000 {
		req.MaxDistance = 1000 // Cap at 1000km
	}

	// Generate placeholder avatar if none provided
	if req.AvatarURL == "" {
		req.AvatarURL = generatePlaceholderAvatar(userID.(uint), req.FirstName, req.LastName)
	}

	profile := models.Profile{
		UserID:           userID.(uint),
		FirstName:        req.FirstName,
		LastName:         req.LastName,
		Bio:              req.Bio,
		Location:         req.Location,
		Latitude:         req.Latitude,                    // ✅ For proximity
		Longitude:        req.Longitude,                   // ✅ For proximity
		MaxDistance:      req.MaxDistance,                 // ✅ Max distance in km
		PreferredDistance: req.PreferredDistance,          // ✅ NEW: Preferred distance filter
		Interests:        req.Interests,
		Music:            req.Music,
		Food:             req.Food,
		Activities:       req.Activities,
		LookingFor:       req.LookingFor,
		AvatarURL:        req.AvatarURL,
	}

	// Validate profile has minimum 5 biographical points
	if err := profile.ValidateProfile(); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Check if profile exists and create/update accordingly
	var existingProfile models.Profile
	switch err := database.DB.Where("user_id = ?", userID).First(&existingProfile).Error; {
	case err == gorm.ErrRecordNotFound:
		// Create new profile
		if err := database.DB.Create(&profile).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create profile: " + err.Error()})
			return
		}
		c.JSON(http.StatusCreated, gin.H{"message": "Profile created successfully", "profile": profile})
	case err == nil:
		// Update existing profile - use Save instead of Updates to ensure all fields are updated
		profile.UserID = existingProfile.UserID // Ensure UserID doesn't change
		if err := database.DB.Save(&profile).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update profile: " + err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Profile updated successfully", "profile": profile})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error: " + err.Error()})
	}
}

// GetUserPublicProfile returns public profile data for a user
func GetUserPublicProfile(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)
	targetUserIDStr := c.Param("id")
	targetUserID, err := strconv.ParseUint(targetUserIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"}) // Consistent 404
		return
	}

	// Single access check - no information leakage
	if !canViewProfile(currentUserID, uint(targetUserID)) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"}) // Consistent 404
		return
	}

	var profile models.Profile
	if err := database.DB.Where("user_id = ?", targetUserID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"}) // Consistent 404
		return
	}

	// Success - return public profile data
	publicProfile := gin.H{
		"user_id":    profile.UserID,
		"first_name": profile.FirstName,
		"last_name":  profile.LastName,
		"bio":        profile.Bio,
		"location":   profile.Location,
		"avatar_url": getAvatarURL(profile.AvatarURL, profile.UserID, profile.FirstName, profile.LastName),
		"created_at": profile.CreatedAt.Format(time.RFC3339),
	}
	c.JSON(http.StatusOK, publicProfile)
}

// GetUserBio returns biographical data for recommendations
func GetUserBio(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)
	targetUserIDStr := c.Param("id")
	targetUserID, err := strconv.ParseUint(targetUserIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"}) // Consistent 404
		return
	}

	// Single access check - no information leakage
	if !canViewProfile(currentUserID, uint(targetUserID)) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"}) // Consistent 404
		return
	}

	var profile models.Profile
	if err := database.DB.Where("user_id = ?", targetUserID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"}) // Consistent 404
		return
	}

	// Success - return biographical data for matching
	bioData := gin.H{
		"user_id":     profile.UserID,
		"interests":   profile.Interests,
		"music":       profile.Music,
		"food":        profile.Food,
		"activities":  profile.Activities,
		"looking_for": profile.LookingFor,
		"location":    profile.Location,
	}
	c.JSON(http.StatusOK, bioData)
}

// Helper function to get avatar URL - returns placeholder if empty
func getAvatarURL(avatarURL string, userID uint, firstName, lastName string) string {
	if avatarURL == "" {
		return generatePlaceholderAvatar(userID, firstName, lastName)
	}
	return avatarURL
}

// Helper function to generate placeholder avatar URL
func generatePlaceholderAvatar(userID uint, firstName, lastName string) string {
	// Use DiceBear API to generate consistent avatars based on user data
	seed := strings.ToLower(fmt.Sprintf("%s-%s-%d", firstName, lastName, userID))
	// Use a simple avatar style
	return "https://api.dicebear.com/7.x/avataaars/svg?seed=" + seed
}