package ws

import (
	"log"
	"matchme/backend/models"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"gorm.io/gorm"
)
var (
	// Time allowed to write a message to the peer
	writeWait = 10 * time.Second

	// Time allowed to read the next pong message from the peer
	pongWait = 60 * time.Second

	// Send pings to peer with this period (must be less than pongWait)
	pingPeriod = (pongWait * 9) / 10

	// Maximum message size allowed from peer
	maxMessageSize int64 = 1024 * 1024 // 1MB
)

// ChatHub maintains the set of active clients and broadcasts messages
type ChatHub struct {
	Clients    map[uint]*Client
	Broadcast  chan *WebSocketMessage
	Register   chan *Client
	Unregister chan *Client
	Mutex      sync.RWMutex
	DB         *gorm.DB
}

// Client represents a websocket connection
type Client struct {
	Hub     *ChatHub
	Conn    *websocket.Conn
	UserID  uint
	Send    chan *WebSocketMessage
}

// WebSocketMessage represents a message sent over websocket
type WebSocketMessage struct {
	Type    string      `json:"type"` // message, typing_start, typing_stop, read_receipt, user_online, user_offline
	Data    interface{} `json:"data"`
	ChatID  string      `json:"chat_id,omitempty"`
	UserID  uint        `json:"user_id,omitempty"`
}

// NewChatHub creates a new ChatHub
func NewChatHub(db *gorm.DB) *ChatHub {
	return &ChatHub{
		Clients:    make(map[uint]*Client),
		Broadcast:  make(chan *WebSocketMessage),
		Register:   make(chan *Client),
		Unregister: make(chan *Client),
		DB:         db,
	}
}

// Run starts the hub
func (h *ChatHub) Run() {
	for {
		select {
		case client := <-h.Register:
			h.Mutex.Lock()
			h.Clients[client.UserID] = client
			h.Mutex.Unlock()

			// Notify others that this user is online
			h.broadcastUserStatus(client.UserID, true)

		case client := <-h.Unregister:
			h.Mutex.Lock()
			if _, ok := h.Clients[client.UserID]; ok {
				delete(h.Clients, client.UserID)
				close(client.Send)
			}
			h.Mutex.Unlock()

			// Notify others that this user is offline
			h.broadcastUserStatus(client.UserID, false)

		case message := <-h.Broadcast:
			h.handleBroadcast(message)
		}
	}
}

// handleBroadcast handles different types of broadcast messages
func (h *ChatHub) handleBroadcast(message *WebSocketMessage) {
	switch message.Type {
	case "message":
		h.broadcastToUser(message.UserID, message)
	case "typing_start", "typing_stop":
		h.broadcastToUser(message.UserID, message)
	case "read_receipt":
		h.broadcastToUser(message.UserID, message)
	case "user_online", "user_offline":
		// Broadcast to all users who have connections with this user
		h.broadcastToConnectedUsers(message.UserID, message)
	}
}

// broadcastToUser sends a message to a specific user
func (h *ChatHub) broadcastToUser(userID uint, message *WebSocketMessage) {
	h.Mutex.RLock()
	client, ok := h.Clients[userID]
	h.Mutex.RUnlock()

	if ok {
		select {
		case client.Send <- message:
		default:
			close(client.Send)
			h.Mutex.Lock()
			delete(h.Clients, userID)
			h.Mutex.Unlock()
		}
	}
}

// broadcastToConnectedUsers sends a message to all users connected to the target user
func (h *ChatHub) broadcastToConnectedUsers(targetUserID uint, message *WebSocketMessage) {
	// Get all users who have accepted connections with the target user
	var connections []models.Connection
	if err := h.DB.Where("(user_id = ? OR target_user_id = ?) AND status = ?", 
		targetUserID, targetUserID, "accepted").Find(&connections).Error; err != nil {
		return
	}

	connectedUserIDs := make(map[uint]bool)
	for _, conn := range connections {
		if conn.UserID == targetUserID {
			connectedUserIDs[conn.TargetUserID] = true
		} else {
			connectedUserIDs[conn.UserID] = true
		}
	}

	// Broadcast to all connected users
	for userID := range connectedUserIDs {
		h.broadcastToUser(userID, message)
	}
}

// broadcastUserStatus broadcasts user online/offline status
func (h *ChatHub) broadcastUserStatus(userID uint, online bool) {
	messageType := "user_offline"
	if online {
		messageType = "user_online"
	}

	message := &WebSocketMessage{
		Type:   messageType,
		UserID: userID,
		Data: map[string]interface{}{
			"user_id":   userID,
			"online":    online,
			"timestamp": time.Now(),
		},
	}

	h.broadcastToConnectedUsers(userID, message)
}

// ReadPump pumps messages from the websocket connection to the hub
func (c *Client) ReadPump() {
	defer func() {
		c.Hub.Unregister <- c
		c.Conn.Close()
	}()

	c.Conn.SetReadLimit(maxMessageSize)
	c.Conn.SetReadDeadline(time.Now().Add(pongWait))
	c.Conn.SetPongHandler(func(string) error {
		c.Conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		var message WebSocketMessage
		err := c.Conn.ReadJSON(&message)
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			break
		}

		// Set the user ID from the client
		message.UserID = c.UserID

		// Handle different message types
		switch message.Type {
		case "message":
			// Store message in database and then broadcast
			c.handleNewMessage(&message)
		case "typing_start", "typing_stop", "read_receipt":
			// Broadcast directly
			c.Hub.Broadcast <- &message
		}
	}
}

// WritePump pumps messages from the hub to the websocket connection
func (c *Client) WritePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.Send:
			c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				// The hub closed the channel
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			if err := c.Conn.WriteJSON(message); err != nil {
				return
			}

		case <-ticker.C:
			c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

// handleNewMessage stores a new message in database and broadcasts it
func (c *Client) handleNewMessage(wsMessage *WebSocketMessage) {
	messageData, ok := wsMessage.Data.(map[string]interface{})
	if !ok {
		return
	}

	// Extract message data
	receiverID, ok := messageData["receiver_id"].(float64)
	content, ok2 := messageData["content"].(string)
	if !ok || !ok2 {
		return
	}

	// Create message in database
	chatID := models.GenerateChatID(c.UserID, uint(receiverID))
	message := models.Message{
		ChatID:      chatID,
		SenderID:    c.UserID,
		ReceiverID:  uint(receiverID),
		Content:     content,
		MessageType: "text",
		Timestamp:   time.Now(),
		Read:        false,
	}

	if err := c.Hub.DB.Create(&message).Error; err != nil {
		log.Printf("Failed to save message: %v", err)
		return
	}

	// Update the WebSocket message with the saved message
	wsMessage.Data = message

	// Broadcast to receiver
	c.Hub.Broadcast <- wsMessage
}

// RegisterClient adds a client to the hub
func (h *ChatHub) RegisterClient(client *Client) {
	h.Register <- client
}

// BroadcastToUser sends a message to a specific user
func (h *ChatHub) BroadcastToUser(userID uint, message *WebSocketMessage) {
	h.broadcastToUser(userID, message)
}