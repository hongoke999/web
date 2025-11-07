package websocket

import (
	"log"
	"net/http"
	"sync"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true // In production, restrict to your specific domains
	},
}

// Hub maintains the set of active clients and broadcasts messages
type Hub struct {
	clients    map[uint]*Client
	broadcast  chan WebSocketEvent
	register   chan *Client
	unregister chan *Client
	mutex      sync.RWMutex
}

// Client represents a websocket connection
type Client struct {
	hub    *Hub
	conn   *websocket.Conn
	userID uint
	send   chan WebSocketEvent
}

// WebSocketEvent represents a message sent over websocket
type WebSocketEvent struct {
	Type string      `json:"type"`
	Data interface{} `json:"data"`
}

var hub *Hub

// InitHub initializes and starts the websocket hub
func InitHub() *Hub {
	hub = &Hub{
		clients:    make(map[uint]*Client),
		broadcast:  make(chan WebSocketEvent),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
	go hub.run()
	return hub
}

func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			h.mutex.Lock()
			// Remove any existing connection for this user
			if existingClient, exists := h.clients[client.userID]; exists {
				close(existingClient.send)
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
			if _, ok := h.clients[client.userID]; ok {
				delete(h.clients, client.userID)
				close(client.send)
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
					close(client.send)
					h.mutex.Lock()
					delete(h.clients, client.userID)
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
			close(client.send)
			h.mutex.Lock()
			delete(h.clients, userID)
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
				close(client.send)
				delete(h.clients, userID)
			}
		}
	}
}

// readPump pumps messages from the websocket connection to the hub
func (c *Client) readPump() {
	defer func() {
		c.hub.unregister <- c
		c.conn.Close()
	}()

	for {
		var event WebSocketEvent
		err := c.conn.ReadJSON(&event)
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			break
		}

		// Handle different event types from client
		switch event.Type {
		case "typing":
			// Broadcast typing indicator to the other user
			if typingData, ok := event.Data.(map[string]interface{}); ok {
				if receiverID, ok := typingData["receiver_id"].(float64); ok {
					c.hub.BroadcastToUser(uint(receiverID), WebSocketEvent{
						Type: "typing",
						Data: gin.H{
							"sender_id":   c.userID,
							"receiver_id": uint(receiverID),
							"is_typing":   typingData["is_typing"],
						},
					})
				}
			}
		case "message_read":
			// Handle message read receipts
			if readData, ok := event.Data.(map[string]interface{}); ok {
				if senderID, ok := readData["sender_id"].(float64); ok {
					c.hub.BroadcastToUser(uint(senderID), WebSocketEvent{
						Type: "message_read",
						Data: gin.H{
							"reader_id": c.userID,
							"message_ids": readData["message_ids"],
						},
					})
				}
			}
		}
	}
}

// writePump pumps messages from the hub to the websocket connection
func (c *Client) writePump() {
	defer func() {
		c.conn.Close()
	}()

	for {
		event, ok := <-c.send
		if !ok {
			// Hub closed the channel
			c.conn.WriteMessage(websocket.CloseMessage, []byte{})
			return
		}

		err := c.conn.WriteJSON(event)
		if err != nil {
			log.Printf("WebSocket write error: %v", err)
			break
		}
	}
}

// GetOnlineUsers returns a list of currently online user IDs
func GetOnlineUsers() []uint {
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
	hub.mutex.RLock()
	defer hub.mutex.RUnlock()

	_, exists := hub.clients[userID]
	return exists
}

// BroadcastMessage sends a new message to both sender and receiver
func BroadcastMessage(senderID, receiverID uint, message interface{}) {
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
}

// BroadcastTyping sends typing indicator to the receiver
func BroadcastTyping(senderID, receiverID uint, isTyping bool) {
    event := WebSocketEvent{
        Type: "typing",
        Data: gin.H{
            "sender_id":   senderID,
            "receiver_id": receiverID,
            "is_typing":   isTyping,
        },
    }

    hub.BroadcastToUser(receiverID, event)
}