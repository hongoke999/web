package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"strings"

	"github.com/joho/godotenv"
	_ "github.com/lib/pq"
)

func main() {
	// Load .env file
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using system environment variables")
	}

	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL environment variable is required")
	}

	// Add binary_parameters=yes to prevent prepared statement caching issues
	if !strings.Contains(dbURL, "binary_parameters=") {
		if strings.Contains(dbURL, "?") {
			dbURL += "&binary_parameters=yes"
		} else {
			dbURL += "?binary_parameters=yes"
		}
	}

	db, err := sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer db.Close()

	// Drop all tables in correct order (due to foreign key constraints)
	tables := []string{
		"dismissals",
		"messages", 
		"connections",
		"profiles",
		"users",
	}

	for _, table := range tables {
		_, err := db.Exec(fmt.Sprintf("DROP TABLE IF EXISTS %s CASCADE", table))
		if err != nil {
			log.Printf("Error dropping table %s: %v", table, err)
		} else {
			log.Printf("Dropped table: %s", table)
		}
	}

	log.Println("Database reset complete! Run the server to recreate tables with migrations.")
}