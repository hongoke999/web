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
	
	for i := 0; i < 5; i++ {
		db, err = database.InitDB(cfg.DatabaseURL)
		if err == nil {
			break
		}
		log.Printf("Database connection attempt %d failed: %v", i+1, err)
		if i < 4 {
			time.Sleep(3 * time.Second)
		}
	}
	
	if err != nil {
		log.Fatal("Failed to connect to database after 5 attempts:", err)
	}

	// Run migrations
	if err := database.RunMigrations(db); err != nil {
		log.Printf("Migrations completed with warnings: %v", err)
		// Continue anyway - tables might already exist
	}

	// Auto-seed 100 users on startup (development only)
	if cfg.Environment == "development" && cfg.AutoSeed {
		log.Println("Development environment detected - checking if auto-seeding is needed...")
		if err := autoSeedDatabase(db, cfg.MinUsers); err != nil {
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
func autoSeedDatabase(db *gorm.DB, minUsers int) error {
	// Check if users already exist using a simple count
	var userCount int64
	if err := db.Model(&models.User{}).Count(&userCount).Error; err != nil {
		// If we get an error, try a raw query as fallback
		var count int
		if err := db.Raw("SELECT COUNT(*) FROM users").Scan(&count).Error; err != nil {
			log.Printf("Warning: Could not check user count, assuming database is empty: %v", err)
			userCount = 0
		} else {
			userCount = int64(count)
		}
	}

	// Only seed if database is empty or has very few users
	if userCount >= int64(minUsers) {
		log.Printf("Database already has %d users (>= %d), skipping auto-seeding", userCount, minUsers)
		return nil
	}

	log.Printf("Database has %d users (< %d), auto-seeding 100 users...", userCount, minUsers)
	
	// Use the comprehensive seeding script
	if err := scripts.SeedComprehensiveData(db); err != nil {
		return fmt.Errorf("comprehensive seeding failed: %v", err)
	}

	log.Println("Auto-seeding completed successfully!")
	return nil
}