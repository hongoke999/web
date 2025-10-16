package handlers

import (
	"fmt"
	"matchme/backend/models"
	"matchme/database"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type UploadResponse struct {
	URL string `json:"url"`
}

func UploadAvatar(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	// Single file
	file, err := c.FormFile("avatar")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No file uploaded"})
		return
	}

	// Validate file size (max 5MB)
	if file.Size > 5<<20 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File too large (max 5MB)"})
		return
	}

	// Validate file type
	allowedTypes := map[string]bool{
		".jpg":  true,
		".jpeg": true,
		".png":  true,
		".gif":  true,
	}
	ext := strings.ToLower(filepath.Ext(file.Filename))
	if !allowedTypes[ext] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid file type. Allowed: jpg, jpeg, png, gif"})
		return
	}

	// Create uploads directory if it doesn't exist
	uploadDir := "./uploads/avatars"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create upload directory"})
		return
	}

	// Generate unique filename
	filename := fmt.Sprintf("%d-%d%s", userID, time.Now().Unix(), ext)
	filePath := filepath.Join(uploadDir, filename)

	// Save file
	if err := c.SaveUploadedFile(file, filePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save file"})
		return
	}

	// Generate URL (in production, this would be your CDN URL)
	avatarURL := fmt.Sprintf("/uploads/avatars/%s", filename)

	// Update user's profile with avatar URL
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", userID).First(&profile).Error; err == nil {
		// Remove old avatar file if exists
		if profile.AvatarURL != "" && strings.HasPrefix(profile.AvatarURL, "/uploads/avatars/") {
			oldPath := "." + profile.AvatarURL
			os.Remove(oldPath)
		}

		// Update profile with new avatar URL
		database.DB.Model(&profile).Update("avatar_url", avatarURL)
	}

	response := UploadResponse{
		URL: avatarURL,
	}

	c.JSON(http.StatusOK, response)
}

// ServeAvatar serves uploaded avatar files
func ServeAvatar(c *gin.Context) {
	filename := c.Param("filename")
	filePath := filepath.Join("./uploads/avatars", filename)

	// Security check to prevent directory traversal
	if strings.Contains(filename, "..") || strings.Contains(filename, "/") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid filename"})
		return
	}

	c.File(filePath)
}