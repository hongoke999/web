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

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func main() {
	// Load configuration
	cfg := config.Load()

	// Initialize database
	db, err := database.InitDB(cfg.DatabaseURL)
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}

	// Run migrations
	database.RunMigrations(db)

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