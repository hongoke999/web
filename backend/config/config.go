package config

import (
	// "fmt"
	"os"
	"strconv"
)

type Config struct {
    DatabaseURL    string
    JWTSecret      string
    Port           string
    Environment    string // "development" or "production"
    AutoSeed       bool   // New: Auto-seed in development
    SeedUserCount  int    // New: Number of users to seed
}

func Load() *Config {
    env := getEnv("ENVIRONMENT", "development")
    
    // For development, use SQLite; for production, use PostgreSQL
    var dbURL string
    if env == "production" {
        dbURL = getEnv("DATABASE_URL", "postgres://user:password@localhost:5432/matchme")
    } else {
        dbURL = getEnv("DATABASE_URL", "sqlite://matchme.db")
    }

    return &Config{
        DatabaseURL:   dbURL,
        JWTSecret:     getEnv("JWT_SECRET", "your-super-secret-jwt-key-change-in-production"),
        Port:          getEnv("PORT", "8080"),
        Environment:   env,
        AutoSeed:      getEnv("AUTO_SEED", "true") == "true",
        SeedUserCount: getEnvAsInt("SEED_USER_COUNT", 100),
    }
}

func getEnv(key, defaultValue string) string {
    value := os.Getenv(key)
    if value == "" {
        return defaultValue
    }
    return value
}

func getEnvAsInt(key string, defaultValue int) int {
    value := os.Getenv(key)
    if value == "" {
        return defaultValue
    }
    
    result, err := strconv.Atoi(value)
    if err != nil {
        return defaultValue
    }
    return result
}