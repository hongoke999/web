package main

import (
	"log"
	"matchme/backend/config"
	"matchme/backend/handlers"
	"matchme/backend/models"
	"matchme/backend/routes"
	"matchme/backend/ws"
	"matchme/database"
	"os"
	"os/signal"
	"syscall"
	"time"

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

	// Run migrations including all models
	migrationErr := runCompleteMigrations(db)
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

	// Add recovery middleware for production
	if cfg.IsProduction() {
		router.Use(gin.Recovery())
	}

	// Setup routes with health checks
	healthHandler := handlers.NewHealthHandler(db, hub)
	routes.SetupRoutes(router, db, hub, healthHandler)

	// Add graceful shutdown
	setupGracefulShutdown(healthHandler)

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
	log.Printf("⚡ Rate Limiting: %d RPS, %d burst", cfg.RateLimitRPS, cfg.RateLimitBurst)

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

// runCompleteMigrations ensures all tables are created including typing_status
func runCompleteMigrations(db *gorm.DB) error {
	// Migrate all models including the new TypingStatus
	err := db.AutoMigrate(
		&models.User{},
		&models.Profile{},
		&models.Connection{},
		&models.Message{},
		&models.TypingStatus{},
	)
	
	if err != nil {
		return err
	}
	
	log.Println("✅ Database migrations completed successfully")
	log.Println("✅ User table migrated")
	log.Println("✅ Profile table migrated") 
	log.Println("✅ Connection table migrated")
	log.Println("✅ Message table migrated")
	log.Println("✅ TypingStatus table migrated")
	
	return nil
}

// setupGracefulShutdown sets up graceful shutdown handling
func setupGracefulShutdown(healthHandler *handlers.HealthHandler) {
	// Channel to listen for interrupt or terminate signals
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		// Wait for shutdown signal
		sig := <-sigChan
		log.Printf("Received signal %v, initiating graceful shutdown...", sig)

		// Mark service as not ready
		healthHandler.SetReady(false)

		// Give load balancer time to stop sending traffic
		log.Println("Waiting for connections to drain...")
		time.Sleep(5 * time.Second)

		log.Println("Graceful shutdown completed")
		os.Exit(0)
	}()
}

// maskSecret masks the JWT secret for logging
func maskSecret(secret string) string {
	if len(secret) <= 8 {
		return "***"
	}
	return secret[:4] + "***" + secret[len(secret)-4:]
}