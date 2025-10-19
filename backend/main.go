package main

import (
	"log"
	"matchme/backend/config"
	"matchme/backend/routes"
	"matchme/backend/ws"
	"matchme/database"
	"os"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"gorm.io/gorm"
)

func main() {
	// Load environment variables based on environment
	loadEnvironment()

	// Load configuration
	cfg := config.LoadConfig()

	// Initialize database based on configuration
	var dbErr error
	var db *gorm.DB

	if cfg.UseSQLite {
		db, dbErr = database.InitSQLite()
	} else {
		db, dbErr = database.InitPostgreSQL(cfg.DatabaseURL)
	}

	if dbErr != nil {
		log.Fatal("Failed to connect to database:", dbErr)
	}

	// Run migrations
	migrationErr := database.RunMigrations(db)
	if migrationErr != nil {
		log.Fatal("Failed to run migrations:", migrationErr)
	}

	// Initialize WebSocket hub
	hub := ws.NewChatHub(db)
	go hub.Run()

	// Setup Gin router with mode based on environment
	if cfg.Environment == "production" {
		gin.SetMode(gin.ReleaseMode)
	} else {
		gin.SetMode(gin.DebugMode)
	}

	router := gin.Default()

	// Setup routes
	routes.SetupRoutes(router, db, hub)

	// Log startup information
	log.Printf("🎯 Environment: %s", cfg.Environment)
	if database.IsSQLite() {
			log.Println("💾 Database: SQLite")
			log.Printf("   Path: %s", database.GetSQLitePath())
	} else if database.IsPostgreSQL() {
			log.Println("🐘 Database: PostgreSQL")
	} else {
			log.Println("❓ Database: Unknown")
	}
	log.Printf("🌐 Server starting on port %s", cfg.Port)
	log.Printf("🔐 JWT Secret: %s", maskSecret(cfg.JWTSecret))
	log.Printf("📡 WebSocket Hub: Initialized and running")

	// Start server
	log.Fatal(router.Run(":" + cfg.Port))
}

// loadEnvironment loads the appropriate .env file
func loadEnvironment() {
	env := os.Getenv("ENVIRONMENT")
	if env == "" {
		env = "development"
	}

	// Try to load environment-specific file
	filename := ".env." + env
	if _, err := os.Stat(filename); err == nil {
		if err := godotenv.Load(filename); err != nil {
			log.Printf("Warning: Failed to load %s: %v", filename, err)
		} else {
			log.Printf("Loaded environment from %s", filename)
			return
		}
	}

	// Fallback to default .env file
	if err := godotenv.Load(); err != nil {
		log.Printf("Warning: No .env file found, using default values")
	}
}

// maskSecret masks the JWT secret for logging
func maskSecret(secret string) string {
	if len(secret) <= 8 {
		return "***"
	}
	return secret[:4] + "***" + secret[len(secret)-4:]
}