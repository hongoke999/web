package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetMe returns basic user info (shortcut to /users/{id})
func GetMe(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Get user basic info
	var user models.User
	if err := database.DB.First(&user, currentUserID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Get profile for name and avatar
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", currentUserID).First(&profile).Error; err != nil {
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

// GetMeProfile returns profile info (shortcut to /users/{id}/profile)
func GetMeProfile(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Get profile
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", currentUserID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
		return
	}

	response := gin.H{
		"id":         profile.UserID,
		"first_name": profile.FirstName,
		"last_name":  profile.LastName,
		"bio":        profile.Bio,
		"location":   profile.Location,
		"avatar_url": profile.AvatarURL,
		"created_at": profile.CreatedAt,
		"updated_at": profile.UpdatedAt,
	}

	c.JSON(http.StatusOK, response)
}

// GetMeBio returns biographical data (shortcut to /users/{id}/bio)
func GetMeBio(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Get profile
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", currentUserID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
		return
	}

	response := gin.H{
		"id":          profile.UserID,
		"interests":   profile.Interests,
		"music":       profile.Music,
		"food":        profile.Food,
		"activities":  profile.Activities,
		"looking_for": profile.LookingFor,
	}

	c.JSON(http.StatusOK, response)
}
