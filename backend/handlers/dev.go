package handlers

import (
	"fmt"
	"log"
	"matchme/backend/models"
	"matchme/backend/utils"
	"matchme/database"
	"matchme/scripts"
	"net/http"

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

// SeedTestData seeds the database with 100 test users
func SeedTestData(c *gin.Context) {
	db := database.GetDB()
	
	// Clear existing data first for a fresh start
	if err := clearExistingData(db); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to clear existing data: " + err.Error()})
		return
	}
	
	// Seed with comprehensive data (100 users)
	if err := scripts.SeedComprehensiveData(db); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":      "100 users seeded successfully", 
		"users_created": 100,
		"note":         "Database cleared and fresh data loaded",
	})
}

// TestMatchingAlgorithm tests the matching between two profiles
func TestMatchingAlgorithm(c *gin.Context) {
	var req MatchTestRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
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

// Helper function to clear existing data
func clearExistingData(db *gorm.DB) error {
	// ✅ FIXED: PostgreSQL-compatible data clearing
	// Disable triggers for PostgreSQL
	if err := db.Exec("SET session_replication_role = 'replica'").Error; err != nil {
		log.Printf("Warning: Could not disable triggers: %v", err)
	}

	// Delete in reverse order of dependencies using TRUNCATE for PostgreSQL
	tables := []string{"chats", "messages", "connections", "profiles", "users"}
	
	for _, table := range tables {
		// Use TRUNCATE for PostgreSQL (faster and resets sequences)
		if err := db.Exec(fmt.Sprintf("TRUNCATE TABLE %s CASCADE", table)).Error; err != nil {
			log.Printf("Warning: Could not truncate table %s: %v", table, err)
			// Fallback to DELETE if TRUNCATE fails
			if err := db.Exec(fmt.Sprintf("DELETE FROM %s", table)).Error; err != nil {
				log.Printf("Warning: Could not delete from table %s: %v", table, err)
			}
		}
	}
	
	// Re-enable triggers
	if err := db.Exec("SET session_replication_role = 'origin'").Error; err != nil {
		log.Printf("Warning: Could not re-enable triggers: %v", err)
	}

	// ✅ FIXED: PostgreSQL sequence reset using setval()
	sequences := []string{"users_id_seq", "connections_id_seq", "messages_id_seq", "chats_user_id_seq"}
	for _, seq := range sequences {
		if err := db.Exec(fmt.Sprintf("SELECT setval('%s', 1, false)", seq)).Error; err != nil {
			log.Printf("Warning: Could not reset sequence %s: %v", seq, err)
		}
	}
	
	return nil
}