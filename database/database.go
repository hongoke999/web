package database

import (
	"fmt"
	"log"
	"matchme/backend/models"
	"os"
	"path/filepath"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

var DB *gorm.DB

// GetSQLitePath returns the absolute path to the SQLite database file
func GetSQLitePath() string {
	// Try to get the project root directory
	projectRoot := os.Getenv("MATCHME_ROOT")
	if projectRoot == "" {
		// Default to current working directory
		cwd, err := os.Getwd()
		if err != nil {
			log.Printf("Warning: Could not get current directory: %v", err)
			return "matchme.db"
		}
		projectRoot = cwd
	}

	// Create database directory if it doesn't exist
	dbDir := filepath.Join(projectRoot, "data")
	if err := os.MkdirAll(dbDir, 0755); err != nil {
		log.Printf("Warning: Could not create database directory: %v", err)
		return filepath.Join(projectRoot, "matchme.db")
	}

	return filepath.Join(dbDir, "matchme.db")
}

// InitDB initializes the database connection based on environment
func InitDB(databaseURL string) (*gorm.DB, error) {
	var err error
	var dialector gorm.Dialector

	// Determine which database to use based on URL or environment
	if databaseURL != "" {
		// Use PostgreSQL if URL is provided
		dialector = postgres.Open(databaseURL)
		log.Println("Using PostgreSQL database")
	} else {
		// Use SQLite as default for development
		sqlitePath := GetSQLitePath()
		dialector = sqlite.Open(sqlitePath)
		log.Printf("Using SQLite database: %s", sqlitePath)
	}

	DB, err = gorm.Open(dialector, &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to database: %w", err)
	}

	log.Println("Database connection established")
	return DB, nil
}

// InitSQLite initializes SQLite database (for development)
func InitSQLite() (*gorm.DB, error) {
	sqlitePath := GetSQLitePath()
	
	// Create directory if it doesn't exist
	dbDir := filepath.Dir(sqlitePath)
	if err := os.MkdirAll(dbDir, 0755); err != nil {
		return nil, fmt.Errorf("failed to create database directory: %w", err)
	}

	DB, err := gorm.Open(sqlite.Open(sqlitePath), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to SQLite database: %w", err)
	}

	log.Printf("SQLite database connection established: %s", sqlitePath)
	return DB, nil
}

// InitPostgreSQL initializes PostgreSQL database (for production)
func InitPostgreSQL(databaseURL string) (*gorm.DB, error) {
	var err error
	DB, err = gorm.Open(postgres.Open(databaseURL), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to PostgreSQL database: %w", err)
	}

	log.Println("PostgreSQL database connection established")
	return DB, nil
}

// createMessageIndexes creates performance indexes for messages table
func createMessageIndexes(db *gorm.DB) error {
	// Check if SQLite or PostgreSQL
	if IsSQLite() {
		// SQLite indexes
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON messages(chat_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_read_status ON messages(read)").Error; err != nil {
			return err
		}
	} else {
		// PostgreSQL indexes
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON messages(chat_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_read_status ON messages(read)").Error; err != nil {
			return err
		}
	}

	log.Println("✅ Message indexes created successfully")
	return nil
}

// createTypingStatusIndexes creates performance indexes for typing_status table
func createTypingStatusIndexes(db *gorm.DB) error {
	if IsSQLite() {
		// SQLite indexes for typing_status
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_typing_status_user_id ON typing_statuses(user_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_typing_status_chat_id ON typing_statuses(chat_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_typing_status_timestamp ON typing_statuses(timestamp)").Error; err != nil {
			return err
		}
	} else {
		// PostgreSQL indexes for typing_status
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_typing_status_user_id ON typing_statuses(user_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_typing_status_chat_id ON typing_statuses(chat_id)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_typing_status_timestamp ON typing_statuses(timestamp)").Error; err != nil {
			return err
		}
	}

	log.Println("✅ Typing status indexes created successfully")
	return nil
}

// createUserIndexes creates performance indexes for users table
func createUserIndexes(db *gorm.DB) error {
	if IsSQLite() {
		// SQLite indexes for users
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_users_online_status ON users(is_online)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_users_last_seen ON users(last_seen)").Error; err != nil {
			return err
		}
	} else {
		// PostgreSQL indexes for users
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_users_online_status ON users(is_online)").Error; err != nil {
			return err
		}
		if err := db.Exec("CREATE INDEX IF NOT EXISTS idx_users_last_seen ON users(last_seen)").Error; err != nil {
			return err
		}
	}

	log.Println("✅ User indexes created successfully")
	return nil
}

