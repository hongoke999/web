package middleware

import (
	"net/http"
	"sync"

	"github.com/gin-gonic/gin"
	"golang.org/x/time/rate"
)

// RateLimiter stores rate limiters per user
type RateLimiter struct {
	limiters map[uint]*rate.Limiter
	mu       sync.RWMutex
}

// NewRateLimiter creates a new rate limiter instance
func NewRateLimiter() *RateLimiter {
	return &RateLimiter{
		limiters: make(map[uint]*rate.Limiter),
	}
}

// GetLimiter gets or creates a rate limiter for a user
func (rl *RateLimiter) GetLimiter(userID uint, rps int, burst int) *rate.Limiter {
	rl.mu.RLock()
	limiter, exists := rl.limiters[userID]
	rl.mu.RUnlock()

	if !exists {
		rl.mu.Lock()
		// Check again in case it was created while we were waiting for lock
		limiter, exists = rl.limiters[userID]
		if !exists {
			// Create a new rate limiter: r requests per second, burst capacity
			limiter = rate.NewLimiter(rate.Limit(rps), burst)
			rl.limiters[userID] = limiter
		}
		rl.mu.Unlock()
	}

	return limiter
}

// GlobalRateLimiter is the shared rate limiter instance
var GlobalRateLimiter = NewRateLimiter()

// RateLimitMiddleware provides general rate limiting (10 requests per second, burst 20)
func RateLimitMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		userID, exists := c.Get("userID")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
			c.Abort()
			return
		}

		limiter := GlobalRateLimiter.GetLimiter(userID.(uint), 10, 20)
		if !limiter.Allow() {
			c.JSON(http.StatusTooManyRequests, gin.H{
				"error": "Rate limit exceeded. Please try again later.",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// ChatRateLimitMiddleware provides more permissive rate limiting for chat endpoints (20 requests per second, burst 40)
func ChatRateLimitMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		userID, exists := c.Get("userID")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
			c.Abort()
			return
		}

		limiter := GlobalRateLimiter.GetLimiter(userID.(uint), 20, 40)
		if !limiter.Allow() {
			c.JSON(http.StatusTooManyRequests, gin.H{
				"error": "Chat rate limit exceeded. Please slow down.",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// IPRateLimitMiddleware provides rate limiting based on IP address (for auth endpoints)
func IPRateLimitMiddleware() gin.HandlerFunc {
	ipLimiters := make(map[string]*rate.Limiter)
	var mu sync.Mutex

	return func(c *gin.Context) {
		ip := c.ClientIP()
		
		mu.Lock()
		limiter, exists := ipLimiters[ip]
		if !exists {
			// Stricter limits for unauthenticated endpoints (5 requests per second, burst 10)
			limiter = rate.NewLimiter(5, 10)
			ipLimiters[ip] = limiter
		}
		mu.Unlock()

		if !limiter.Allow() {
			c.JSON(http.StatusTooManyRequests, gin.H{
				"error": "Too many requests from your IP. Please try again later.",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

// StrictRateLimitMiddleware provides very strict rate limiting for sensitive operations
func StrictRateLimitMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		userID, exists := c.Get("userID")
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
			c.Abort()
			return
		}

		limiter := GlobalRateLimiter.GetLimiter(userID.(uint), 2, 5) // 2 requests per second, burst 5
		if !limiter.Allow() {
			c.JSON(http.StatusTooManyRequests, gin.H{
				"error": "Rate limit exceeded for this operation. Please wait and try again.",
			})
			c.Abort()
			return
		}

		c.Next()
	}
}