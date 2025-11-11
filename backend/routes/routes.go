package routes

import (
	"matchme/backend/config"
	"matchme/backend/handlers"
	"matchme/backend/middleware"
	"matchme/backend/websocket"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func SetupRoutes(r *gin.Engine, db *gorm.DB) {
	cfg := config.Load()

	// Add Security Headers middleware FIRST - applies to ALL routes
	r.Use(middleware.SecurityHeadersMiddleware())
	
	// Add CORS middleware SECOND
	r.Use(middleware.CORSMiddleware())

	// Serve static files (avatars)
	r.Static("/uploads", "./uploads")

	// WebSocket route - MUST BE AT ROOT LEVEL, not in any group
	r.GET("/ws", websocket.HandleWebSocket)

	// WebSocket health check
	r.GET("/ws/health", func(c *gin.Context) {
		onlineCount := websocket.GetConnectedUsersCount()
		c.JSON(200, gin.H{
			"status":       "ok",
			"online_users": onlineCount,
			"websocket":    "active",
		})
	})

	// Debug endpoint to check headers
	r.GET("/debug-headers", func(c *gin.Context) {
		headers := make(map[string]string)
		for k, v := range c.Writer.Header() {
			if len(v) > 0 {
				headers[k] = v[0]
			}
		}
		
		c.JSON(200, gin.H{
			"message": "Debug headers endpoint",
			"headers": headers,
		})
	})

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
			dev.POST("/seed-data", handlers.SeedTestData)
			dev.POST("/test-matching", handlers.TestMatchingAlgorithm)
		}
	}

	// Protected routes
	protected := r.Group("/api")
	protected.Use(middleware.AuthMiddleware())
	{
		protected.GET("/protected", handlers.ProtectedRoute)

		// Me routes (user's own data)
		me := protected.Group("/me")
		{
			me.GET("", handlers.GetMe)
			me.GET("/profile", handlers.GetCurrentUserProfile)
			me.PUT("/profile", handlers.CreateOrUpdateProfile)
			me.POST("/avatar", handlers.UploadAvatar)
			me.GET("/bio", handlers.GetMeBio)
		}

		// User routes
		users := protected.Group("/users")
		{
			users.GET("/:id", handlers.GetUser)
			users.GET("/:id/profile", handlers.GetUserPublicProfile)
			users.GET("/:id/bio", handlers.GetUserBio)
		}

		// Recommendation routes
		recommendations := protected.Group("/recommendations")
		{
			recommendations.GET("", handlers.GetRecommendations)
			recommendations.POST("/:id/dismiss", handlers.DismissRecommendation)
		}

		// Connection routes
		connections := protected.Group("/connections")
		{
			connections.GET("", handlers.GetConnections)                    // COMPLIANT: Returns {"connections": [6,7,8]}
			connections.GET("/requests", handlers.GetConnectionRequests)    // FUNCTIONAL: Returns {"connection_requests": [{"user_id":6,"connection_id":123}]}
			connections.POST("/request", handlers.SendConnectionRequest)
			connections.POST("/:id/accept", handlers.AcceptConnection)
			connections.POST("/:id/decline", handlers.DeclineConnection)
			connections.DELETE("/:id", handlers.DisconnectUser)
		}

		// Frontend-compatible message endpoints
		messages := protected.Group("/messages")
		{
			messages.GET("/chats", handlers.GetConversations)    // Frontend expects this
			messages.GET("/:userId", handlers.GetMessages)       // Frontend expects this
			messages.POST("", handlers.SendMessage)              // Frontend expects this
		}

		// Chat routes (keep existing for backward compatibility)
		chat := protected.Group("/chat")
		{
			chat.GET("/conversations", handlers.GetConversations)
			chat.GET("/messages/:userID", handlers.GetMessages)
			chat.POST("/messages", handlers.SendMessage)
			chat.POST("/typing", handlers.HandleTyping)
			chat.PUT("/read/:userID", handlers.MarkMessagesAsRead)
		}
	}

	// Health check
	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":      "ok",
			"environment": cfg.Environment,
			"database":    "connected",
			"websocket":   "available",
		})
	})

	// Test headers endpoint
	r.GET("/test-headers", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"message": "Test endpoint to verify security headers",
		})
	})
}