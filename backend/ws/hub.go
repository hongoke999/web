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
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = (pongWait * 9) / 10
	maxMessageSize int64 = 1024 * 1024
	typingTimeout  = 3 * time.Second
)

// ChatHub maintains the set of active clients and broadcasts messages
type ChatHub struct {
	Clients        map[uint]*Client
	Broadcast      chan *WebSocketMessage
	Register       chan *Client
	Unregister     chan *Client
	TypingTimeouts map[string]*time.Timer // chatID -> timer
	Mutex          sync.RWMutex
	DB             *gorm.DB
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
	Type    string      `json:"type"`
	Data    interface{} `json:"data"`
	ChatID  string      `json:"chat_id,omitempty"`
	UserID  uint        `json:"user_id,omitempty"`
}

// NewChatHub creates a new ChatHub
func NewChatHub(db *gorm.DB) *ChatHub {
	return &ChatHub{
		Clients:        make(map[uint]*Client),
		Broadcast:      make(chan *WebSocketMessage),
		Register:       make(chan *Client),
		Unregister:     make(chan *Client),
		TypingTimeouts: make(map[string]*time.Timer),
		DB:             db,
	}
}

// Run starts the hub
func (h *ChatHub) Run() {
	for {
		select {
		case client := <-h.Register:
			h.handleClientRegister(client)

		case client := <-h.Unregister:
			h.handleClientUnregister(client)

		case message := <-h.Broadcast:
			h.handleBroadcast(message)
		}
	}
}

// handleClientRegister handles new client connections
func (h *ChatHub) handleClientRegister(client *Client) {
    h.Mutex.Lock()
    defer h.Mutex.Unlock()
    
    // Add nil check for client
    if client == nil {
        log.Printf("Warning: Attempted to register nil client")
        return
    }
    
    // Use a new database connection to avoid closed connection issues
    if h.DB != nil {
        // Use a safe database operation with error handling
        go func(userID uint) {
            db := h.DB
            if db != nil {
                db.Model(&models.User{}).Where("id = ?", userID).Updates(map[string]interface{}{
                    "is_online": true,
                    "last_seen": time.Now(),
                })
            }
        }(client.UserID)
    }
    
    h.Clients[client.UserID] = client
    
    // Notify others that this user is online
    go h.broadcastUserStatus(client.UserID, true)
    log.Printf("User %d connected. Online users: %d", client.UserID, len(h.Clients))
}

// handleClientUnregister handles client disconnections
func (h *ChatHub) handleClientUnregister(client *Client) {
	h.Mutex.Lock()
	
	if _, ok := h.Clients[client.UserID]; ok {
		delete(h.Clients, client.UserID)
		close(client.Send)
		
		// Use a new database connection to avoid closed connection issues
		db := h.DB
		if db != nil {
			db.Model(&models.User{}).Where("id = ?", client.UserID).Updates(map[string]interface{}{
				"is_online": false,
				"last_seen": time.Now(),
			})
		}
	}
	h.Mutex.Unlock()

	// Notify others that this user is offline
	h.broadcastUserStatus(client.UserID, false)
	log.Printf("User %d disconnected. Online users: %d", client.UserID, len(h.Clients))
}

// handleBroadcast handles different types of broadcast messages
func (h *ChatHub) handleBroadcast(message *WebSocketMessage) {
    // Add nil check for message
    if message == nil {
        log.Printf("Warning: Received nil message in broadcast")
        return
    }
    
    // Add nil check for hub
    if h == nil {
        log.Printf("Error: Hub is nil")
        return
    }

    switch message.Type {
    case "message":
        if message.UserID != 0 {
            h.broadcastToUser(message.UserID, message)
        }
    case "typing_start":
        h.handleTypingStart(message)
    case "typing_stop":
        h.handleTypingStop(message)
    case "read_receipt":
        if message.UserID != 0 {
            h.broadcastToUser(message.UserID, message)
        }
    case "user_online", "user_offline":
        if message.UserID != 0 {
            h.broadcastToConnectedUsers(message.UserID, message)
        }
    default:
        if message.UserID != 0 {
            h.broadcastToUser(message.UserID, message)
        }
    }
}

// handleTypingStart handles typing start events with auto-timeout
func (h *ChatHub) handleTypingStart(message *WebSocketMessage) {
	// Cancel any existing timeout for this chat
	h.Mutex.Lock()
	if timer, exists := h.TypingTimeouts[message.ChatID]; exists {
		timer.Stop()
		delete(h.TypingTimeouts, message.ChatID)
	}
	
	// Set new timeout to automatically send typing_stop after 3 seconds
	timer := time.AfterFunc(typingTimeout, func() {
		h.Mutex.Lock()
		delete(h.TypingTimeouts, message.ChatID)
		h.Mutex.Unlock()
		
		// Send automatic typing stop
		autoStopMessage := &WebSocketMessage{
			Type:   "typing_stop",
			ChatID: message.ChatID,
			UserID: message.UserID,
			Data: map[string]interface{}{
				"user_id":   message.UserID,
				"chat_id":   message.ChatID,
				"typing":    false,
				"timestamp": time.Now(),
				"auto":      true, // Indicates this was auto-generated
			},
		}
		h.Broadcast <- autoStopMessage
	})
	
	h.TypingTimeouts[message.ChatID] = timer
	h.Mutex.Unlock()
	
	// Broadcast the typing start
	h.broadcastToUser(message.UserID, message)
}

