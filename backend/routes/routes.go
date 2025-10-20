package routes

import (
	"matchme/backend/handlers"
	"matchme/backend/middleware"
	"matchme/backend/ws"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func SetupRoutes(router *gin.Engine, db *gorm.DB, hub *ws.ChatHub) {
	// Middleware
	router.Use(middleware.CORSMiddleware())

	// Handlers
	authHandler := handlers.NewAuthHandler(db)
	profileHandler := handlers.NewProfileHandler(db)
	recHandler := handlers.NewRecommendationHandler(db)
	connHandler := handlers.NewConnectionHandler(db)
	uploadHandler := handlers.NewUploadHandler(db)
	devHandler := handlers.NewDevHandler(db)
	chatHandler := handlers.NewChatHandler(db, hub)
	wsHandler := handlers.NewWebSocketHandler(hub, db)

	// Public routes
	public := router.Group("/auth")
	{
		public.POST("/register", authHandler.Register)
		public.POST("/login", authHandler.Login)
		public.POST("/logout", middleware.AuthMiddleware(), authHandler.Logout)
	}

	// Health check
	router.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":      "ok",
			"environment": "development",
			"database":    "connected",
			"websocket":   "available",
		})
	})

	// Development routes
	dev := router.Group("/dev")
	{
		dev.GET("/db-info", devHandler.GetDatabaseInfo)
		dev.POST("/reset-db", devHandler.ResetDatabase)
		dev.POST("/seed-data", devHandler.SeedTestData)
		dev.POST("/test-matching", devHandler.TestMatchingAlgorithm)
	}

	// WebSocket route
	router.GET("/ws", middleware.AuthMiddleware(), wsHandler.HandleWebSocket)

	// Protected API routes
	api := router.Group("/api")
	api.Use(middleware.AuthMiddleware())
	{
		// Test protected route
		api.GET("/protected", authHandler.ProtectedRoute)

		// Profile management
		api.GET("/me/profile", profileHandler.GetCurrentUserProfile)
		api.PUT("/me/profile", profileHandler.CreateOrUpdateProfile)
		api.POST("/me/avatar", uploadHandler.UploadAvatar)

		// Shortcut endpoints
		api.GET("/me", profileHandler.GetCurrentUserBasicInfo)
		api.GET("/me/bio", profileHandler.GetCurrentUserBio)

		// User data endpoints
		api.GET("/users/:id", profileHandler.GetUserBasicInfo)
		api.GET("/users/:id/profile", profileHandler.GetUserPublicProfile)
		api.GET("/users/:id/bio", profileHandler.GetUserBio)

		// Recommendations
		api.GET("/recommendations", recHandler.GetRecommendations)
		api.GET("/recommendations/enhanced", recHandler.GetEnhancedRecommendations) 
		api.POST("/recommendations/:id/dismiss", recHandler.DismissRecommendation)

		// Connections
		api.GET("/connections", connHandler.GetConnections)
		api.GET("/connections/pending/incoming", connHandler.GetPendingIncoming)
		api.GET("/connections/pending/outgoing", connHandler.GetPendingOutgoing)
		api.POST("/connections/request", connHandler.SendConnectionRequest)
		api.POST("/connections/:id/accept", connHandler.AcceptConnection)
		api.POST("/connections/:id/decline", connHandler.DeclineConnection)
		api.POST("/connections/:id/disconnect", connHandler.Disconnect)

		// Chat endpoints
		api.GET("/chats", chatHandler.GetChats)
		api.GET("/chats/:chat_id/messages", chatHandler.GetChatMessages)
		api.POST("/chats/messages", chatHandler.SendMessage)
		api.PUT("/chats/messages/:id/read", chatHandler.MarkMessageAsRead)
		api.PUT("/chats/:chat_id/read", chatHandler.MarkChatAsRead)
		api.GET("/chats/unread-count", chatHandler.GetUnreadCount)
		
		// Real-time features
		api.POST("/chats/typing", chatHandler.SendTypingIndicator)
		api.GET("/users/:id/online", chatHandler.GetOnlineStatus)
		api.POST("/online-status", profileHandler.GetOnlineStatus) 

		// WebSocket-related endpoints
		api.GET("/ws/online-users", wsHandler.GetOnlineUsers)
	}

	// Serve static files for avatars
	router.Static("/uploads", "./uploads")
}