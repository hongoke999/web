package main

import (
	"fmt"
	"log"
	"matchme/backend/config"
	"matchme/backend/models"
	"matchme/database"
	"matchme/backend/websocket"
	"matchme/backend/routes"
	"matchme/scripts"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func main() {
	// Load configuration
	cfg := config.Load()

	// Initialize database with retry logic
	var db *gorm.DB
	var err error
	
	for i := 0; i < 3; i++ {
		db, err = database.InitDB(cfg.DatabaseURL)
		if err == nil {
			break
		}
		log.Printf("Database connection attempt %d failed: %v", i+1, err)
		time.Sleep(2 * time.Second)
	}
	
	if err != nil {
		log.Fatal("Failed to connect to database after 3 attempts:", err)
	}

	// Run migrations
	if err := database.RunMigrations(db); err != nil {
		log.Printf("Migrations completed with warnings: %v", err)
		// Continue anyway - tables might already exist
	}

	// Auto-seed 100 users on startup (development only)
	if cfg.Environment == "development" {
		log.Println("Development environment detected - checking if auto-seeding is needed...")
		if err := autoSeedDatabase(db); err != nil {
			log.Printf("Auto-seeding failed: %v", err)
		}
	}

	// Initialize WebSocket hub FIRST
	websocket.InitHub()
	log.Println("WebSocket hub initialized")

	// Initialize Gin router
	r := gin.Default()

	// Add request size limits
	r.MaxMultipartMemory = 8 << 20 // 8 MiB

	// Setup routes (security headers are applied in routes setup)
	routes.SetupRoutes(r, db)

	// Start server
	log.Printf("Server starting on port %s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatal("Failed to start server:", err)
	}
}

// autoSeedDatabase automatically seeds the database with 100 users if empty
func autoSeedDatabase(db *gorm.DB) error {
	// Check if users already exist to avoid re-seeding
	var userCount int64
	if err := db.Model(&models.User{}).Count(&userCount).Error; err != nil {
		// If we get prepared statement error, assume database has data and skip seeding
		if isPreparedStatementError(err) {
			log.Printf("Database appears to have existing data, skipping auto-seeding")
			return nil
		}
		return fmt.Errorf("failed to check user count: %v", err)
	}

	// Only seed if database is empty or has very few users
	if userCount > 10 {
		log.Printf("Database already has %d users, skipping auto-seeding", userCount)
		return nil
	}

	log.Printf("Database has %d users, auto-seeding 100 users...", userCount)
	
	// Use the comprehensive seeding script
	if err := scripts.SeedComprehensiveData(db); err != nil {
		return fmt.Errorf("comprehensive seeding failed: %v", err)
	}

	log.Println("Auto-seeding completed successfully!")
	return nil
}

// Helper to check if error is a prepared statement error
func isPreparedStatementError(err error) bool {
	if err == nil {
		return false
	}
	errorStr := err.Error()
	return contains(errorStr, "prepared statement") && contains(errorStr, "already exists")
}

func contains(s, substr string) bool {
	return len(s) >= len(substr) && (s == substr || len(s) > len(substr) && (s[0:len(substr)] == substr || contains(s[1:], substr)))
}