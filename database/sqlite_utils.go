package database

import (
	"fmt"
	"log"
	"matchme/backend/config"
	"os"
	"strings"
)

// ResetDatabase deletes and recreates the SQLite database (development only)
func ResetDatabase() error {
    cfg := config.Load()
    
    if cfg.Environment != "development" {
        return fmt.Errorf("database reset only allowed in development mode")
    }

    if strings.HasPrefix(cfg.DatabaseURL, "sqlite://") {
        dbPath := strings.TrimPrefix(cfg.DatabaseURL, "sqlite://")
        
        // Remove existing database file
        if err := os.Remove(dbPath); err != nil && !os.IsNotExist(err) {
            return fmt.Errorf("failed to remove database file: %w", err)
        }
        
        log.Println("Database reset successfully")
        
        // Reinitialize database
        db, err := InitDB(cfg.DatabaseURL)
        if err != nil {
            return err
        }
        
        return RunMigrations(db)
    }
    
    return fmt.Errorf("reset only supported for SQLite databases")
}

// BackupDatabase creates a backup of SQLite database (development only)
func BackupDatabase() error {
    cfg := config.Load()
    
    if strings.HasPrefix(cfg.DatabaseURL, "sqlite://") {
        dbPath := strings.TrimPrefix(cfg.DatabaseURL, "sqlite://")
        backupPath := dbPath + ".backup"
        
        data, err := os.ReadFile(dbPath)
        if err != nil {
            return fmt.Errorf("failed to read database file: %w", err)
        }
        
        if err := os.WriteFile(backupPath, data, 0644); err != nil {
            return fmt.Errorf("failed to write backup file: %w", err)
        }
        
        log.Printf("Database backed up to: %s", backupPath)
        return nil
    }
    
    return fmt.Errorf("backup only supported for SQLite databases")
}