package config

import (
	"os"
	"strconv"

	"github.com/joho/godotenv"
)

type Config struct {
	DatabaseURL    string
	JWTSecret      string
	Port           string
	Environment    string
	UseSQLite      bool
	WebSocketHost  string
	WebSocketPort  string
	RedisURL       string // For production scaling
	RateLimitRPS   int    // Requests per second for rate limiting
	RateLimitBurst int    // Burst capacity for rate limiting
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

	// Rate limiting configuration
	rateLimitRPS := getEnvInt("RATE_LIMIT_RPS", 10)
	rateLimitBurst := getEnvInt("RATE_LIMIT_BURST", 20)

	return Config{
		DatabaseURL:    databaseURL,
		JWTSecret:      getEnv("JWT_SECRET", "your-development-secret-key-change-in-production"),
		Port:           getEnv("PORT", "8080"),
		Environment:    getEnv("ENVIRONMENT", "development"),
		UseSQLite:      useSQLite,
		WebSocketHost:  getEnv("WS_HOST", "localhost"),
		WebSocketPort:  getEnv("WS_PORT", "8080"),
		RedisURL:       getEnv("REDIS_URL", ""),
		RateLimitRPS:   rateLimitRPS,
		RateLimitBurst: rateLimitBurst,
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

// getEnvInt gets an integer environment variable with a fallback value
func getEnvInt(key string, defaultValue int) int {
	if value := os.Getenv(key); value != "" {
		if intValue, err := strconv.Atoi(value); err == nil {
			return intValue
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

// IsProduction checks if the environment is production
func (c *Config) IsProduction() bool {
	return c.Environment == "production"
}

// IsDevelopment checks if the environment is development
func (c *Config) IsDevelopment() bool {
	return c.Environment == "development"
}

// ShouldUseRedis checks if Redis should be used for rate limiting
func (c *Config) ShouldUseRedis() bool {
	return c.RedisURL != "" && c.IsProduction()
}