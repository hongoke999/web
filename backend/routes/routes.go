package routes

import (
	"matchme/backend/handlers"
	"matchme/backend/middleware"
	"matchme/backend/ws"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func SetupRoutes(router *gin.Engine, db *gorm.DB, hub *ws.ChatHub, healthHandler *handlers.HealthHandler) {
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

	// Enhanced health checks
	router.GET("/health", healthHandler.HealthCheck)
	router.GET("/ready", healthHandler.ReadinessCheck)
	router.GET("/live", healthHandler.LivenessCheck)
	router.GET("/ws-health", healthHandler.WebSocketHealth)

	// Public routes with IP-based rate limiting
	public := router.Group("/auth")
	public.Use(middleware.IPRateLimitMiddleware())
	{
		public.POST("/register", authHandler.Register)
		public.POST("/login", authHandler.Login)
		public.POST("/logout", middleware.AuthMiddleware(), authHandler.Logout)
	}

	// Development routes (rate limited)
	dev := router.Group("/dev")
	dev.Use(middleware.RateLimitMiddleware())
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
	api.Use(middleware.RateLimitMiddleware())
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

		// Chat endpoints with more permissive rate limiting
		chat := api.Group("")
		chat.Use(middleware.ChatRateLimitMiddleware())
		{
			chat.GET("/chats", chatHandler.GetChats)
			chat.GET("/chats/:chat_id/messages", chatHandler.GetChatMessages)
			chat.POST("/chats/messages", chatHandler.SendMessage)
			chat.PUT("/chats/messages/:id/read", chatHandler.MarkMessageAsRead)
			chat.PUT("/chats/:chat_id/read", chatHandler.MarkChatAsRead)
			chat.GET("/chats/unread-count", chatHandler.GetUnreadCount)
			
			// Real-time features
			chat.POST("/chats/typing", chatHandler.SendTypingIndicator)
			chat.GET("/users/:id/online", chatHandler.GetOnlineStatus)
			chat.POST("/online-status", profileHandler.GetOnlineStatus) 
		}

		// WebSocket-related endpoints
		api.GET("/ws/online-users", wsHandler.GetOnlineUsers)
	}

	// Serve static files for avatars
	router.Static("/uploads", "./uploads")

	// API Documentation route
	router.GET("/api-docs", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"message": "Match-Me API Documentation",
			"version": "1.0.0",
			"endpoints": gin.H{
				"auth": gin.H{
					"POST /auth/register": "Register new user",
					"POST /auth/login":    "Login user",
					"POST /auth/logout":   "Logout user",
				},
				"profile": gin.H{
					"GET /api/me/profile": "Get current user profile",
					"PUT /api/me/profile": "Update profile",
					"POST /api/me/avatar": "Upload avatar",
					"GET /api/me":         "Get current user basic info",
					"GET /api/me/bio":     "Get current user bio",
				},
				"users": gin.H{
					"GET /api/users/:id":        "Get user basic info",
					"GET /api/users/:id/profile": "Get user public profile", 
					"GET /api/users/:id/bio":    "Get user bio",
				},
				"recommendations": gin.H{
					"GET /api/recommendations":           "Get recommendations",
					"GET /api/recommendations/enhanced":  "Get enhanced recommendations",
					"POST /api/recommendations/:id/dismiss": "Dismiss recommendation",
				},
				"connections": gin.H{
					"GET /api/connections":                "Get connections",
					"GET /api/connections/pending/incoming": "Get pending incoming",
					"GET /api/connections/pending/outgoing": "Get pending outgoing",
					"POST /api/connections/request":       "Send connection request",
					"POST /api/connections/:id/accept":    "Accept connection",
					"POST /api/connections/:id/decline":   "Decline connection", 
					"POST /api/connections/:id/disconnect": "Disconnect",
				},
				"chat": gin.H{
					"GET /api/chats":                     "Get chats",
					"GET /api/chats/:chat_id/messages":   "Get chat messages",
					"POST /api/chats/messages":           "Send message",
					"PUT /api/chats/messages/:id/read":   "Mark message as read",
					"PUT /api/chats/:chat_id/read":       "Mark chat as read",
					"GET /api/chats/unread-count":        "Get unread count",
					"POST /api/chats/typing":             "Send typing indicator",
					"GET /api/users/:id/online":          "Get online status",
					"POST /api/online-status":            "Get multiple online statuses",
				},
				"websocket": gin.H{
					"GET /ws": "WebSocket connection for real-time chat",
					"GET /api/ws/online-users": "Get online users",
				},
				"health": gin.H{
					"GET /health":    "Application health check",
					"GET /ready":     "Readiness check", 
					"GET /live":      "Liveness check",
					"GET /ws-health": "WebSocket health check",
				},
			},
		})
	})
}