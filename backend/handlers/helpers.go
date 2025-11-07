package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"matchme/backend/utils"
)

// Enhanced helper function to check if users can view each other's profiles
// Never reveal whether a user exists if access is denied - always return identical 404 responses
func canViewProfile(viewerID, targetID uint) bool {
	// User can always view their own profile
	if viewerID == targetID {
		return true
	}

	// First, verify target user exists and has completed profile
	var targetUser models.User
	var targetProfile models.Profile
	if err := database.DB.First(&targetUser, targetID).Error; err != nil {
		return false // User doesn't exist - return false for identical 404 response
	}
	if err := database.DB.Where("user_id = ?", targetID).First(&targetProfile).Error; err != nil {
		return false // Profile not completed - return false for identical 404 response
	}

	// Check 1: Are users connected (accepted connection)?
	if areUsersConnected(viewerID, targetID) {
		return true
	}

	// Check 2: Is there a pending connection request between them?
	if hasPendingConnection(viewerID, targetID) {
		return true
	}

	// Check 3: Are they recommended to each other AND not previously dismissed/declined?
	if isRecommendedAndNotDismissed(viewerID, targetID) {
		return true
	}

	// No access granted - return false for identical 404 response
	return false
}

// Helper function to check for pending connection requests (exclude declined/dismissed)
func hasPendingConnection(userID1, userID2 uint) bool {
	var count int64
	database.DB.Model(&models.Connection{}).
		Where("((user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)) AND status = ?",
			userID1, userID2, userID2, userID1, "pending").
		Count(&count)
	return count > 0
}

// Helper function to check if users are connected (accepted only - exclude declined/dismissed)
func areUsersConnected(userID1, userID2 uint) bool {
	var count int64
	database.DB.Model(&models.Connection{}).
		Where("((user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)) AND status = ?",
			userID1, userID2, userID2, userID1, "accepted").
		Count(&count)
	return count > 0
}

// Helper function to check if two users would be recommended to each other AND not dismissed/declined
func isRecommendedAndNotDismissed(userID1, userID2 uint) bool {
	// First check if there's any declined/dismissed connection between them
	var dismissedCount int64
	database.DB.Model(&models.Connection{}).
		Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			userID1, userID2, userID2, userID1).
		Where("status IN ?", []string{"declined", "dismissed"}).
		Count(&dismissedCount)

	// If there's a declined/dismissed connection, they should not be recommended
	if dismissedCount > 0 {
		return false
	}

	// Then verify both users exist and have completed profiles
	var user1, user2 models.User
	var profile1, profile2 models.Profile
	
	if err := database.DB.First(&user1, userID1).Error; err != nil {
		return false
	}
	if err := database.DB.First(&user2, userID2).Error; err != nil {
		return false
	}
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

// Helper function to check if user has completed profile
func hasCompletedProfile(userID uint) bool {
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		return false
	}
	
	// Check if profile meets minimum requirements (at least 5 biographical points)
	// AND has required fields filled
	return profile.GetBiographicalPoints() >= 5 && 
	       profile.FirstName != "" && 
	       profile.LastName != "" && 
	       profile.Location != ""
}