package handlers

import (
	"matchme/backend/models"
	"matchme/backend/utils"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type RecommendationHandler struct {
	db *gorm.DB
}

func NewRecommendationHandler(db *gorm.DB) *RecommendationHandler {
	return &RecommendationHandler{db: db}
}

// GetRecommendations returns list of recommended user IDs (max 10)
func (h *RecommendationHandler) GetRecommendations(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	// Check if user has complete profile
	var profile models.Profile
	if err := h.db.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": "Profile not complete"})
		return
	}

	// Count biographical data points
	dataPoints := 0
	if profile.Bio != "" { dataPoints++ }
	if profile.Location != "" { dataPoints++ }
	if profile.Interests != "" { dataPoints++ }
	if profile.Music != "" { dataPoints++ }
	if profile.Food != "" { dataPoints++ }
	if profile.Activities != "" { dataPoints++ }
	if profile.LookingFor != "" { dataPoints++ }

	if dataPoints < 5 {
		c.JSON(http.StatusForbidden, gin.H{"error": "Profile must have at least 5 biographical data points"})
		return
	}

	// Get all other users with complete profiles
	var otherProfiles []models.Profile
	if err := h.db.Where("user_id != ?", userID).Find(&otherProfiles).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get recommendations"})
		return
	}

	// Calculate match scores and get top 10
	recommendations := h.calculateRecommendations(profile, otherProfiles, userID)

	// Return only user IDs as specified in API pattern
	userIDs := make([]uint, len(recommendations))
	for i, rec := range recommendations {
		userIDs[i] = rec.UserID
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"user_ids": userIDs,
		},
	})
}

// DismissRecommendation dismisses a recommendation so it doesn't appear again
func (h *RecommendationHandler) DismissRecommendation(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	targetUserID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Create a dismissed connection to track this dismissal
	dismissedConnection := models.Connection{
		UserID:       userID,
		TargetUserID: uint(targetUserID),
		Status:       "dismissed",
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}

	if err := h.db.Create(&dismissedConnection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to dismiss recommendation"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message": "Recommendation dismissed",
			"reason":  "not_interested",
		},
	})
}

// calculateRecommendations calculates match scores and returns top recommendations
func (h *RecommendationHandler) calculateRecommendations(currentProfile models.Profile, otherProfiles []models.Profile, currentUserID uint) []models.Profile {
	type ScoredProfile struct {
		Profile models.Profile
		Score   int
	}

	var scoredProfiles []ScoredProfile

	for _, profile := range otherProfiles {
		// Skip if already connected or dismissed
		var existingConn models.Connection
		err := h.db.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
			currentUserID, profile.UserID, profile.UserID, currentUserID).
			First(&existingConn).Error

		if err == nil {
			continue // Skip already connected/dismissed users
		}

		// Calculate match score
		score := h.calculateMatchScore(currentProfile, profile)
		
		// Only include if location matches (basic location filtering)
		if currentProfile.Location == profile.Location {
			scoredProfiles = append(scoredProfiles, ScoredProfile{
				Profile: profile,
				Score:   score,
			})
		}
	}

	// Sort by score (highest first) and take max 10
	// Simple bubble sort for demonstration
	for i := 0; i < len(scoredProfiles)-1; i++ {
		for j := i + 1; j < len(scoredProfiles); j++ {
			if scoredProfiles[i].Score < scoredProfiles[j].Score {
				scoredProfiles[i], scoredProfiles[j] = scoredProfiles[j], scoredProfiles[i]
			}
		}
	}

	// Return top 10 or all if less than 10
	maxResults := 10
	if len(scoredProfiles) < maxResults {
		maxResults = len(scoredProfiles)
	}

	result := make([]models.Profile, maxResults)
	for i := 0; i < maxResults; i++ {
		result[i] = scoredProfiles[i].Profile
	}

	return result
}

// calculateMatchScore calculates a simple match score based on profile compatibility
func (h *RecommendationHandler) calculateMatchScore(profile1, profile2 models.Profile) int {
    // Use the enhanced matching algorithm
    enhancedScore := utils.CalculateEnhancedCompatibility(profile1, profile2)
    return enhancedScore.TotalScore
}

// GetEnhancedRecommendations returns recommendations with detailed compatibility scores
func (h *RecommendationHandler) GetEnhancedRecommendations(c *gin.Context) {
    userID := c.MustGet("userID").(uint)

    // Check if user has complete profile
    var profile models.Profile
    if err := h.db.Where("user_id = ?", userID).First(&profile).Error; err != nil {
        c.JSON(http.StatusForbidden, gin.H{"error": "Profile not complete"})
        return
    }

    // Count biographical data points
    dataPoints := 0
    if profile.Bio != "" { dataPoints++ }
    if profile.Location != "" { dataPoints++ }
    if profile.Interests != "" { dataPoints++ }
    if profile.Music != "" { dataPoints++ }
    if profile.Food != "" { dataPoints++ }
    if profile.Activities != "" { dataPoints++ }
    if profile.LookingFor != "" { dataPoints++ }

    if dataPoints < 5 {
        c.JSON(http.StatusForbidden, gin.H{"error": "Profile must have at least 5 biographical data points"})
        return
    }

    // Get all other users with complete profiles
    var otherProfiles []models.Profile
    if err := h.db.Where("user_id != ?", userID).Find(&otherProfiles).Error; err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get recommendations"})
        return
    }

    // Calculate enhanced match scores and get top 10
    recommendations := utils.GetMatchRecommendations(userID, otherProfiles, 10)

    // Return detailed recommendations with scores
    enhancedRecommendations := make([]map[string]interface{}, len(recommendations))
    for i, rec := range recommendations {
        compatibility := utils.CalculateEnhancedCompatibility(profile, rec)
        enhancedRecommendations[i] = map[string]interface{}{
            "user_id":       rec.UserID,
            "first_name":    rec.FirstName,
            "last_name":     rec.LastName,
            "avatar_url":    rec.AvatarURL,
            "location":      rec.Location,
            "total_score":   compatibility.TotalScore,
            "compatibility": compatibility.Compatibility,
            "breakdown": map[string]int{
                "location":   compatibility.LocationScore,
                "interests":  compatibility.InterestScore,
                "music":      compatibility.MusicScore,
                "food":       compatibility.FoodScore,
                "activities": compatibility.ActivityScore,
                "goals":      compatibility.LookingForScore,
                "distance":   compatibility.DistanceScore,
            },
        }
    }

    c.JSON(http.StatusOK, gin.H{
        "message": "Operation successful",
        "data": gin.H{
            "recommendations": enhancedRecommendations,
        },
    })
}