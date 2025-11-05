package main

import (
	"log"
	"matchme/backend/config"
	"matchme/backend/models"
	"matchme/database"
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
    if err := database.RunMigrations(db); err != nil {
        log.Fatal("Failed to run migrations:", err)
    }

    // Auto-seed in development mode
    if cfg.Environment == "development" && cfg.AutoSeed {
        if err := autoSeedDatabase(db, cfg); err != nil {
            log.Printf("Auto-seeding failed: %v", err)
        }
    }

    // Initialize Gin router
    r := gin.Default()

    // Setup routes
    routes.SetupRoutes(r, db)

    // Start server
    log.Printf("Server starting on port %s", cfg.Port)
    if err := r.Run(":" + cfg.Port); err != nil {
        log.Fatal("Failed to start server:", err)
    }
}

// autoSeedDatabase checks if seeding is needed and seeds the database
func autoSeedDatabase(db *gorm.DB, cfg *config.Config) error {
    // Check if users already exist
    var userCount int64
    if err := db.Model(&models.User{}).Count(&userCount).Error; err != nil {
        return err
    }

    // Only seed if no users exist
    if userCount == 0 {
        log.Printf("Auto-seeding database with %d users...", cfg.SeedUserCount)
        
        if err := scripts.SeedTestData(db); err != nil {
            return err
        }
        
        log.Println("Auto-seeding completed successfully")
    } else {
        log.Printf("Database already contains %d users, skipping auto-seed", userCount)
    }

    return nil
}