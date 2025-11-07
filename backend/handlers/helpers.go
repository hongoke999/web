package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"matchme/backend/utils"
)

// Helper function to check if user has completed profile
func hasCompletedProfile(userID uint) bool {
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		return false
	}
	
	// Check if profile meets minimum requirements (at least 5 biographical points)
	return profile.GetBiographicalPoints() >= 5
}

// Helper function to check if users are connected
func areUsersConnected(userID1, userID2 uint) bool {
	var count int64
	database.DB.Model(&models.Connection{}).
		Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			userID1, userID2, userID2, userID1).
		Where("status = ?", "accepted").
		Count(&count)
	return count > 0
}

// Helper function to check if users can view each other's profiles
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

// Helper function to check if two users would be recommended to each other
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
	matchScore := utils.CalculateEnhancedMatchScore(profile1, profile2)
	
	// Use the same threshold as recommendations (30 points)
	return matchScore.TotalScore >= 30
}