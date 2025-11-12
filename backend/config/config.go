package config

import (
    "log"
	"os"
	"strconv"
    "github.com/joho/godotenv"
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
        // Load .env file
    err := godotenv.Load()
    if err != nil {
        log.Printf("Warning: Error loading .env file: %v", err)
        log.Println("Falling back to environment variables...")
    }

    env := getEnv("ENVIRONMENT", "development")
    
    // For both development and production, use PostgreSQL (Supabase)
    dbURL := getEnv("DATABASE_URL", "postgresql://postgres.qkkesygpephfgnojvicp:h1t3n-m1tsurug1-ryu@aws-1-eu-west-1.pooler.supabase.com:6543/postgres")
    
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