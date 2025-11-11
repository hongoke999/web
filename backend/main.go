package main

import (
	"log"
	"matchme/backend/config"
	"matchme/database"
	"matchme/backend/websocket"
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