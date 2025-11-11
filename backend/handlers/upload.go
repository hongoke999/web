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

	// Validate file size limit (5MB)
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 5<<20) // 5MB

	// Single file
	file, err := c.FormFile("avatar")
	if err != nil {
		if err == http.ErrMissingFile {
			c.JSON(http.StatusBadRequest, gin.H{"error": "No file uploaded"})
			return
		}
		if strings.Contains(err.Error(), "request body too large") {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File too large (max 5MB)"})
			return
		}
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid file upload"})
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

	// Enhanced path traversal protection
	// Only allow safe filenames with alphanumeric characters, dots, and hyphens
	safeFilename := fmt.Sprintf("%d-%d%s", userID, time.Now().Unix(), ext)
	
	// Create uploads directory if it doesn't exist
	uploadDir := "./uploads/avatars"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create upload directory"})
		return
	}

	filePath := filepath.Join(uploadDir, safeFilename)

	// Final security check: ensure the path is within our intended directory
	absUploadDir, _ := filepath.Abs(uploadDir)
	absFilePath, _ := filepath.Abs(filePath)
	if !strings.HasPrefix(absFilePath, absUploadDir+string(filepath.Separator)) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid file path"})
		return
	}

	// Save file
	if err := c.SaveUploadedFile(file, filePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save file"})
		return
	}

	// Generate URL (in production, this would be your CDN URL)
	avatarURL := fmt.Sprintf("/uploads/avatars/%s", safeFilename)

	// Update user's profile with avatar URL
	var profile models.Profile
	if err := database.DB.Where("user_id = ?", userID).First(&profile).Error; err == nil {
		// Remove old avatar file if exists
		if profile.AvatarURL != "" && strings.HasPrefix(profile.AvatarURL, "/uploads/avatars/") {
			oldFilename := filepath.Base(profile.AvatarURL)
			oldPath := filepath.Join(uploadDir, oldFilename)
			
			// Security: validate old path before deletion
			absOldPath, _ := filepath.Abs(oldPath)
			if strings.HasPrefix(absOldPath, absUploadDir+string(filepath.Separator)) {
				os.Remove(oldPath)
			}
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
	
	// Enhanced security: only allow safe filenames
	if filename == "" || filename == "." || filename == ".." {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid filename"})
		return
	}
	
	// Only allow alphanumeric, dots, hyphens in filenames
	for _, char := range filename {
		if !((char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z') || 
			(char >= '0' && char <= '9') || char == '.' || char == '-') {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid filename"})
			return
		}
	}

	uploadDir := "./uploads/avatars"
	filePath := filepath.Join(uploadDir, filename)

	// Final security check: ensure the path is within our intended directory
	absUploadDir, _ := filepath.Abs(uploadDir)
	absFilePath, _ := filepath.Abs(filePath)
	if !strings.HasPrefix(absFilePath, absUploadDir+string(filepath.Separator)) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid file path"})
		return
	}

	// Check if file exists
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		c.JSON(http.StatusNotFound, gin.H{"error": "File not found"})
		return
	}

	c.File(filePath)
}