package handlers

import (
	"matchme/backend/models"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ProfileHandler struct {
	db *gorm.DB
}

func NewProfileHandler(db *gorm.DB) *ProfileHandler {
	return &ProfileHandler{db: db}
}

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

func (h *ProfileHandler) GetCurrentUserProfile(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var profile models.Profile
	if err := h.db.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get profile"})
		return
	}

	// Get user online status
	var user models.User
	h.db.First(&user, userID)

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"profile":   profile,
			"is_online": user.IsOnline,
			"last_seen": user.LastSeen,
		},
	})
}

func (h *ProfileHandler) CreateOrUpdateProfile(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var req ProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	// Count biographical data points (must have at least 5)
	dataPoints := 0
	if req.Bio != "" { dataPoints++ }
	if req.Location != "" { dataPoints++ }
	if req.Interests != "" { dataPoints++ }
	if req.Music != "" { dataPoints++ }
	if req.Food != "" { dataPoints++ }
	if req.Activities != "" { dataPoints++ }
	if req.LookingFor != "" { dataPoints++ }

	if dataPoints < 5 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "At least 5 biographical data points are required"})
		return
	}

	// Check if profile already exists
	var existingProfile models.Profile
	err := h.db.Where("user_id = ?", userID).First(&existingProfile).Error

	// Use tagged switch for better clarity
	switch err {
	case gorm.ErrRecordNotFound:
		// Create new profile - return 201 Created
		profile := models.Profile{
			UserID:     userID,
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
			CreatedAt:  time.Now(),
			UpdatedAt:  time.Now(),
		}

		if createErr := h.db.Create(&profile).Error; createErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create profile"})
			return
		}

		c.JSON(http.StatusCreated, gin.H{
			"message": "Operation successful",
			"data": gin.H{
				"message": "Profile created successfully",
				"profile": profile,
			},
		})

	case nil:
		// Update existing profile - return 200 OK
		profile := models.Profile{
			UserID:     userID,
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
			UpdatedAt:  time.Now(),
		}

		if updateErr := h.db.Model(&existingProfile).Updates(profile).Error; updateErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update profile"})
			return
		}

		// Reload the updated profile
		h.db.Where("user_id = ?", userID).First(&existingProfile)

		c.JSON(http.StatusOK, gin.H{
			"message": "Operation successful",
			"data": gin.H{
				"message": "Profile updated successfully",
				"profile": existingProfile,
			},
		})

	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to process profile"})
	}
}

func (h *ProfileHandler) GetUserBasicInfo(c *gin.Context) {
	userID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if current user has permission to view this profile
	currentUserID := c.MustGet("userID").(uint)
	if !h.canViewProfile(uint(userID), currentUserID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	var profile models.Profile
	if err := h.db.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Get user online status
	var user models.User
	h.db.First(&user, userID)

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"id":         uint(userID),
			"first_name": profile.FirstName,
			"last_name":  profile.LastName,
			"avatar_url": profile.AvatarURL,
			"is_online":  user.IsOnline,
			"last_seen":  user.LastSeen,
		},
	})
}

func (h *ProfileHandler) GetUserPublicProfile(c *gin.Context) {
	userID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if current user has permission to view this profile
	currentUserID := c.MustGet("userID").(uint)
	if !h.canViewProfile(uint(userID), currentUserID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	var profile models.Profile
	if err := h.db.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Get user online status
	var user models.User
	h.db.First(&user, userID)

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"id":         uint(userID),
			"first_name": profile.FirstName,
			"last_name":  profile.LastName,
			"bio":        profile.Bio,
			"location":   profile.Location,
			"avatar_url": profile.AvatarURL,
			"is_online":  user.IsOnline,
			"last_seen":  user.LastSeen,
			"created_at": profile.CreatedAt,
		},
	})
}

func (h *ProfileHandler) GetUserBio(c *gin.Context) {
	userID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if current user has permission to view this profile
	currentUserID := c.MustGet("userID").(uint)
	if !h.canViewProfile(uint(userID), currentUserID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	var profile models.Profile
	if err := h.db.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Get user online status
	var user models.User
	h.db.First(&user, userID)

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"user_id":     uint(userID),
			"interests":   profile.Interests,
			"music":       profile.Music,
			"food":        profile.Food,
			"activities":  profile.Activities,
			"looking_for": profile.LookingFor,
			"location":    profile.Location,
			"is_online":   user.IsOnline,
			"last_seen":   user.LastSeen,
		},
	})
}

// Helper function to check if current user can view target user's profile
func (h *ProfileHandler) canViewProfile(targetUserID, currentUserID uint) bool {
	if targetUserID == currentUserID {
		return true
	}

	// Check if users are connected, have pending connection, or are recommended
	var connection models.Connection
	err := h.db.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
		currentUserID, targetUserID, targetUserID, currentUserID).
		Where("status IN ?", []string{"pending", "accepted"}).
		First(&connection).Error

	return err == nil
}

func (h *ProfileHandler) GetCurrentUserBasicInfo(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var profile models.Profile
	if err := h.db.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
		return
	}

	// Get user online status
	var user models.User
	h.db.First(&user, userID)

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"id":         userID,
			"first_name": profile.FirstName,
			"last_name":  profile.LastName,
			"avatar_url": profile.AvatarURL,
			"is_online":  user.IsOnline,
			"last_seen":  user.LastSeen,
		},
	})
}

func (h *ProfileHandler) GetCurrentUserBio(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var profile models.Profile
	if err := h.db.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Profile not found"})
		return
	}

	// Get user online status
	var user models.User
	h.db.First(&user, userID)

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"user_id":     userID,
			"interests":   profile.Interests,
			"music":       profile.Music,
			"food":        profile.Food,
			"activities":  profile.Activities,
			"looking_for": profile.LookingFor,
			"location":    profile.Location,
			"is_online":   user.IsOnline,
			"last_seen":   user.LastSeen,
		},
	})
}

// GetOnlineStatus returns the online status of multiple users
func (h *ProfileHandler) GetOnlineStatus(c *gin.Context) {
	currentUserID := c.MustGet("userID").(uint)
	
	var request struct {
		UserIDs []uint `json:"user_ids" binding:"required"`
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	// Filter user IDs to only those the current user can view
	allowedUserIDs := make([]uint, 0)
	for _, userID := range request.UserIDs {
		if h.canViewProfile(userID, currentUserID) {
			allowedUserIDs = append(allowedUserIDs, userID)
		}
	}

	// Get online status for allowed users
	var users []models.User
	if err := h.db.Where("id IN ?", allowedUserIDs).Find(&users).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get online status"})
		return
	}

	// Create response map
	onlineStatus := make(map[uint]gin.H)
	for _, user := range users {
		onlineStatus[user.ID] = gin.H{
			"is_online": user.IsOnline,
			"last_seen": user.LastSeen,
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"online_status": onlineStatus,
		},
	})
}