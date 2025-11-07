package middleware

import (
	"matchme/backend/config"
	"strings"

	"github.com/gin-gonic/gin"
)

func CORSMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		cfg := config.Load()
		origin := c.Request.Header.Get("Origin")
		
		// Allow specific origins
		allowedOrigins := []string{
			"http://localhost:5173",
			"http://127.0.0.1:5173", 
			"http://localhost:3000",
			"http://localhost:8080",
		}

		// Add production domains in production mode
		if cfg.Environment == "production" {
			allowedOrigins = append(allowedOrigins, 
				"https://yourdomain.com",
				"https://www.yourdomain.com",
			)
		}

		allowOrigin := ""
		for _, allowed := range allowedOrigins {
			if origin == allowed {
				allowOrigin = origin
				break
			}
		}

		// In development, allow any localhost origin
		if allowOrigin == "" && cfg.Environment == "development" && strings.HasPrefix(origin, "http://localhost") {
			allowOrigin = origin
		}

		if allowOrigin != "" {
			c.Header("Access-Control-Allow-Origin", allowOrigin)
			c.Header("Access-Control-Allow-Credentials", "true")
			c.Header("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, Accept, Origin, Cache-Control, X-Requested-With, X-Client-Version, X-Platform")
			c.Header("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE, PATCH")
			c.Header("Access-Control-Expose-Headers", "Content-Length, X-Total-Count")
			c.Header("Access-Control-Max-Age", "86400") // 24 hours
		}

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	}
}