package handlers

import (
	"matchme/backend/models"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ConnectionHandler struct {
	db *gorm.DB
}

func NewConnectionHandler(db *gorm.DB) *ConnectionHandler {
	return &ConnectionHandler{db: db}
}

// GetConnections returns list of connected user IDs
func (h *ConnectionHandler) GetConnections(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var connections []models.Connection
	if err := h.db.Where("(user_id = ? OR target_user_id = ?) AND status = ?", 
		userID, userID, "accepted").Find(&connections).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get connections"})
		return
	}

	// Extract connected user IDs
	userIDs := make([]uint, 0)
	for _, conn := range connections {
		if conn.UserID == userID {
			userIDs = append(userIDs, conn.TargetUserID)
		} else {
			userIDs = append(userIDs, conn.UserID)
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"user_ids": userIDs,
		},
	})
}

// SendConnectionRequest sends a connection request to another user
func (h *ConnectionHandler) SendConnectionRequest(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var request struct {
		TargetUserID uint `json:"target_user_id" binding:"required"`
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	// Validate: cannot connect to self
	if request.TargetUserID == userID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot connect to yourself"})
		return
	}

	// Check if target user exists
	var targetUser models.User
	if err := h.db.First(&targetUser, request.TargetUserID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Target user not found"})
		return
	}

	// Check if connection already exists
	var existingConn models.Connection
	err := h.db.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
		userID, request.TargetUserID, request.TargetUserID, userID).
		First(&existingConn).Error

	if err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Connection already exists"})
		return
	}

	// Create connection request
	connection := models.Connection{
		UserID:       userID,
		TargetUserID: request.TargetUserID,
		Status:       "pending",
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}

	if err := h.db.Create(&connection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to send connection request"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message": "Connection request sent",
			"connection": connection,
		},
	})
}

// AcceptConnection accepts an incoming connection request
func (h *ConnectionHandler) AcceptConnection(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	connectionID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid connection ID"})
		return
	}

	var connection models.Connection
	if err := h.db.Where("id = ? AND target_user_id = ? AND status = ?", 
		connectionID, userID, "pending").First(&connection).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Connection request not found"})
		return
	}

	// Update connection status to accepted
	connection.Status = "accepted"
	connection.UpdatedAt = time.Now()
	
	if err := h.db.Save(&connection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to accept connection"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message":    "Connection accepted",
			"connection": connection,
		},
	})
}

// DeclineConnection declines an incoming connection request
func (h *ConnectionHandler) DeclineConnection(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	connectionID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid connection ID"})
		return
	}

	var connection models.Connection
	if err := h.db.Where("id = ? AND target_user_id = ? AND status = ?", 
		connectionID, userID, "pending").First(&connection).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Connection request not found"})
		return
	}

	// Update connection status to declined
	connection.Status = "declined"
	connection.UpdatedAt = time.Now()
	
	if err := h.db.Save(&connection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to decline connection"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message":    "Connection declined",
			"connection": connection,
		},
	})
}

// GetPendingIncoming returns list of user IDs with pending incoming connection requests
func (h *ConnectionHandler) GetPendingIncoming(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var connections []models.Connection
	if err := h.db.Where("target_user_id = ? AND status = ?", userID, "pending").
		Find(&connections).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get pending connections"})
		return
	}

	userIDs := make([]uint, len(connections))
	for i, conn := range connections {
		userIDs[i] = conn.UserID
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"user_ids": userIDs,
		},
	})
}

// GetPendingOutgoing returns list of user IDs with pending outgoing connection requests
func (h *ConnectionHandler) GetPendingOutgoing(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var connections []models.Connection
	if err := h.db.Where("user_id = ? AND status = ?", userID, "pending").
		Find(&connections).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get pending connections"})
		return
	}

	userIDs := make([]uint, len(connections))
	for i, conn := range connections {
		userIDs[i] = conn.TargetUserID
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"user_ids": userIDs,
		},
	})
}

// Disconnect removes an accepted connection
func (h *ConnectionHandler) Disconnect(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	connectionID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid connection ID"})
		return
	}

	var connection models.Connection
	if err := h.db.Where("id = ? AND status = ?", connectionID, "accepted").First(&connection).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Connection not found"})
		return
	}

	// Check if user is part of this connection
	if connection.UserID != userID && connection.TargetUserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not authorized to disconnect this connection"})
		return
	}

	// Delete the connection
	if err := h.db.Delete(&connection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to disconnect"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message": "Disconnected successfully",
		},
	})
}