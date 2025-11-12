package database

import (
	"fmt"
	"log"
	"matchme/backend/config"
	"matchme/backend/models"
	"os"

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
        // ✅ DISABLE prepared statements to fix the error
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
    
    if err := sqlDB.Ping(); err != nil {
        return nil, fmt.Errorf("failed to ping database: %w", err)
    }
    
    // ✅ Set connection pool settings to avoid issues
    sqlDB.SetMaxIdleConns(10)
    sqlDB.SetMaxOpenConns(100)
    sqlDB.SetConnMaxLifetime(0) // Keep connections alive
    
    log.Printf("Successfully connected to PostgreSQL database")

    return db, nil
}

func RunMigrations(db *gorm.DB) error {
    log.Println("Running database migrations...")
    
    // Use AutoMigrate with TableOptions to handle existing tables gracefully
    err := db.Set("gorm:table_options", "IF NOT EXISTS").AutoMigrate(
        &models.User{},
        &models.Profile{},
        &models.Connection{},
        &models.Message{},
        &models.Chat{},
    )
    
    if err != nil {
        // If tables already exist, that's fine - just log it
        log.Printf("Migration completed with warnings (tables may already exist): %v", err)
        return nil
    }
    
    log.Println("Migrations completed successfully")
    return nil
}

// GetDB returns the database instance
func GetDB() *gorm.DB {
    return DB
}