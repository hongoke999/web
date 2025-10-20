package handlers

import (
	"matchme/backend/ws"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type HealthHandler struct {
	db        *gorm.DB
	hub       *ws.ChatHub
	isReady   atomic.Value
}

func NewHealthHandler(db *gorm.DB, hub *ws.ChatHub) *HealthHandler {
	handler := &HealthHandler{
		db:  db,
		hub: hub,
	}
	handler.isReady.Store(true)
	return handler
}

// HealthCheck returns overall application health status
func (h *HealthHandler) HealthCheck(c *gin.Context) {
	// Check database connectivity
	var dbStatus string
	sqlDB, err := h.db.DB()
	if err != nil {
		dbStatus = "unhealthy"
	} else {
		if err := sqlDB.Ping(); err != nil {
			dbStatus = "unhealthy"
		} else {
			dbStatus = "healthy"
		}
	}

	// Check WebSocket hub status
	wsStatus := "healthy"
	if h.hub == nil {
		wsStatus = "unhealthy"
	} else {
		// Check if hub is running by attempting to get online users count
		onlineUsers := h.hub.GetOnlineUsers()
		_ = onlineUsers // We just check if the method can be called without panic
	}

	status := http.StatusOK
	if dbStatus == "unhealthy" || wsStatus == "unhealthy" {
		status = http.StatusServiceUnavailable
	}

	c.JSON(status, gin.H{
		"status":    "ok",
		"timestamp": time.Now().Format(time.RFC3339),
		"services": gin.H{
			"database":   dbStatus,
			"websocket":  wsStatus,
			"api":        "healthy",
		},
		"environment": "production",
		"version":     "1.0.0",
	})
}

// ReadinessCheck checks if the application is ready to receive traffic
func (h *HealthHandler) ReadinessCheck(c *gin.Context) {
	if ready, ok := h.isReady.Load().(bool); ok && ready {
		c.JSON(http.StatusOK, gin.H{
			"status":    "ready",
			"timestamp": time.Now().Format(time.RFC3339),
		})
	} else {
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"status":    "not ready",
			"timestamp": time.Now().Format(time.RFC3339),
		})
	}
}

// LivenessCheck checks if the application is alive
func (h *HealthHandler) LivenessCheck(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status":    "alive",
		"timestamp": time.Now().Format(time.RFC3339),
	})
}

// SetReady sets the application readiness status
func (h *HealthHandler) SetReady(ready bool) {
	h.isReady.Store(ready)
}

// WebSocketHealth returns WebSocket-specific health information
func (h *HealthHandler) WebSocketHealth(c *gin.Context) {
	if h.hub == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"status":  "unhealthy",
			"message": "WebSocket hub not initialized",
		})
		return
	}

	onlineUsers := h.hub.GetOnlineUsers()
	
	c.JSON(http.StatusOK, gin.H{
		"status":       "healthy",
		"online_users": len(onlineUsers),
		"timestamp":    time.Now().Format(time.RFC3339),
		"details": gin.H{
			"hub_initialized": h.hub != nil,
			"active_clients":  len(onlineUsers),
		},
	})
}