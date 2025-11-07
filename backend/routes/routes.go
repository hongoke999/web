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

	// Add CORS middleware
	r.Use(middleware.CORSMiddleware())

	// Serve static files (avatars)
	r.Static("/uploads", "./uploads")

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
			dev.POST("/test-matching", handlers.TestMatchingAlgorithm) // New endpoint
		}
	}

	// Initialize WebSocket hub
    // websocket.InitHub()

    // WebSocket route
    r.GET("/ws", websocket.HandleWebSocket)

	// Protected routes
	protected := r.Group("/api")
	protected.Use(middleware.AuthMiddleware())
	{
		protected.GET("/protected", handlers.ProtectedRoute)

		// Me routes (user's own data)
		me := protected.Group("/me")
		{
			me.GET("", handlers.GetMe)
			me.GET("/profile", handlers.GetCurrentUserProfile) // Full profile with all fields
			me.PUT("/profile", handlers.CreateOrUpdateProfile)
			me.POST("/avatar", handlers.UploadAvatar)
			me.GET("/bio", handlers.GetMeBio)
		}

		// User routes
		users := protected.Group("/users")
		{
			users.GET("/:id", handlers.GetUserPublicProfile)         // Basic info
			users.GET("/:id/profile", handlers.GetUserPublicProfile) // Full public profile
			users.GET("/:id/bio", handlers.GetUserBio)               // Biographical data for matching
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
			connections.GET("", handlers.GetConnections)
			connections.GET("/requests", handlers.GetConnectionRequests)
			connections.POST("/request", handlers.SendConnectionRequest)
			connections.POST("/:id/accept", handlers.AcceptConnection)
			connections.POST("/:id/decline", handlers.DeclineConnection)
			connections.DELETE("/:id", handlers.DisconnectUser)
		}

		// Message routes
		// messages := protected.Group("/messages")
		// {
		// 	messages.POST("", handlers.SendMessage)
		// 	messages.GET("/chats", handlers.GetChats)
		// 	messages.GET("/:userId", handlers.GetMessages)
		// 	messages.PUT("/:id/read", handlers.MarkAsRead)
		// }

		// Chat routes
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
		})
	})
}
