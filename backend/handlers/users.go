package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

// GetUser returns basic user info (name and avatar)
func GetUser(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Check if current user has completed profile
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to view other users"})
		return
	}

	targetUserIDStr := c.Param("id")
	targetUserID, err := strconv.ParseUint(targetUserIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if target user has completed profile
	if !hasCompletedProfile(uint(targetUserID)) {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Check if current user can view target user's profile
	if !canViewProfile(currentUserID, uint(targetUserID)) {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Get user basic info
	var user models.User
	if err := database.DB.First(&user, targetUserID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Get profile for name and avatar
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", targetUserID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
		return
	}

	response := gin.H{
		"id":         user.ID,
		"name":       profile.FirstName + " " + profile.LastName,
		"avatar_url": profile.AvatarURL,
	}

	c.JSON(http.StatusOK, response)
}