package routes

import (
	"matchme/backend/config"
	"matchme/backend/handlers"
	"matchme/backend/middleware"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func SetupRoutes(r *gin.Engine, db *gorm.DB) {
    cfg := config.Load()
    
    // Add CORS middleware
    r.Use(middleware.CORSMiddleware())
    
    // Public routes
    auth := r.Group("/auth")
    {
        auth.POST("/register", handlers.Register)
        auth.POST("/login", handlers.Login)
        auth.POST("/logout", handlers.Logout)
    }

    // Development-only routes
    if cfg.Environment == "development" {
        dev := r.Group("/dev")
        {
            dev.POST("/reset-db", handlers.ResetDatabase)
            dev.POST("/backup-db", handlers.BackupDatabase)
            dev.GET("/db-info", handlers.GetDatabaseInfo)
        }
    }

    // Protected routes
    protected := r.Group("/api")
    protected.Use(middleware.AuthMiddleware())
    {
        protected.GET("/protected", handlers.ProtectedRoute)
        // Add other protected routes here
    }

    // Health check
    r.GET("/health", func(c *gin.Context) {
        c.JSON(200, gin.H{
            "status":      "ok",
            "environment": cfg.Environment,
            "database":    "connected",
        })
    })
}