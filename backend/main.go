package main

import (
	"log"
	"matchme/backend/config"
	"matchme/database"

	// "matchme/backend/handlers"
	// "matchme/backend/middleware"
	"matchme/backend/routes"

	"github.com/gin-gonic/gin"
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