package database

import (
	"fmt"
	"log"
	"matchme/backend/config"
	"matchme/backend/models"
	"strings"

	"gorm.io/driver/postgres"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

func InitDB(databaseURL string) (*gorm.DB, error) {
    var db *gorm.DB
    var err error

    cfg := config.Load()

    // Configure GORM for development/production
    gormConfig := &gorm.Config{}
    if cfg.Environment == "development" {
        gormConfig.Logger = logger.Default.LogMode(logger.Info)
    } else {
        gormConfig.Logger = logger.Default.LogMode(logger.Silent)
    }

    if strings.HasPrefix(databaseURL, "sqlite://") {
        // SQLite configuration
        dbPath := strings.TrimPrefix(databaseURL, "sqlite://")
        log.Printf("Using SQLite database: %s", dbPath)
        
        db, err = gorm.Open(sqlite.Open(dbPath), gormConfig)
    } else {
        // PostgreSQL configuration
        log.Printf("Using PostgreSQL database")
        db, err = gorm.Open(postgres.Open(databaseURL), gormConfig)
    }

    if err != nil {
        return nil, fmt.Errorf("failed to connect to database: %w", err)
    }

    DB = db
    return db, nil
}

func RunMigrations(db *gorm.DB) error {
    log.Println("Running database migrations...")
    
    // Enable foreign keys for SQLite
    if dialect := db.Dialector.Name(); dialect == "sqlite" {
        db.Exec("PRAGMA foreign_keys = ON")
    }

    err := db.AutoMigrate(
        &models.User{},
        &models.Profile{},
        &models.Connection{},
        &models.Message{},
        &models.Chat{},
    )
    
    if err != nil {
        return fmt.Errorf("migration failed: %w", err)
    }
    
    log.Println("Migrations completed successfully")
    return nil
}

// GetDB returns the database instance
func GetDB() *gorm.DB {
    return DB
}