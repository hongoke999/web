package handlers

import (
	"fmt"
	"matchme/backend/models"
	"matchme/backend/utils"
	"matchme/database"
	"matchme/scripts"
	"net/http"
	// "strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type MatchTestRequest struct {
	User1Profile models.Profile `json:"user1_profile"`
	User2Profile models.Profile `json:"user2_profile"`
}

type MatchTestResponse struct {
	Score       utils.MatchScore `json:"score"`
	ShouldMatch bool             `json:"should_match"`
	Explanation string           `json:"explanation"`
}

type SeedRequest struct {
    UserCount int `json:"user_count" binding:"min=1,max=1000"`
}

// Development-only handlers
func ResetDatabase(c *gin.Context) {
	if err := database.ResetDatabase(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Database reset successfully"})
}

func BackupDatabase(c *gin.Context) {
	if err := database.BackupDatabase(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Database backed up successfully"})
}

func GetDatabaseInfo(c *gin.Context) {
	db := database.GetDB()
	dialector := db.Dialector.Name()

	c.JSON(http.StatusOK, gin.H{
		"database_type": dialector,
		"environment":   "development",
	})
}

// SeedTestData seeds the database with test users
func SeedTestData(c *gin.Context) {
    var req SeedRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        // Default to 100 users if no count specified
        req.UserCount = 100
    }

    db := database.GetDB()
    
    // Clear existing data first for clean seed
    if err := clearExistingData(db); err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to clear existing data: " + err.Error()})
        return
    }

    if err := scripts.SeedTestData(db); err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
        return
    }

    c.JSON(http.StatusOK, gin.H{
        "message":   "Test data seeded successfully",
        "user_count": req.UserCount,
    })
}

// GetSeedStatus returns information about current database state
func GetSeedStatus(c *gin.Context) {
    db := database.GetDB()
    
    var userCount, profileCount, connectionCount int64
    db.Model(&models.User{}).Count(&userCount)
    db.Model(&models.Profile{}).Count(&profileCount)
    db.Model(&models.Connection{}).Count(&connectionCount)

    c.JSON(http.StatusOK, gin.H{
        "users":       userCount,
        "profiles":    profileCount,
        "connections": connectionCount,
        "seeded":      userCount > 0,
    })
}

// clearExistingData removes all existing users and related data
func clearExistingData(db *gorm.DB) error {
    // Delete in correct order to respect foreign key constraints
    if err := db.Where("1=1").Delete(&models.Message{}).Error; err != nil {
        return err
    }
    if err := db.Where("1=1").Delete(&models.Connection{}).Error; err != nil {
        return err
    }
    if err := db.Where("1=1").Delete(&models.Profile{}).Error; err != nil {
        return err
    }
    if err := db.Where("1=1").Delete(&models.User{}).Error; err != nil {
        return err
    }
    return nil
}

// TestMatchingAlgorithm tests the matching between two profiles
func TestMatchingAlgorithm(c *gin.Context) {
	var req MatchTestRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Calculate match score
	matchScore := utils.CalculateEnhancedMatchScore(req.User1Profile, req.User2Profile)

	// Determine if they should match
	shouldMatch := matchScore.TotalScore >= 30

	explanation := generateMatchExplanation(matchScore, shouldMatch)

	response := MatchTestResponse{
		Score:       matchScore,
		ShouldMatch: shouldMatch,
		Explanation: explanation,
	}

	c.JSON(http.StatusOK, response)
}

func generateMatchExplanation(score utils.MatchScore, shouldMatch bool) string {
	explanation := "Match Analysis:\n"

	if score.LocationScore > 0 {
		explanation += fmt.Sprintf("✓ Location compatibility: %d%%\n", score.LocationScore)
	}

	if score.InterestScore > 0 {
		explanation += fmt.Sprintf("✓ Interest compatibility: %d%%\n", score.InterestScore)
	}

	if score.MusicScore > 0 {
		explanation += fmt.Sprintf("✓ Music compatibility: %d%%\n", score.MusicScore)
	}

	if score.FoodScore > 0 {
		explanation += fmt.Sprintf("✓ Food compatibility: %d%%\n", score.FoodScore)
	}

	if score.ActivityScore > 0 {
		explanation += fmt.Sprintf("✓ Activity compatibility: %d%%\n", score.ActivityScore)
	}

	if score.LookingForScore > 0 {
		explanation += fmt.Sprintf("✓ Looking for compatibility bonus: +%d\n", score.LookingForScore)
	}

	explanation += fmt.Sprintf("Total Score: %d/100\n", score.TotalScore)

	if shouldMatch {
		explanation += "✅ RECOMMENDED: Good match based on compatibility"
	} else {
		explanation += "❌ NOT RECOMMENDED: Low compatibility score"
	}

	return explanation
}