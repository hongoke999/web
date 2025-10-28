package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// ConnectionResponse returns only connection IDs as per requirements
type ConnectionResponse struct {
	Connections []uint `json:"connections"`
}

// GetConnections returns list of connected user IDs for the authenticated user
func GetConnections(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Get all accepted connections for the current user
	var connections []models.Connection
	if err := database.DB.Where("(user_id = ? OR target_user_id = ?) AND status = ?", 
		currentUserID, currentUserID, "accepted").Find(&connections).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get connections"})
		return
	}

	// Extract connected user IDs
	var connectedUserIDs []uint
	for _, conn := range connections {
		if conn.UserID == currentUserID {
			connectedUserIDs = append(connectedUserIDs, conn.TargetUserID)
		} else {
			connectedUserIDs = append(connectedUserIDs, conn.UserID)
		}
	}

	response := ConnectionResponse{
		Connections: connectedUserIDs,
	}

	c.JSON(http.StatusOK, response)
}

// GetConnectionRequests returns pending connection requests for the authenticated user
func GetConnectionRequests(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Get pending connection requests TO the current user
	var requests []models.Connection
	if err := database.DB.Where("target_user_id = ? AND status = ?", 
		currentUserID, "pending").Find(&requests).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get connection requests"})
		return
	}

	// Extract requesting user IDs
	var requestingUserIDs []uint
	for _, req := range requests {
		requestingUserIDs = append(requestingUserIDs, req.UserID)
	}

	response := ConnectionResponse{
		Connections: requestingUserIDs,
	}

	c.JSON(http.StatusOK, response)
}

// DisconnectUser disconnects from a connected user
func DisconnectUser(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)
	targetUserIDStr := c.Param("id")
	targetUserID, err := strconv.ParseUint(targetUserIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Find the connection
	var connection models.Connection
	err = database.DB.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
		currentUserID, uint(targetUserID), uint(targetUserID), currentUserID).
		First(&connection).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Connection not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
		return
	}

	// Check if connection is accepted
	if connection.Status != "accepted" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Can only disconnect from accepted connections"})
		return
	}

	// Delete the connection
	if err := database.DB.Delete(&connection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to disconnect"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Successfully disconnected",
	})
}
