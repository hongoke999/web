package config

import (
	"os"
	"strconv"

	"github.com/joho/godotenv"
)

type Config struct {
	DatabaseURL string
	JWTSecret   string
	Port        string
	Environment string
	UseSQLite   bool
}

// LoadConfig loads configuration from .env file and environment variables
func LoadConfig() Config {
	// Try to load .env file (ignore error if it doesn't exist)
	godotenv.Load()

	databaseURL := getEnv("DATABASE_URL", "")
	useSQLite := getEnv("USE_SQLITE", "true") == "true"

	// If no DATABASE_URL is provided and we're not explicitly using SQLite,
	// try to construct a default PostgreSQL URL
	if databaseURL == "" && !useSQLite {
		databaseURL = "postgres://matchme_user:password@localhost:5432/matchme?sslmode=disable"
	}

	return Config{
		DatabaseURL: databaseURL,
		JWTSecret:   getEnv("JWT_SECRET", "your-development-secret-key-change-in-production"),
		Port:        getEnv("PORT", "8080"),
		Environment: getEnv("ENVIRONMENT", "development"),
		UseSQLite:   useSQLite,
	}
}

// getEnv gets an environment variable with a fallback value
func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

// getEnvBool gets a boolean environment variable with a fallback value
func getEnvBool(key string, defaultValue bool) bool {
	if value := os.Getenv(key); value != "" {
		if boolValue, err := strconv.ParseBool(value); err == nil {
			return boolValue
		}
	}
	return defaultValue
}

// GetDatabaseConfig returns database-specific configuration
func GetDatabaseConfig() map[string]string {
	return map[string]string{
		"database_url": getEnv("DATABASE_URL", ""),
		"use_sqlite":   strconv.FormatBool(getEnvBool("USE_SQLITE", true)),
		"environment":  getEnv("ENVIRONMENT", "development"),
	}
}