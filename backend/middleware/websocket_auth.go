package middleware

import (
	"matchme/backend/utils"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// AuthWebSocketMiddleware validates JWT tokens for WebSocket connections
func AuthWebSocketMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Get token from query parameter or header
		token := c.Query("token")
		if token == "" {
			// Try to get from Sec-WebSocket-Protocol header
			token = c.GetHeader("Sec-WebSocket-Protocol")
			if token != "" {
				// Remove "Bearer " prefix if present
				token = strings.TrimPrefix(token, "Bearer ")
			}
		}

		if token == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication token required"})
			c.Abort()
			return
		}

		// Validate the JWT token
		claims, err := utils.ValidateJWT(token)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid or expired token"})
			c.Abort()
			return
		}

		// Set user information in context for use in handlers
		c.Set("userID", claims.UserID)
		c.Set("userEmail", claims.Email)

		c.Next()
	}
}