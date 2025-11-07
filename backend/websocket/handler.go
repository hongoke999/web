package websocket

import (
	"log"
	"matchme/backend/utils"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true // Allow all origins in development
	},
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
}

// HandleWebSocket handles incoming websocket connections
func HandleWebSocket(c *gin.Context) {
	// Get token from query parameter or header
	tokenString := c.Query("token")
	if tokenString == "" {
		// Try to get from Authorization header
		authHeader := c.GetHeader("Authorization")
		if authHeader != "" && strings.HasPrefix(authHeader, "Bearer ") {
			tokenString = authHeader[7:]
		}
	}

	if tokenString == "" {
		log.Println("WebSocket: No token provided")
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
		return
	}

	// Validate JWT token
	claims, err := utils.ValidateJWT(tokenString)
	if err != nil {
		log.Printf("WebSocket: Invalid token: %v", err)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid token"})
		return
	}

	// Upgrade HTTP connection to WebSocket
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Printf("WebSocket: Upgrade failed: %v", err)
		return // Don't send JSON response after upgrade attempt
	}

	log.Printf("WebSocket: User %d connected successfully", claims.UserID)

	// Create new client
	client := &Client{
		hub:    hub,
		conn:   conn,
		userID: claims.UserID,
		send:   make(chan WebSocketEvent, 256),
	}

	// Register client with hub
	client.hub.register <- client

	// Start goroutines for reading and writing
	go client.writePump()
	go client.readPump()
}

// BroadcastMessage sends a new message to both sender and receiver
func BroadcastMessage(senderID, receiverID uint, message interface{}) {
	if hub == nil {
		log.Println("WebSocket: Hub not initialized")
		return
	}

	event := WebSocketEvent{
		Type: "new_message",
		Data: gin.H{
			"sender_id": senderID,
			"message":   message,
		},
	}

	// Send to both sender and receiver
	hub.BroadcastToUser(senderID, event)
	hub.BroadcastToUser(receiverID, event)
	
	log.Printf("WebSocket: Broadcast message from %d to %d", senderID, receiverID)
}

// BroadcastTyping sends typing indicator to the receiver
func BroadcastTyping(senderID, receiverID uint, isTyping bool) {
	if hub == nil {
		log.Println("WebSocket: Hub not initialized")
		return
	}

	event := WebSocketEvent{
		Type: "typing",
		Data: gin.H{
			"sender_id":   senderID,
			"receiver_id": receiverID,
			"is_typing":   isTyping,
		},
	}

	hub.BroadcastToUser(receiverID, event)
	log.Printf("WebSocket: Broadcast typing indicator from %d to %d: %v", senderID, receiverID, isTyping)
}

// BroadcastMessageRead sends read receipt to the sender
func BroadcastMessageRead(readerID, senderID uint, messageIDs []uint) {
	if hub == nil {
		return
	}

	event := WebSocketEvent{
		Type: "message_read",
		Data: gin.H{
			"reader_id":   readerID,
			"sender_id":   senderID,
			"message_ids": messageIDs,
		},
	}

	hub.BroadcastToUser(senderID, event)
}

// BroadcastUserStatus broadcasts user online/offline status to all connected users
func BroadcastUserStatus(userID uint, isOnline bool) {
	if hub == nil {
		return
	}

	eventType := "user_offline"
	if isOnline {
		eventType = "user_online"
	}

	event := WebSocketEvent{
		Type: eventType,
		Data: gin.H{
			"user_id": userID,
		},
	}

	hub.BroadcastToAllExcept(userID, event)
}

// GetConnectedUsersCount returns the number of currently connected users
func GetConnectedUsersCount() int {
	if hub == nil {
		return 0
	}
	
	hub.mutex.RLock()
	defer hub.mutex.RUnlock()
	return len(hub.clients)
}