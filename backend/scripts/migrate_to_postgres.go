package scriptss

import (
	"fmt"
	"log"
	"os"

	"gorm.io/driver/postgres"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

// Database models (copy from your models package)
type User struct {
    ID           uint   `gorm:"primaryKey"`
    Email        string `gorm:"uniqueIndex"`
    PasswordHash string
    // Add other fields as needed
}

func main() {
    if len(os.Args) < 3 {
        log.Fatal("Usage: go run migrate_to_postgres.go <sqlite_db_path> <postgres_url>")
    }

    sqlitePath := os.Args[1]
    postgresURL := os.Args[2]

    // Connect to SQLite
    sqliteDB, err := gorm.Open(sqlite.Open(sqlitePath), &gorm.Config{})
    if err != nil {
        log.Fatal("Failed to connect to SQLite:", err)
    }

    // Connect to PostgreSQL
    postgresDB, err := gorm.Open(postgres.Open(postgresURL), &gorm.Config{})
    if err != nil {
        log.Fatal("Failed to connect to PostgreSQL:", err)
    }

    // Run migrations on PostgreSQL
    err = postgresDB.AutoMigrate(&User{})
    if err != nil {
        log.Fatal("Failed to migrate PostgreSQL:", err)
    }

    // Migrate data
    var users []User
    sqliteDB.Find(&users)

    for _, user := range users {
        postgresDB.Create(&user)
    }

    fmt.Printf("Successfully migrated %d users to PostgreSQL\n", len(users))
}