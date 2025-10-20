package handlers

import (
	"matchme/backend/models"
	"matchme/backend/utils"
	"matchme/backend/ws"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	gorillaWS "github.com/gorilla/websocket"
	"gorm.io/gorm"
)

type WebSocketHandler struct {
	hub *ws.ChatHub
	db  *gorm.DB
}

var upgrader = gorillaWS.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		// In production, you should validate the origin
		return true
	},
}

func NewWebSocketHandler(hub *ws.ChatHub, db *gorm.DB) *WebSocketHandler {
	return &WebSocketHandler{
		hub: hub,
		db:  db,
	}
}

// WebSocket upgrade endpoint
func (h *WebSocketHandler) HandleWebSocket(c *gin.Context) {
	// Authenticate user from query parameter or header
	token := c.Query("token")
	if token == "" {
		token = c.GetHeader("Sec-WebSocket-Protocol")
	}

	if token == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication token required"})
		return
	}

	// Validate JWT token
	claims, err := utils.ValidateJWT(token)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid or expired token"})
		return
	}

	// Upgrade to WebSocket connection
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to upgrade to WebSocket"})
		return
	}

	// Create client
	client := &ws.Client{
		Hub:    h.hub,
		Conn:   conn,
		UserID: claims.UserID,
		Send:   make(chan *ws.WebSocketMessage, 256),
	}

	// Register client
	h.hub.RegisterClient(client)

	// Start goroutines for reading and writing
	go client.WritePump()
	go client.ReadPump()
}

// GetOnlineStatus checks if a user is online
func (h *WebSocketHandler) GetOnlineStatus(c *gin.Context) {
	userID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if user is in the hub (online)
	h.hub.Mutex.RLock()
	_, isOnline := h.hub.Clients[uint(userID)]
	h.hub.Mutex.RUnlock()

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"user_id": uint(userID),
			"online":  isOnline,
		},
	})
}

// SendTypingIndicator sends typing status to a user
func (h *WebSocketHandler) SendTypingIndicator(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var request struct {
		ReceiverID uint   `json:"receiver_id" binding:"required"`
		ChatID     string `json:"chat_id" binding:"required"`
		Typing     bool   `json:"typing"`
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	// Verify connection exists
	var connection models.Connection
	err := h.db.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
		userID, request.ReceiverID, request.ReceiverID, userID).
		Where("status = ?", "accepted").
		First(&connection).Error
	if err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not connected to this user"})
		return
	}

	// Create typing message
	messageType := "typing_stop"
	if request.Typing {
		messageType = "typing_start"
	}

	typingMessage := &ws.WebSocketMessage{
		Type:   messageType,
		ChatID: request.ChatID,
		UserID: userID,
		Data: map[string]interface{}{
			"user_id":    userID,
			"chat_id":    request.ChatID,
			"typing":     request.Typing,
			"timestamp":  time.Now(),
		},
	}

	// Broadcast to receiver
	h.hub.BroadcastToUser(request.ReceiverID, typingMessage)

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message": "Typing indicator sent",
		},
	})
}

// MarkMessageAsReadRealtime sends read receipt in realtime
// MarkMessageAsReadRealtime sends read receipt in realtime
func (h *WebSocketHandler) MarkMessageAsReadRealtime(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	messageID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid message ID"})
		return
	}

	var message models.Message
	if err := h.db.Where("id = ? AND receiver_id = ?", messageID, userID).First(&message).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Message not found"})
		return
	}

	// Mark as read in database
	message.Read = true
	message.ReadAt = time.Now()
	if err := h.db.Save(&message).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to mark message as read"})
		return
	}

	// Only send WebSocket notification if hub is available
	if h.hub != nil {
		// Send read receipt via WebSocket
		readReceipt := &ws.WebSocketMessage{
			Type:   "read_receipt",
			ChatID: message.ChatID,
			UserID: userID,
			Data: map[string]interface{}{
				"message_id": message.ID,
				"chat_id":    message.ChatID,
				"reader_id":  userID,
				"timestamp":  time.Now(),
			},
		}

		// Broadcast to sender
		h.hub.BroadcastToUser(message.SenderID, readReceipt)
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message": "Message marked as read",
		},
	})
}

// GetOnlineUsers returns list of all online users
func (h *WebSocketHandler) GetOnlineUsers(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	
	// Get user's connections to filter online status
	var connections []models.Connection
	if err := h.db.Where("(user_id = ? OR target_user_id = ?) AND status = ?", 
		userID, userID, "accepted").Find(&connections).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get connections"})
		return
	}
	
	connectedUserIDs := make(map[uint]bool)
	for _, conn := range connections {
		if conn.UserID == userID {
			connectedUserIDs[conn.TargetUserID] = true
		} else {
			connectedUserIDs[conn.UserID] = true
		}
	}
	
	// Get online status for connected users
	onlineStatus := make(map[uint]bool)
	h.hub.Mutex.RLock()
	for userID := range connectedUserIDs {
		_, onlineStatus[userID] = h.hub.Clients[userID]
	}
	h.hub.Mutex.RUnlock()
	
	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"online_users": onlineStatus,
		},
	})
}