// RunMigrations runs database migrations for all models
func RunMigrations(db *gorm.DB) error {
	err := db.AutoMigrate(
		&models.User{},
		&models.Profile{},
		&models.Connection{},
		&models.Message{},
		&models.TypingStatus{},
	)
	if err != nil {
		return fmt.Errorf("failed to run migrations: %w", err)
	}

	// Create performance indexes
	if err := createMessageIndexes(db); err != nil {
		log.Printf("Warning: Failed to create message indexes: %v", err)
		// Don't fail the entire migration if indexes fail
	}

	if err := createTypingStatusIndexes(db); err != nil {
		log.Printf("Warning: Failed to create typing status indexes: %v", err)
	}

	if err := createUserIndexes(db); err != nil {
		log.Printf("Warning: Failed to create user indexes: %v", err)
	}

	log.Println("✅ Database migrations completed successfully")
	return nil
}

func GetDB() *gorm.DB {
	return DB
}

// ResetDatabase resets the database (development only)
func ResetDatabase() error {
	if os.Getenv("ENVIRONMENT") == "production" {
		return fmt.Errorf("cannot reset database in production")
	}

	// Drop all tables
	err := DB.Migrator().DropTable(
		&models.User{},
		&models.Profile{},
		&models.Connection{},
		&models.Message{},
		&models.TypingStatus{},
	)
	if err != nil {
		return err
	}

	// Run migrations again
	return RunMigrations(DB)
}

// IsSQLite checks if the current database is SQLite
func IsSQLite() bool {
	if DB == nil {
		return false
	}
	
	// Check the database dialect
	dialector := DB.Dialector.Name()
	return dialector == "sqlite"
}

// IsPostgreSQL checks if the current database is PostgreSQL
func IsPostgreSQL() bool {
	if DB == nil {
		return false
	}
	
	dialector := DB.Dialector.Name()
	return dialector == "postgres"
}

// GetDatabaseInfo returns information about the current database
func GetDatabaseInfo() map[string]string {
	info := make(map[string]string)
	
	if IsSQLite() {
		info["type"] = "sqlite"
		info["path"] = GetSQLitePath()
	} else if IsPostgreSQL() {
		info["type"] = "postgresql"
		info["path"] = "PostgreSQL connection"
	} else {
		info["type"] = "unknown"
		info["path"] = "unknown"
	}
	
	return info
}

// SeedTestData seeds the database with test data (development only)
func SeedTestData(db *gorm.DB) error {
	if os.Getenv("ENVIRONMENT") == "production" {
		return fmt.Errorf("cannot seed test data in production")
	}

	log.Println("Seeding test data...")

	// Your existing test data seeding logic here
	// This would create test users, profiles, connections, etc.

	log.Println("✅ Test data seeded successfully")
	return nil
}

// CleanupExpiredTypingStatuses cleans up old typing status records
func CleanupExpiredTypingStatuses(db *gorm.DB) error {
	// Delete typing status records older than 1 hour
	result := db.Where("created_at < ?", time.Now().Add(-1*time.Hour)).Delete(&models.TypingStatus{})
	if result.Error != nil {
		return result.Error
	}
	
	if result.RowsAffected > 0 {
		log.Printf("Cleaned up %d expired typing status records", result.RowsAffected)
	}
	
	return nil
}