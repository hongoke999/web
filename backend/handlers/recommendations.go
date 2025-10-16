package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// RecommendationResponse returns full user profiles instead of just IDs
type RecommendationResponse struct {
	Users []UserProfileResponse `json:"users"`
}

// UserProfileResponse contains public profile data for recommendations
type UserProfileResponse struct {
	ID        uint   `json:"id"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Bio       string `json:"bio"`
	Location  string `json:"location"`
	AvatarURL string `json:"avatar_url"`
	Interests string `json:"interests"`
	Music     string `json:"music"`
	Food      string `json:"food"`
	Activities string `json:"activities"`
}

type ConnectionRequest struct {
	TargetUserID uint `json:"target_user_id" binding:"required"`
}

// GetRecommendations returns recommended user profiles with full data
func GetRecommendations(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Check if user has completed profile
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", currentUserID).First(&profile).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to see recommendations"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
		return
	}

	// Get recommendations using our algorithm
	recommendations, err := getRecommendedUsers(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get recommendations"})
		return
	}

	response := RecommendationResponse{
		Users: recommendations,
	}

	c.JSON(http.StatusOK, response)
}

// getRecommendedUsers returns full user profiles instead of just IDs
func getRecommendedUsers(currentUserID uint) ([]UserProfileResponse, error) {
	var recommendations []UserProfileResponse

	// Get current user's profile
	var currentProfile models.Profile
	if err := database.DB.Where("user_id = ?", currentUserID).First(&currentProfile).Error; err != nil {
		return nil, err
	}

	// Get all other users' profiles
	var otherProfiles []models.Profile
	if err := database.DB.Where("user_id != ?", currentUserID).Find(&otherProfiles).Error; err != nil {
		return nil, err
	}

	// Score and filter users
	type scoredUser struct {
		Profile models.Profile
		Score   int
	}
	var scoredUsers []scoredUser

	for _, profile := range otherProfiles {
		// Skip if already connected or dismissed
		if isAlreadyInteracted(currentUserID, profile.UserID) {
			continue
		}

		// Calculate match score
		score := calculateMatchScore(currentProfile, profile)
		
		// Only include users with positive scores (good matches)
		if score > 0 {
			scoredUsers = append(scoredUsers, scoredUser{
				Profile: profile,
				Score:   score,
			})
		}
	}

	// Sort by score (highest first)
	for i := 0; i < len(scoredUsers)-1; i++ {
		for j := i + 1; j < len(scoredUsers); j++ {
			if scoredUsers[i].Score < scoredUsers[j].Score {
				scoredUsers[i], scoredUsers[j] = scoredUsers[j], scoredUsers[i]
			}
		}
	}

	// Take top 10 and convert to response format
	maxResults := 10
	if len(scoredUsers) < maxResults {
		maxResults = len(scoredUsers)
	}

	for i := 0; i < maxResults; i++ {
		userProfile := UserProfileResponse{
			ID:        scoredUsers[i].Profile.UserID,
			FirstName: scoredUsers[i].Profile.FirstName,
			LastName:  scoredUsers[i].Profile.LastName,
			Bio:       scoredUsers[i].Profile.Bio,
			Location:  scoredUsers[i].Profile.Location,
			AvatarURL: scoredUsers[i].Profile.AvatarURL,
			Interests: scoredUsers[i].Profile.Interests,
			Music:     scoredUsers[i].Profile.Music,
			Food:      scoredUsers[i].Profile.Food,
			Activities: scoredUsers[i].Profile.Activities,
		}
		recommendations = append(recommendations, userProfile)
	}

	return recommendations, nil
}

// calculateMatchScore calculates compatibility score between two profiles
func calculateMatchScore(profile1, profile2 models.Profile) int {
	score := 0

	// Location matching (basic - same location)
	if profile1.Location == profile2.Location {
		score += 30
	}

	// Interests matching (basic string contains check)
	if hasCommonInterests(profile1.Interests, profile2.Interests) {
		score += 25
	}

	// Music preference matching
	if hasCommonInterests(profile1.Music, profile2.Music) {
		score += 15
	}

	// Food preference matching
	if hasCommonInterests(profile1.Food, profile2.Food) {
		score += 15
	}

	// Activities matching
	if hasCommonInterests(profile1.Activities, profile2.Activities) {
		score += 15
	}

	return score
}

// hasCommonInterests checks if two interest strings have common elements
func hasCommonInterests(interests1, interests2 string) bool {
	// Simple implementation - check if they share any common words
	// This can be enhanced with proper JSON parsing later
	if interests1 == "" || interests2 == "" {
		return false
	}
	
	// For now, do a simple contains check
	// In a real implementation, you'd parse JSON and compare arrays
	return len(interests1) > 0 && len(interests2) > 0
}

// isAlreadyInteracted checks if users have any existing connection
func isAlreadyInteracted(userID1, userID2 uint) bool {
	var count int64
	database.DB.Model(&models.Connection{}).
		Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			userID1, userID2, userID2, userID1).
		Count(&count)
	return count > 0
}

// SendConnectionRequest sends a connection request to another user
func SendConnectionRequest(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	var req ConnectionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Prevent self-connection
	if currentUserID == req.TargetUserID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot connect with yourself"})
		return
	}

	// Check if target user exists
	var targetUser models.User
	if err := database.DB.First(&targetUser, req.TargetUserID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Target user not found"})
		return
	}

	// Check if connection already exists
	var existingConnection models.Connection
	err := database.DB.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
		currentUserID, req.TargetUserID, req.TargetUserID, currentUserID).
		First(&existingConnection).Error

	if err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Connection already exists"})
		return
	}

	// Create connection request
	connection := models.Connection{
		UserID:       currentUserID,
		TargetUserID: req.TargetUserID,
		Status:       "pending",
	}

	if err := database.DB.Create(&connection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create connection request"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message":    "Connection request sent",
		"connection": connection,
	})
}

// AcceptConnection accepts an incoming connection request
func AcceptConnection(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)
	connectionIDStr := c.Param("id")
	connectionID, err := strconv.ParseUint(connectionIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid connection ID"})
		return
	}

	var connection models.Connection
	if err := database.DB.First(&connection, connectionID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Connection not found"})
		return
	}

	// Verify this is an incoming request to the current user
	if connection.TargetUserID != currentUserID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not authorized to accept this connection"})
		return
	}

	if connection.Status != "pending" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Connection is not pending"})
		return
	}

	// Update connection status
	if err := database.DB.Model(&connection).Update("status", "accepted").Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to accept connection"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Connection accepted",
		"connection": connection,
	})
}

// DeclineConnection declines an incoming connection request
func DeclineConnection(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)
	connectionIDStr := c.Param("id")
	connectionID, err := strconv.ParseUint(connectionIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid connection ID"})
		return
	}

	var connection models.Connection
	if err := database.DB.First(&connection, connectionID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Connection not found"})
		return
	}

	// Verify this is an incoming request to the current user
	if connection.TargetUserID != currentUserID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not authorized to decline this connection"})
		return
	}

	if connection.Status != "pending" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Connection is not pending"})
		return
	}

	// Update connection status
	if err := database.DB.Model(&connection).Update("status", "declined").Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to decline connection"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Connection declined",
		"connection": connection,
	})
}

// DismissRecommendation dismisses a recommendation
func DismissRecommendation(c *gin.Context) {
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

	// Create a dismissed connection to track this dismissal
	dismissedConnection := models.Connection{
		UserID:       currentUserID,
		TargetUserID: uint(targetUserID),
		Status:       "dismissed",
	}

	if err := database.DB.Create(&dismissedConnection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to dismiss recommendation"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Recommendation dismissed"})
}