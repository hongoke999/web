package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type DevHandler struct {
	db *gorm.DB
}

func NewDevHandler(db *gorm.DB) *DevHandler {
	return &DevHandler{db: db}
}

// GetDatabaseInfo returns database configuration information
func (h *DevHandler) GetDatabaseInfo(c *gin.Context) {
	dbType := "postgresql"
	dbPath := "PostgreSQL connection"
	
	if database.IsSQLite() {
		dbType = "sqlite"
		dbPath = database.GetSQLitePath()
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"database_type": dbType,
			"database_path": dbPath,
			"environment":   "development",
		},
	})
}

// ResetDatabase resets database to initial state
func (h *DevHandler) ResetDatabase(c *gin.Context) {
	// Drop all tables including the new TypingStatus
	h.db.Migrator().DropTable(
		&models.User{}, 
		&models.Profile{}, 
		&models.Connection{}, 
		&models.Message{},
		&models.TypingStatus{},
	)
	
	// Run migrations again including all models
	h.db.AutoMigrate(
		&models.User{},
		&models.Profile{},
		&models.Connection{},
		&models.Message{},
		&models.TypingStatus{},
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful", 
		"data": gin.H{
			"message": "Database reset successfully",
		},
	})
}

// SeedTestData seeds database with test users
func (h *DevHandler) SeedTestData(c *gin.Context) {
	// Create some test users
	testUsers := []models.User{
		{
			Email:        "test1@example.com",
			PasswordHash: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi", // "password"
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
		{
			Email:        "test2@example.com", 
			PasswordHash: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi",
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
	}

	for _, user := range testUsers {
		h.db.Create(&user)
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message": "Test data seeded successfully",
		},
	})
}

// TestMatchingAlgorithm tests the matching algorithm between two profiles
func (h *DevHandler) TestMatchingAlgorithm(c *gin.Context) {
	var request struct {
		User1Profile models.Profile `json:"user1_profile"`
		User2Profile models.Profile `json:"user2_profile"`
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	// Calculate match score (simplified for now)
	score := 75 // Placeholder score

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"score": score,
			"should_match": score > 50,
			"explanation": "Match Analysis:\n✓ Location compatibility: Good\n✓ Interest compatibility: Moderate",
		},
	})
}