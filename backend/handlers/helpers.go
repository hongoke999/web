package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"matchme/backend/utils"
	"strconv"
	"strings"
)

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

// ✅ NEW: Less strict profile check for basic access
func hasBasicProfile(userID uint) bool {
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		return false
	}
	
	// Basic check - just require name and location
	return profile.FirstName != "" && 
	       profile.LastName != "" && 
	       profile.Location != ""
}

// ✅ NEW: Check if profile exists at all
func profileExists(userID uint) bool {
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		return false
	}
	return true
}

// Helper function to check if users are connected
func areUsersConnected(userID1, userID2 uint) bool {
	var count int64
	database.DB.Model(&models.Connection{}).
		Where("((user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?))",
			userID1, userID2, userID2, userID1).
		Where("status = ?", "accepted").
		Count(&count)
	return count > 0
}

// Helper function to check if users can view each other's profiles
// Never reveal whether a user exists if access is denied
func canViewProfile(viewerID, targetID uint) bool {
	// User can always view their own profile
	if viewerID == targetID {
		return true
	}

	// First, verify target user exists and has completed profile
	var targetUser models.User
	var targetProfile models.Profile
	if err := database.DB.First(&targetUser, targetID).Error; err != nil {
		return false // User doesn't exist
	}
	if err := database.DB.Where("user_id = ?", targetID).First(&targetProfile).Error; err != nil {
		return false // Profile not completed
	}

	// Check if users are connected (accepted connection)
	var connectionCount int64
	database.DB.Model(&models.Connection{}).
		Where("((user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?))",
			viewerID, targetID, targetID, viewerID).
		Where("status = ?", "accepted").
		Count(&connectionCount)
	if connectionCount > 0 {
		return true
	}

	// Check if there's a pending connection request between them
	var requestCount int64
	database.DB.Model(&models.Connection{}).
		Where("((user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?))",
			viewerID, targetID, targetID, viewerID).
		Where("status = ?", "pending").
		Count(&requestCount)
	if requestCount > 0 {
		return true
	}

	// Check if they are recommended to each other
	return isRecommended(viewerID, targetID)
}

// Helper function to check if two users would be recommended to each other
func isRecommended(userID1, userID2 uint) bool {
	// First verify both users exist and have completed profiles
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

	// ✅ ENHANCED: Apply preferred distance filtering
	if !isWithinPreferredDistance(profile1, profile2) {
		return false
	}

	// Calculate match score using the same algorithm as recommendations
	matchScore := utils.CalculateEnhancedMatchScore(profile1, profile2)
	
	// Use the same threshold as recommendations (30 points)
	return matchScore.TotalScore >= 30
}

// ✅ NEW: Helper function for distance filtering
func isWithinPreferredDistance(currentProfile, targetProfile models.Profile) bool {
	// If user prefers "any" distance, allow all
	if currentProfile.PreferredDistance == "any" {
		return true
	}

	// If both have coordinates, use precise distance calculation
	if currentProfile.HasLocationData() && targetProfile.HasLocationData() {
		distance := utils.CalculateDistance(
			currentProfile.Latitude, currentProfile.Longitude,
			targetProfile.Latitude, targetProfile.Longitude,
		)
		
		maxDistance, _ := strconv.Atoi(currentProfile.PreferredDistance)
		return distance <= float64(maxDistance)
	}

	// Fallback: same location only for strict filtering
	// For "5", "10" - require same city (strict)
	// For "25", "50" - allow nearby cities (loose)
	if currentProfile.PreferredDistance == "5" || currentProfile.PreferredDistance == "10" {
		return currentProfile.Location == targetProfile.Location
	}
	
	// For larger distances, allow some flexibility
	return getCityName(currentProfile.Location) == getCityName(targetProfile.Location)
}

// ✅ NEW: Extract city name from location string
func getCityName(location string) string {
	parts := strings.Split(location, ",")
	if len(parts) > 0 {
		return strings.TrimSpace(parts[0])
	}
	return location
}

// Helper function to get connection between two users
func getConnectionBetweenUsers(userID1, userID2 uint) (*models.Connection, error) {
	var connection models.Connection
	err := database.DB.
		Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			userID1, userID2, userID2, userID1).
		First(&connection).Error
		
	if err != nil {
		return nil, err
	}
	return &connection, nil
}

// Helper function to check if user has any existing interaction (connection or dismissal)
func isAlreadyInteracted(userID1, userID2 uint) bool {
	var count int64
	database.DB.Model(&models.Connection{}).
		Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			userID1, userID2, userID2, userID1).
		Count(&count)
	return count > 0
}