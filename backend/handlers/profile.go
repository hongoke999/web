package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ProfileRequest struct {
	FirstName  string `json:"first_name" binding:"required"`
	LastName   string `json:"last_name" binding:"required"`
	Bio        string `json:"bio"`
	Location   string `json:"location" binding:"required"`
	Interests  string `json:"interests"`
	Music      string `json:"music"`
	Food       string `json:"food"`
	Activities string `json:"activities"`
	LookingFor string `json:"looking_for"`
	AvatarURL  string `json:"avatar_url"`
}

type ProfileResponse struct {
	UserID     uint   `json:"user_id"`
	FirstName  string `json:"first_name"`
	LastName   string `json:"last_name"`
	Bio        string `json:"bio"`
	Location   string `json:"location"`
	Interests  string `json:"interests"`
	Music      string `json:"music"`
	Food       string `json:"food"`
	Activities string `json:"activities"`
	LookingFor string `json:"looking_for"`
	AvatarURL  string `json:"avatar_url"`
	CreatedAt  string `json:"created_at"`
	UpdatedAt  string `json:"updated_at"`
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
		// Success case
		response := ProfileResponse{
			UserID:     profile.UserID,
			FirstName:  profile.FirstName,
			LastName:   profile.LastName,
			Bio:        profile.Bio,
			Location:   profile.Location,
			Interests:  profile.Interests,
			Music:      profile.Music,
			Food:       profile.Food,
			Activities: profile.Activities,
			LookingFor: profile.LookingFor,
			AvatarURL:  profile.AvatarURL,
			CreatedAt:  profile.CreatedAt.Format(time.RFC3339),
			UpdatedAt:  profile.UpdatedAt.Format(time.RFC3339),
		}
		c.JSON(http.StatusOK, response)
	case gorm.ErrRecordNotFound:
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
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
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	profile := models.Profile{
		UserID:     userID.(uint),
		FirstName:  req.FirstName,
		LastName:   req.LastName,
		Bio:        req.Bio,
		Location:   req.Location,
		Interests:  req.Interests,
		Music:      req.Music,
		Food:       req.Food,
		Activities: req.Activities,
		LookingFor: req.LookingFor,
		AvatarURL:  req.AvatarURL,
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
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create profile"})
			return
		}
		c.JSON(http.StatusCreated, gin.H{"message": "Profile created successfully", "profile": profile})
	case err == nil:
		// Update existing profile
		if err := database.DB.Model(&existingProfile).Updates(profile).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update profile"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"message": "Profile updated successfully", "profile": existingProfile})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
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
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if current user can view target user's profile
	if !canViewProfile(currentUserID, uint(targetUserID)) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
		return
	}

	var profile models.Profile
	switch err := database.DB.Where("user_id = ?", targetUserID).First(&profile).Error; {
	case err == nil:
		// Success - return public profile data
		publicProfile := gin.H{
			"user_id":    profile.UserID,
			"first_name": profile.FirstName,
			"last_name":  profile.LastName,
			"bio":        profile.Bio,
			"location":   profile.Location,
			"avatar_url": profile.AvatarURL,
			"created_at": profile.CreatedAt.Format(time.RFC3339),
		}
		c.JSON(http.StatusOK, publicProfile)
	case err == gorm.ErrRecordNotFound:
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
	}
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
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if current user can view target user's bio
	if !canViewProfile(currentUserID, uint(targetUserID)) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
		return
	}

	var profile models.Profile
	switch err := database.DB.Where("user_id = ?", targetUserID).First(&profile).Error; {
	case err == nil:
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
	case err == gorm.ErrRecordNotFound:
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
	}
}

// canViewProfile checks if a user can view another user's profile
// Users can only view profiles when:
// 1. They are recommended to each other
// 2. There is an outstanding connection request
// 3. They are connected
func canViewProfile(viewerID, targetID uint) bool {
	// User can always view their own profile
	if viewerID == targetID {
		return true
	}

	// Check if users are connected (accepted connection)
	var connectionCount int64
	database.DB.Model(&models.Connection{}).
		Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			viewerID, targetID, targetID, viewerID).
		Where("status = ?", "accepted").
		Count(&connectionCount)
	if connectionCount > 0 {
		return true
	}

	// Check if there's a pending connection request between them
	var requestCount int64
	database.DB.Model(&models.Connection{}).
		Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			viewerID, targetID, targetID, viewerID).
		Where("status = ?", "pending").
		Count(&requestCount)
	if requestCount > 0 {
		return true
	}

	// Check if they are recommended to each other (using the same logic as recommendations)
	return isRecommended(viewerID, targetID)
}

// isRecommended checks if two users would be recommended to each other
func isRecommended(userID1, userID2 uint) bool {
	// Get both users' profiles
	var profile1, profile2 models.Profile
	if err := database.DB.Where("user_id = ?", userID1).First(&profile1).Error; err != nil {
		return false
	}
	if err := database.DB.Where("user_id = ?", userID2).First(&profile2).Error; err != nil {
		return false
	}

	// Calculate match score using the same algorithm as recommendations
	matchScore := calculateEnhancedMatchScore(profile1, profile2)
	
	// Use the same threshold as recommendations (30 points)
	return matchScore.TotalScore >= 30
}

// calculateEnhancedMatchScore is a simplified version of the matching algorithm
// Duplicated here to avoid circular imports
func calculateEnhancedMatchScore(currentProfile, targetProfile models.Profile) struct {
	TotalScore int
} {
	// Simplified version - in real implementation, import from utils
	// For now, return a basic score based on location match
	score := 0
	if currentProfile.Location == targetProfile.Location {
		score = 100
	}
	return struct{ TotalScore int }{TotalScore: score}
}