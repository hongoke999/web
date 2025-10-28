package handlers

import (
	"matchme/backend/models"
	"matchme/backend/utils"
	"matchme/database"
	"net/http"
	"sort"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// RecommendationResponse returns only user IDs as per requirements
type RecommendationResponse struct {
	Users []uint `json:"users"`
}

// UserProfileResponse contains public profile data for recommendations
type UserProfileResponse struct {
	ID         uint   `json:"id"`
	FirstName  string `json:"first_name"`
	LastName   string `json:"last_name"`
	Bio        string `json:"bio"`
	Location   string `json:"location"`
	AvatarURL  string `json:"avatar_url"`
	Interests  string `json:"interests"`
	Music      string `json:"music"`
	Food       string `json:"food"`
	Activities string `json:"activities"`
}

type ConnectionRequest struct {
	TargetUserID uint `json:"target_user_id" binding:"required"`
}

type DismissalRequest struct {
	Reason string `json:"reason"` // "not_interested", "poor_match", "inappropriate"
}

// Enhanced scoring structure
type scoredProfile struct {
	Profile models.Profile
	Score   utils.MatchScore
}

// GetRecommendations returns recommended user profiles with full data using enhanced algorithm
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

	// Get recommendations using enhanced algorithm
	recommendationIDs, err := getEnhancedRecommendedUserIDs(currentUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get recommendations: " + err.Error()})
		return
	}

	response := RecommendationResponse{
		Users: recommendationIDs,
	}

	c.JSON(http.StatusOK, response)
}

// getEnhancedRecommendedUserIDs returns only user IDs as per requirements
func getEnhancedRecommendedUserIDs(currentUserID uint) ([]uint, error) {
	var recommendationIDs []uint

	// Get current user's profile
	var currentProfile models.Profile
	if err := database.DB.Where("user_id = ?", currentUserID).First(&currentProfile).Error; err != nil {
		return nil, err
	}

	// Get all other users' profiles with efficient query
	var otherProfiles []models.Profile
	if err := database.DB.Where("user_id != ?", currentUserID).Find(&otherProfiles).Error; err != nil {
		return nil, err
	}

	// Score and filter users
	var scoredUsers []scoredProfile

	for _, profile := range otherProfiles {
		// Skip if already connected or dismissed
		if isAlreadyInteracted(currentUserID, profile.UserID) {
			continue
		}

		// Calculate enhanced match score
		matchScore := utils.CalculateEnhancedMatchScore(currentProfile, profile)
		
		// Only include users with good enough scores (threshold: 30 points)
		if matchScore.TotalScore >= 30 {
			scoredUsers = append(scoredUsers, scoredProfile{
				Profile: profile,
				Score:   matchScore,
			})
		}
	}

	// Sort by total score (highest first)
	sort.Slice(scoredUsers, func(i, j int) bool {
		return scoredUsers[i].Score.TotalScore > scoredUsers[j].Score.TotalScore
	})

	// Take top 10 recommendations
	maxResults := 10
	if len(scoredUsers) < maxResults {
		maxResults = len(scoredUsers)
	}

	for i := 0; i < maxResults; i++ {
		recommendationIDs = append(recommendationIDs, scoredUsers[i].Profile.UserID)
	}

	return recommendationIDs, nil
}

// getEnhancedRecommendedUsers implements the improved matching algorithm (legacy function for internal use)
func getEnhancedRecommendedUsers(currentUserID uint) ([]UserProfileResponse, error) {
	var recommendations []UserProfileResponse

	// Get current user's profile
	var currentProfile models.Profile
	if err := database.DB.Where("user_id = ?", currentUserID).First(&currentProfile).Error; err != nil {
		return nil, err
	}

	// Get all other users' profiles with efficient query
	var otherProfiles []models.Profile
	if err := database.DB.Where("user_id != ?", currentUserID).Find(&otherProfiles).Error; err != nil {
		return nil, err
	}

	// Score and filter users
	var scoredUsers []scoredProfile

	for _, profile := range otherProfiles {
		// Skip if already connected or dismissed
		if isAlreadyInteracted(currentUserID, profile.UserID) {
			continue
		}

		// Calculate enhanced match score
		matchScore := utils.CalculateEnhancedMatchScore(currentProfile, profile)
		
		// Only include users with good enough scores (threshold: 30 points)
		if matchScore.TotalScore >= 30 {
			scoredUsers = append(scoredUsers, scoredProfile{
				Profile: profile,
				Score:   matchScore,
			})
		}
	}

	// Sort by total score (highest first)
	sort.Slice(scoredUsers, func(i, j int) bool {
		return scoredUsers[i].Score.TotalScore > scoredUsers[j].Score.TotalScore
	})

	// Take top 10 recommendations
	maxResults := 10
	if len(scoredUsers) < maxResults {
		maxResults = len(scoredUsers)
	}

	for i := 0; i < maxResults; i++ {
		userProfile := UserProfileResponse{
			ID:         scoredUsers[i].Profile.UserID,
			FirstName:  scoredUsers[i].Profile.FirstName,
			LastName:   scoredUsers[i].Profile.LastName,
			Bio:        scoredUsers[i].Profile.Bio,
			Location:   scoredUsers[i].Profile.Location,
			AvatarURL:  scoredUsers[i].Profile.AvatarURL,
			Interests:  scoredUsers[i].Profile.Interests,
			Music:      scoredUsers[i].Profile.Music,
			Food:       scoredUsers[i].Profile.Food,
			Activities: scoredUsers[i].Profile.Activities,
		}
		recommendations = append(recommendations, userProfile)
	}

	return recommendations, nil
}
/*
// getRecommendedUsers returns full user profiles instead of just IDs (legacy function)
func getRecommendedUsers(currentUserID uint) ([]UserProfileResponse, error) {
	// This now uses the enhanced algorithm
	return getEnhancedRecommendedUsers(currentUserID)
}

// calculateMatchScore calculates compatibility score between two profiles (legacy function)
func calculateMatchScore(profile1, profile2 models.Profile) int {
	matchScore := utils.CalculateEnhancedMatchScore(profile1, profile2)
	return matchScore.TotalScore
}

// hasCommonInterests checks if two interest strings have common elements (legacy function)
func hasCommonInterests(interests1, interests2 string) bool {
	// Use the enhanced calculation
	matchScore := utils.CalculateEnhancedMatchScore(
		models.Profile{Interests: interests1},
		models.Profile{Interests: interests2},
	)
	return matchScore.InterestScore > 0
}
*/

// isAlreadyInteracted checks if users have any existing connection
func isAlreadyInteracted(userID1, userID2 uint) bool {
	var count int64
	database.DB.Model(&models.Connection{}).
		Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			userID1, userID2, userID2, userID1).
		Count(&count)
	return count > 0
}

/*
// Get interaction type
func getInteractionType(userID1, userID2 uint) string {
	var connection models.Connection
	err := database.DB.
		Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			userID1, userID2, userID2, userID1).
		First(&connection).Error
	
	if err != nil {
		return "none"
	}
	return connection.Status
}
*/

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
		"message":    "Connection accepted",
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
		"message":    "Connection declined",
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

	var req DismissalRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		// If no reason provided, use default
		req.Reason = "not_interested"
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

	c.JSON(http.StatusOK, gin.H{
		"message": "Recommendation dismissed",
		"reason":  req.Reason,
	})
}