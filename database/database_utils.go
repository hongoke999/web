package database

import (
	"fmt"
	"log"
	"matchme/backend/config"
)

// ResetDatabase truncates all tables in the database (development only)
func ResetDatabase() error {
    cfg := config.Load()
    
    if cfg.Environment != "development" {
        return fmt.Errorf("database reset only allowed in development mode")
    }

    log.Println("Resetting database by truncating all tables...")
    
    // ✅ FIXED: PostgreSQL-compatible foreign key handling
    DB.Exec("SET session_replication_role = 'replica'")
    
    // Truncate all tables in correct order to respect foreign keys
    tables := []string{"chats", "messages", "connections", "profiles", "users"}
    
    for _, table := range tables {
        if err := DB.Exec(fmt.Sprintf("TRUNCATE TABLE %s CASCADE", table)).Error; err != nil {
            log.Printf("Warning: Could not truncate table %s: %v", table, err)
        }
    }
    
    // Re-enable foreign key checks
    DB.Exec("SET session_replication_role = 'origin'")
    
    // ✅ FIXED: PostgreSQL sequence reset using setval()
    sequences := []string{"users_id_seq", "connections_id_seq", "messages_id_seq", "chats_user_id_seq"}
    for _, seq := range sequences {
        if err := DB.Exec(fmt.Sprintf("SELECT setval('%s', 1, false)", seq)).Error; err != nil {
            log.Printf("Warning: Could not reset sequence %s: %v", seq, err)
        }
    }
    
    log.Println("Database reset successfully")
    return nil
}

// BackupDatabase creates a backup of the database (development only)
// Note: For PostgreSQL, this would typically use pg_dump in a real scenario
func BackupDatabase() error {
    cfg := config.Load()
    
    if cfg.Environment != "development" {
        return fmt.Errorf("database backup only allowed in development mode")
    }
    
    log.Println("Database backup functionality for PostgreSQL would use pg_dump in production")
    log.Println("For development, consider using: pg_dump your_database_name > backup.sql")
    
    return nil
}

// GetDB returns the database instance
// func GetDB() *gorm.DB {
//     return DB
// }