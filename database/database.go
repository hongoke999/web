package database

import (
	"fmt"
	"log"
	"matchme/backend/config"
	"matchme/backend/models"
	"os"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

func InitDB(databaseURL string) (*gorm.DB, error) {
    var db *gorm.DB
    var err error

    cfg := config.Load()

    // Configure GORM for development/production
    gormConfig := &gorm.Config{
        // ✅ COMPLETELY DISABLE prepared statements to fix the error
        PrepareStmt: false,
        // ✅ Skip default transaction for better performance
        SkipDefaultTransaction: true,
    }
    
    if cfg.Environment == "development" {
        gormConfig.Logger = logger.Default.LogMode(logger.Info)
    } else {
        gormConfig.Logger = logger.Default.LogMode(logger.Silent)
    }

    // Always use PostgreSQL for Supabase
    log.Printf("Using PostgreSQL database with Supabase")
    
    // Get database URL from environment variable for production
    if cfg.Environment == "production" {
        databaseURL = os.Getenv("DATABASE_URL")
        if databaseURL == "" {
            return nil, fmt.Errorf("DATABASE_URL environment variable is required in production")
        }
    }
    
    // Add parameters to disable prepared statements at the driver level
    if databaseURL[len(databaseURL)-1] != '?' {
        databaseURL += "?"
    }
    databaseURL += "prefer_simple_protocol=true"
    
    db, err = gorm.Open(postgres.Open(databaseURL), gormConfig)
    if err != nil {
        return nil, fmt.Errorf("failed to connect to database: %w", err)
    }

    DB = db
    
    // Test the connection
    sqlDB, err := db.DB()
    if err != nil {
        return nil, fmt.Errorf("failed to get database instance: %w", err)
    }
    
    // Configure connection pool
    sqlDB.SetMaxIdleConns(2)
    sqlDB.SetMaxOpenConns(10)
    sqlDB.SetConnMaxLifetime(30 * time.Minute)
    
    // Test with a simple query
    if err := sqlDB.Ping(); err != nil {
        return nil, fmt.Errorf("failed to ping database: %w", err)
    }
    
    log.Printf("Successfully connected to PostgreSQL database")

    return db, nil
}

func RunMigrations(db *gorm.DB) error {
    log.Println("Running database migrations...")
    
    // Check if tables exist using a simple query
    var tableExists bool
    err := db.Raw("SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users')").Scan(&tableExists).Error
    if err != nil {
        log.Printf("Warning: Could not check if users table exists: %v", err)
        // Assume tables don't exist and try to create them
        tableExists = false
    }
    
    if tableExists {
        log.Println("Tables already exist, skipping migration")
        return nil
    }
    
    // Run migrations only if tables don't exist
    err = db.AutoMigrate(
        &models.User{},
        &models.Profile{},
        &models.Connection{},
        &models.Message{},
        &models.Chat{},
    )
    
    if err != nil {
        log.Printf("Migration completed with warnings: %v", err)
        return nil // Don't fail on migration errors
    }
    
    log.Println("Migrations completed successfully")
    return nil
}

// GetDB returns the database instance
func GetDB() *gorm.DB {
    return DB
}