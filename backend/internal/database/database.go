package database

import (
	"database/sql"
	"fmt"
	"strings"

	_ "github.com/lib/pq"
)

func Connect(dbURL string) (*sql.DB, error) {
	// Add binary_parameters=yes to prevent prepared statement caching issues
	if !strings.Contains(dbURL, "binary_parameters=") {
		if strings.Contains(dbURL, "?") {
			dbURL += "&binary_parameters=yes"
		} else {
			dbURL += "?binary_parameters=yes"
		}
	}
	
	// Ensure sslmode is set if not provided
	if !strings.Contains(dbURL, "sslmode=") {
		if strings.Contains(dbURL, "?") {
			dbURL += "&sslmode=disable"
		} else {
			dbURL += "?sslmode=disable"
		}
	}

	db, err := sql.Open("postgres", dbURL)
	if err != nil {
		return nil, fmt.Errorf("error opening database: %w", err)
	}

	if err := db.Ping(); err != nil {
		return nil, fmt.Errorf("error connecting to database: %w", err)
	}

	db.SetMaxOpenConns(25)
	db.SetMaxIdleConns(5)

	return db, nil
}

func RunMigrations(db *sql.DB) error {
	// First, enable required extensions
	extensions := []string{
		"CREATE EXTENSION IF NOT EXISTS postgis",
		"CREATE EXTENSION IF NOT EXISTS cube", 
		"CREATE EXTENSION IF NOT EXISTS earthdistance",
	}

	for _, extension := range extensions {
		if _, err := db.Exec(extension); err != nil {
			// Log but don't fail - extensions might already exist or require superuser privileges
			fmt.Printf("Note: Could not create extension (%s): %v\n", extension, err)
		}
	}

	migrations := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			email VARCHAR(255) UNIQUE NOT NULL,
			password_hash VARCHAR(255) NOT NULL,
			profile_picture TEXT,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS profiles (
			user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
			username VARCHAR(100) NOT NULL,
			first_name VARCHAR(100),
			last_name VARCHAR(100),
			about_me TEXT,
			interests TEXT[],
			hobbies TEXT[],
			music_genres TEXT[],
			food_types TEXT[],
			latitude DOUBLE PRECISION,
			longitude DOUBLE PRECISION,
			max_radius_km INTEGER DEFAULT 50,
			looking_for TEXT[],
			is_complete BOOLEAN DEFAULT FALSE,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS connections (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			requester_id UUID REFERENCES users(id) ON DELETE CASCADE,
			receiver_id UUID REFERENCES users(id) ON DELETE CASCADE,
			status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			UNIQUE(requester_id, receiver_id)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_connections_requester ON connections(requester_id)`,
		`CREATE INDEX IF NOT EXISTS idx_connections_receiver ON connections(receiver_id)`,
		`CREATE INDEX IF NOT EXISTS idx_connections_status ON connections(status)`,
		`CREATE TABLE IF NOT EXISTS messages (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
			receiver_id UUID REFERENCES users(id) ON DELETE CASCADE,
			content TEXT NOT NULL,
			read BOOLEAN DEFAULT FALSE,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id)`,
		`CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages(receiver_id)`,
		`CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC)`,
		`CREATE TABLE IF NOT EXISTS dismissals (
			user_id UUID REFERENCES users(id) ON DELETE CASCADE,
			dismissed_id UUID REFERENCES users(id) ON DELETE CASCADE,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			PRIMARY KEY(user_id, dismissed_id)
		)`,
		`CREATE INDEX IF NOT EXISTS idx_dismissals_user ON dismissals(user_id)`,
		// Add spatial index for location queries if PostGIS is available
		`DO $$ 
		BEGIN 
			IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
				CREATE INDEX IF NOT EXISTS idx_profiles_location ON profiles USING gist (ll_to_earth(latitude, longitude));
			END IF;
		END $$`,
	}

	for _, migration := range migrations {
		if _, err := db.Exec(migration); err != nil {
			return fmt.Errorf("migration failed: %w", err)
		}
	}

	return nil
}