package websocket

import (
	"log"
	// "net"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

// Hub maintains the set of active clients and broadcasts messages
type Hub struct {
	clients    map[uint]*Client
	broadcast  chan WebSocketEvent
	register   chan *Client
	unregister chan *Client
	mutex      sync.RWMutex
}

// Client represents a websocket connection with enhanced security
type Client struct {
	hub       *Hub
	conn      *websocket.Conn
	userID    uint
	ipAddress string
	send      chan WebSocketEvent
	mu        sync.RWMutex
	connected bool
	lastPing  time.Time
}

// WebSocketEvent represents a message sent over websocket
type WebSocketEvent struct {
	Type      string      `json:"type"`
	Data      interface{} `json:"data"`
	Timestamp time.Time   `json:"-"`
}

var hub *Hub

// InitHub initializes and starts the websocket hub
func InitHub() *Hub {
	hub = &Hub{
		clients:    make(map[uint]*Client),
		broadcast:  make(chan WebSocketEvent, 256), // Buffered channel
		register:   make(chan *Client, 10),         // Buffered channel
		unregister: make(chan *Client, 10),         // Buffered channel
	}
	go hub.run()
	log.Println("WebSocket Hub initialized and running")
	return hub
}

func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			h.mutex.Lock()
			// Remove any existing connection for this user
			if existingClient, exists := h.clients[client.userID]; exists {
				log.Printf("Closing existing connection for user %d", client.userID)
				existingClient.closeConnection()
				delete(h.clients, client.userID)
			}
			h.clients[client.userID] = client
			h.mutex.Unlock()

			log.Printf("User %d connected. Total clients: %d", client.userID, len(h.clients))

			// Notify others that user came online
			h.BroadcastToAllExcept(client.userID, WebSocketEvent{
				Type: "user_online",
				Data: gin.H{"user_id": client.userID},
			})

		case client := <-h.unregister:
			h.mutex.Lock()
			if storedClient, ok := h.clients[client.userID]; ok && storedClient == client {
				delete(h.clients, client.userID)
				client.closeConnection()
				log.Printf("User %d disconnected. Total clients: %d", client.userID, len(h.clients))
			}
			h.mutex.Unlock()

			// Notify others that user went offline
			h.BroadcastToAllExcept(client.userID, WebSocketEvent{
				Type: "user_offline",
				Data: gin.H{"user_id": client.userID},
			})

		case event := <-h.broadcast:
			h.mutex.RLock()
			clients := make([]*Client, 0, len(h.clients))
			for _, client := range h.clients {
				clients = append(clients, client)
			}
			h.mutex.RUnlock()

			for _, client := range clients {
				select {
				case client.send <- event:
				default:
					// Channel is full, close and remove client
					log.Printf("Client channel full for user %d, disconnecting", client.userID)
					h.mutex.Lock()
					if storedClient, exists := h.clients[client.userID]; exists && storedClient == client {
						delete(h.clients, client.userID)
						client.closeConnection()
					}
					h.mutex.Unlock()
				}
			}
		}
	}
}

// BroadcastToUser sends an event to a specific user
func (h *Hub) BroadcastToUser(userID uint, event WebSocketEvent) {
	h.mutex.RLock()
	client, exists := h.clients[userID]
	h.mutex.RUnlock()

	if exists {
		select {
		case client.send <- event:
			// Message sent successfully
		default:
			// Channel is full, close and remove client
			log.Printf("Client channel full for user %d during targeted broadcast", userID)
			h.mutex.Lock()
			if storedClient, exists := h.clients[userID]; exists && storedClient == client {
				delete(h.clients, userID)
				client.closeConnection()
			}
			h.mutex.Unlock()
		}
	}
}

// BroadcastToAllExcept sends an event to all users except the specified one
func (h *Hub) BroadcastToAllExcept(excludeUserID uint, event WebSocketEvent) {
	h.mutex.RLock()
	defer h.mutex.RUnlock()

	for userID, client := range h.clients {
		if userID != excludeUserID {
			select {
			case client.send <- event:
			default:
				// Channel is full, close and remove client
				log.Printf("Client channel full for user %d during broadcast", userID)
				go func(client *Client, userID uint) {
					h.mutex.Lock()
					if storedClient, exists := h.clients[userID]; exists && storedClient == client {
						delete(h.clients, userID)
						client.closeConnection()
					}
					h.mutex.Unlock()
				}(client, userID)
			}
		}
	}
}