// handleTypingStop handles typing stop events
func (h *ChatHub) handleTypingStop(message *WebSocketMessage) {
	// Cancel the timeout for this chat
	h.Mutex.Lock()
	if timer, exists := h.TypingTimeouts[message.ChatID]; exists {
		timer.Stop()
		delete(h.TypingTimeouts, message.ChatID)
	}
	h.Mutex.Unlock()
	
	// Broadcast the typing stop
	h.broadcastToUser(message.UserID, message)
}

// broadcastToUser sends a message to a specific user
func (h *ChatHub) broadcastToUser(userID uint, message *WebSocketMessage) {
	h.Mutex.RLock()
	client, ok := h.Clients[userID]
	h.Mutex.RUnlock()

	if ok && client != nil {
		select {
		case client.Send <- message:
			// Message sent successfully
		default:
			// Channel is full, close connection
			log.Printf("Client channel full, disconnecting user %d", userID)
			h.Mutex.Lock()
			delete(h.Clients, userID)
			h.Mutex.Unlock()
			close(client.Send)
		}
	}
}

// broadcastToConnectedUsers sends a message to all users connected to the target user
func (h *ChatHub) broadcastToConnectedUsers(targetUserID uint, message *WebSocketMessage) {
	// Use a new database connection to avoid closed connection issues
	db := h.DB
	if db == nil {
		log.Printf("Database connection is nil")
		return
	}

	// Get all users who have accepted connections with the target user
	var connections []models.Connection
	if err := db.Where("(user_id = ? OR target_user_id = ?) AND status = ?", 
		targetUserID, targetUserID, "accepted").Find(&connections).Error; err != nil {
		log.Printf("Error finding connected users: %v", err)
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

	// Broadcast to all connected users (excluding the target user themselves)
	for userID := range connectedUserIDs {
		if userID != targetUserID {
			h.broadcastToUser(userID, message)
		}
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
		if c.Conn != nil {
			c.Conn.Close()
		}
	}()

	if c.Conn == nil {
		return
	}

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
			c.handleNewMessage(&message)
		case "typing_start", "typing_stop", "read_receipt":
			c.Hub.Broadcast <- &message
		case "ping":
			// Respond to ping for connection health checking
			c.Send <- &WebSocketMessage{Type: "pong"}
		}
	}
}

// WritePump pumps messages from the hub to the websocket connection
func (c *Client) WritePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		if c.Conn != nil {
			c.Conn.Close()
		}
	}()

	for {
		select {
		case message, ok := <-c.Send:
			if c.Conn == nil {
				return
			}
			
			c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			if err := c.Conn.WriteJSON(message); err != nil {
				log.Printf("WebSocket write error: %v", err)
				return
			}

		case <-ticker.C:
			if c.Conn == nil {
				return
			}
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
		log.Printf("Invalid message data format")
		return
	}

	// Extract message data
	receiverID, ok := messageData["receiver_id"].(float64)
	content, ok2 := messageData["content"].(string)
	if !ok || !ok2 {
		log.Printf("Missing receiver_id or content in message")
		return
	}

	// Use hub's database connection
	db := c.Hub.DB
	if db == nil {
		log.Printf("Database connection is nil")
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

	if err := db.Create(&message).Error; err != nil {
		log.Printf("Failed to save message: %v", err)
		return
	}

	// Update the WebSocket message with the saved message
	wsMessage.Data = message

	// Broadcast to receiver
	c.Hub.Broadcast <- wsMessage
	
	log.Printf("Message sent from user %d to user %d", c.UserID, uint(receiverID))
}

// RegisterClient adds a client to the hub
func (h *ChatHub) RegisterClient(client *Client) {
	h.Register <- client
}

// BroadcastToUser sends a message to a specific user
func (h *ChatHub) BroadcastToUser(userID uint, message *WebSocketMessage) {
	h.broadcastToUser(userID, message)
}

// GetOnlineUsers returns list of currently online user IDs
func (h *ChatHub) GetOnlineUsers() []uint {
	h.Mutex.RLock()
	defer h.Mutex.RUnlock()
	
	onlineUsers := make([]uint, 0, len(h.Clients))
	for userID := range h.Clients {
		onlineUsers = append(onlineUsers, userID)
	}
	return onlineUsers
}

// IsUserOnline checks if a specific user is currently online
func (h *ChatHub) IsUserOnline(userID uint) bool {
	h.Mutex.RLock()
	defer h.Mutex.RUnlock()
	
	_, exists := h.Clients[userID]
	return exists
}