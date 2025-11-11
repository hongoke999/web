package middleware

import (
	"matchme/backend/utils"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

func AuthMiddleware() gin.HandlerFunc {
    return func(c *gin.Context) {
        authHeader := c.GetHeader("Authorization")
        if authHeader == "" {
            c.JSON(http.StatusUnauthorized, gin.H{
                "error": "Authorization header required",
                "code":  "MISSING_AUTH_HEADER",
            })
            c.Abort()
            return
        }

        // Expecting "Bearer <token>"
        parts := strings.Split(authHeader, " ")
        if len(parts) != 2 || parts[0] != "Bearer" {
            c.JSON(http.StatusUnauthorized, gin.H{
                "error": "Authorization header format must be Bearer {token}",
                "code":  "INVALID_AUTH_FORMAT",
            })
            c.Abort()
            return
        }

        tokenString := parts[1]
        if tokenString == "" {
            c.JSON(http.StatusUnauthorized, gin.H{
                "error": "Token is required",
                "code":  "EMPTY_TOKEN",
            })
            c.Abort()
            return
        }

        claims, err := utils.ValidateJWT(tokenString)
        if err != nil {
            c.JSON(http.StatusUnauthorized, gin.H{
                "error": "Invalid or expired token",
                "code":  "INVALID_TOKEN",
            })
            c.Abort()
            return
        }

        // Add user info to context
        c.Set("userID", claims.UserID)
        c.Set("email", claims.Email)
        c.Next()
    }
}