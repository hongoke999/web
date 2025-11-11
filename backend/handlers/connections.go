package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// ConnectionRequest struct for JSON binding
type ConnectionRequest struct {
	TargetUserID uint `json:"target_user_id" binding:"required"`
}

// ConnectionResponse returns only connection IDs as per requirements
type ConnectionResponse struct {
	Connections []uint `json:"connections"`
}

// ConnectionRequestResponse returns both user ID and connection ID for pending requests
type ConnectionRequestResponse struct {
	UserID       uint `json:"user_id"`
	ConnectionID uint `json:"connection_id"`
}

// ConnectionRequestsResponse for pending requests
type ConnectionRequestsResponse struct {
	ConnectionRequests []ConnectionRequestResponse `json:"connection_requests"`
}

// GetConnections returns list of connected user IDs for the authenticated user
// COMPLIANT: Returns only IDs as per requirements
func GetConnections(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to view connections"})
		return
	}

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
// FUNCTIONAL: Returns both user IDs and connection IDs for accept/decline functionality
func GetConnectionRequests(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to view connection requests"})
		return
	}

	// Get pending connection requests TO the current user
	var requests []models.Connection
	if err := database.DB.Where("target_user_id = ? AND status = ?", 
		currentUserID, "pending").Find(&requests).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get connection requests"})
		return
	}

	// Return both user IDs and connection IDs for functionality
	var requestResponses []ConnectionRequestResponse
	for _, req := range requests {
		requestResponses = append(requestResponses, ConnectionRequestResponse{
			UserID:       req.UserID,
			ConnectionID: req.ID,
		})
	}

	response := ConnectionRequestsResponse{
		ConnectionRequests: requestResponses,
	}

	c.JSON(http.StatusOK, response)
}

// SendConnectionRequest sends a connection request to another user
func SendConnectionRequest(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to send connection requests"})
		return
	}

	var req ConnectionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
		return
	}

	// Prevent self-connection
	if currentUserID == req.TargetUserID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot connect with yourself"})
		return
	}

	// Check if target user exists and has completed profile
	var targetUser models.User
	if err := database.DB.First(&targetUser, req.TargetUserID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Target user not found"})
		return
	}

	if !hasCompletedProfile(req.TargetUserID) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Target user has not completed their profile"})
		return
	}

	// Check if connection already exists
	var existingConnection models.Connection
	err := database.DB.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
		currentUserID, req.TargetUserID, req.TargetUserID, currentUserID).
		First(&existingConnection).Error

	if err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Connection already exists"})
		return
	}

	// Create connection request
	connection := models.Connection{
		UserID:       currentUserID,
		TargetUserID: req.TargetUserID,
		Status:       "pending",
	}

	if err := database.DB.Create(&connection).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create connection request"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message":    "Connection request sent",
		"connection": connection,
	})
}

// AcceptConnection accepts an incoming connection request
func AcceptConnection(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to accept connections"})
		return
	}

	connectionIDStr := c.Param("id")
	connectionID, err := strconv.ParseUint(connectionIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid connection ID"})
		return
	}

	var connection models.Connection
	if err := database.DB.First(&connection, connectionID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Connection not found"})
		return
	}

	// Verify this is an incoming request to the current user
	if connection.TargetUserID != currentUserID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not authorized to accept this connection"})
		return
	}

	if connection.Status != "pending" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Connection is not pending"})
		return
	}

	// Update connection status
	if err := database.DB.Model(&connection).Update("status", "accepted").Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to accept connection"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":    "Connection accepted",
		"connection": connection,
	})
}

// DeclineConnection declines an incoming connection request
func DeclineConnection(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to decline connections"})
		return
	}

	connectionIDStr := c.Param("id")
	connectionID, err := strconv.ParseUint(connectionIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid connection ID"})
		return
	}

	var connection models.Connection
	if err := database.DB.First(&connection, connectionID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Connection not found"})
		return
	}

	// Verify this is an incoming request to the current user
	if connection.TargetUserID != currentUserID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not authorized to decline this connection"})
		return
	}

	if connection.Status != "pending" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Connection is not pending"})
		return
	}

	// Update connection status
	if err := database.DB.Model(&connection).Update("status", "declined").Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to decline connection"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":    "Connection declined",
		"connection": connection,
	})
}

// DisconnectUser disconnects from a connected user
func DisconnectUser(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to disconnect from users"})
		return
	}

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