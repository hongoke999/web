package config

import (
	"os"
	"strconv"
)

type Config struct {
    DatabaseURL string
    JWTSecret   string
    Port        string
    Environment string // "development" or "production"
    AutoSeed    bool   // Whether to auto-seed on startup
    MinUsers    int    // Minimum users before auto-seeding triggers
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

    // Auto-seeding configuration
    autoSeed := getEnvBool("AUTO_SEED", env == "development")
    minUsers := getEnvInt("MIN_USERS", 10)

    return &Config{
        DatabaseURL: dbURL,
        JWTSecret:   getEnv("JWT_SECRET", "your-super-secret-jwt-key-change-in-production"),
        Port:        getEnv("PORT", "8080"),
        Environment: env,
        AutoSeed:    autoSeed,
        MinUsers:    minUsers,
    }
}

func getEnv(key, defaultValue string) string {
    value := os.Getenv(key)
    if value == "" {
        return defaultValue
    }
    return value
}

func getEnvBool(key string, defaultValue bool) bool {
    value := os.Getenv(key)
    if value == "" {
        return defaultValue
    }
    parsed, err := strconv.ParseBool(value)
    if err != nil {
        return defaultValue
    }
    return parsed
}

func getEnvInt(key string, defaultValue int) int {
    value := os.Getenv(key)
    if value == "" {
        return defaultValue
    }
    parsed, err := strconv.Atoi(value)
    if err != nil {
        return defaultValue
    }
    return parsed
}