// readPump pumps messages from the websocket connection to the hub
func (c *Client) readPump() {
	defer func() {
		c.hub.unregister <- c
	}()

	c.conn.SetReadLimit(5120) // 5KB max message size
	c.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	c.conn.SetPongHandler(func(string) error {
		c.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		c.mu.Lock()
		c.lastPing = time.Now()
		c.mu.Unlock()
		return nil
	})

	for {
		var event WebSocketEvent
		err := c.conn.ReadJSON(&event)
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket read error for user %d: %v", c.userID, err)
			} else {
				log.Printf("WebSocket normal closure for user %d: %v", c.userID, err)
			}
			break
		}

		// Validate event type
		if !isValidEventType(event.Type) {
			log.Printf("Invalid event type from user %d: %s", c.userID, event.Type)
			continue
		}

		// Handle different event types from client
		switch event.Type {
		case "typing":
			c.handleTypingEvent(event)
		case "message_read":
			c.handleMessageReadEvent(event)
		case "ping":
			c.handlePingEvent()
		default:
			log.Printf("Unknown event type from user %d: %s", c.userID, event.Type)
		}
	}
}

// writePump pumps messages from the hub to the websocket connection
func (c *Client) writePump() {
	ticker := time.NewTicker(30 * time.Second) // Ping interval
	defer func() {
		ticker.Stop()
	}()

	for {
		select {
		case event, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				// Hub closed the channel
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			err := c.conn.WriteJSON(event)
			if err != nil {
				log.Printf("WebSocket write error for user %d: %v", c.userID, err)
				return
			}

		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				log.Printf("WebSocket ping error for user %d: %v", c.userID, err)
				return
			}
		}
	}
}

// healthCheck monitors connection health
func (c *Client) healthCheck() {
	ticker := time.NewTicker(10 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			c.mu.RLock()
			lastPing := c.lastPing
			connected := c.connected
			c.mu.RUnlock()

			if !connected {
				return
			}

			if time.Since(lastPing) > 70*time.Second { // 70 seconds since last pong
				log.Printf("Health check failed for user %d - no pong received", c.userID)
				c.closeConnection()
				return
			}
		}
	}
}

// handleTypingEvent processes typing indicators
func (c *Client) handleTypingEvent(event WebSocketEvent) {
	if typingData, ok := event.Data.(map[string]interface{}); ok {
		if receiverID, ok := typingData["receiver_id"].(float64); ok {
			// Rate limiting check
			if !globalRateLimiter.allowMessage(c.userID) {
				log.Printf("Typing rate limit exceeded for user %d", c.userID)
				return
			}

			c.hub.BroadcastToUser(uint(receiverID), WebSocketEvent{
				Type: "typing",
				Data: gin.H{
					"sender_id":   c.userID,
					"receiver_id": uint(receiverID),
					"is_typing":   typingData["is_typing"],
					"timestamp":   time.Now().Format(time.RFC3339),
				},
			})

			globalRateLimiter.recordMessage(c.userID)
		}
	}
}

// handleMessageReadEvent processes read receipts
func (c *Client) handleMessageReadEvent(event WebSocketEvent) {
	if readData, ok := event.Data.(map[string]interface{}); ok {
		if senderID, ok := readData["sender_id"].(float64); ok {
			c.hub.BroadcastToUser(uint(senderID), WebSocketEvent{
				Type: "message_read",
				Data: gin.H{
					"reader_id":   c.userID,
					"message_ids": readData["message_ids"],
					"timestamp":   time.Now().Format(time.RFC3339),
				},
			})
		}
	}
}

// handlePingEvent responds to ping messages
func (c *Client) handlePingEvent() {
	c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
	if err := c.conn.WriteMessage(websocket.PongMessage, nil); err != nil {
		log.Printf("WebSocket pong error for user %d: %v", c.userID, err)
	}
}

// closeConnection safely closes the connection
func (c *Client) closeConnection() {
	c.mu.Lock()
	defer c.mu.Unlock()

	if c.connected {
		c.connected = false
		close(c.send)
		c.conn.Close()
	}
}

// GetOnlineUsers returns a list of currently online user IDs
func GetOnlineUsers() []uint {
	if hub == nil {
		return []uint{}
	}

	hub.mutex.RLock()
	defer hub.mutex.RUnlock()

	onlineUsers := make([]uint, 0, len(hub.clients))
	for userID := range hub.clients {
		onlineUsers = append(onlineUsers, userID)
	}
	return onlineUsers
}

// IsUserOnline checks if a specific user is currently online
func IsUserOnline(userID uint) bool {
	if hub == nil {
		return false
	}

	hub.mutex.RLock()
	defer hub.mutex.RUnlock()

	_, exists := hub.clients[userID]
	return exists
}

// Helper function to validate event types
func isValidEventType(eventType string) bool {
	validTypes := map[string]bool{
		"typing":       true,
		"message_read": true,
		"ping":         true,
		"new_message":  true,
		"user_online":  true,
		"user_offline": true,
	}
	return validTypes[eventType]
}