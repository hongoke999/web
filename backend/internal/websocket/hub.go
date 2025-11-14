package websocket

import (
	"database/sql"
	"encoding/json"
	"sync"
	"time"
)

type Hub struct {
	clients    map[string]*Client
	register   chan *Client
	unregister chan *Client
	broadcast  chan *Message
	db         *sql.DB
	mu         sync.RWMutex
}

type Message struct {
	UserID  string
	Payload []byte
}

func NewHub(db *sql.DB) *Hub {
	return &Hub{
		clients:    make(map[string]*Client),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		broadcast:  make(chan *Message, 256),
		db:         db,
	}
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client.userID] = client
			h.mu.Unlock()

			// Broadcast online status when user connects
			h.broadcastOnlineStatus(client.userID, true)

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client.userID]; ok {
				delete(h.clients, client.userID)
				close(client.send)
			}
			h.mu.Unlock()

			// Broadcast offline status when user disconnects
			h.broadcastOnlineStatus(client.userID, false)

		case message := <-h.broadcast:
			h.mu.RLock()
			if client, ok := h.clients[message.UserID]; ok {
				select {
				case client.send <- message.Payload:
				default:
					close(client.send)
					delete(h.clients, client.userID)
				}
			}
			h.mu.RUnlock()
		}
	}
}

func (h *Hub) SendToUser(userID string, message []byte) {
	h.broadcast <- &Message{
		UserID:  userID,
		Payload: message,
	}
}

func (h *Hub) IsUserOnline(userID string) bool {
	h.mu.RLock()
	defer h.mu.RUnlock()
	_, exists := h.clients[userID]
	return exists
}

func (h *Hub) GetOnlineUsers() []string {
	h.mu.RLock()
	defer h.mu.RUnlock()
	onlineUsers := make([]string, 0, len(h.clients))
	for userID := range h.clients {
		onlineUsers = append(onlineUsers, userID)
	}
	return onlineUsers
}

func (h *Hub) broadcastOnlineStatus(userID string, isOnline bool) {
	statusMsg := map[string]interface{}{
		"type": "user_status",
		"payload": map[string]interface{}{
			"user_id":   userID,
			"is_online": isOnline,
			"timestamp": time.Now().Unix(),
		},
	}

	msgBytes, _ := json.Marshal(statusMsg)

	// Broadcast to all connected users who are connected to this user
	h.mu.RLock()
	for _, client := range h.clients {
		if h.AreUsersConnected(client.userID, userID) {
			select {
			case client.send <- msgBytes:
			default:
				// Skip if channel is full
			}
		}
	}
	h.mu.RUnlock()
}

// AreUsersConnected checks if two users are connected (exported method)
func (h *Hub) AreUsersConnected(userID1, userID2 string) bool {
	if userID1 == userID2 {
		return false // Users are not "connected" to themselves
	}

	var connected bool
	err := h.db.QueryRow(`
		SELECT EXISTS(
			SELECT 1 FROM connections
			WHERE ((requester_id = $1 AND receiver_id = $2) 
				OR (requester_id = $2 AND receiver_id = $1))
			AND status = 'accepted'
		)
	`, userID1, userID2).Scan(&connected)

	if err != nil {
		// Log error but return false for safety
		return false
	}

	return connected
}

// GetConnectedUsers returns all users that are connected to the given user
func (h *Hub) GetConnectedUsers(userID string) ([]string, error) {
	rows, err := h.db.Query(`
		SELECT 
			CASE 
				WHEN requester_id = $1 THEN receiver_id
				ELSE requester_id
			END as connected_user_id
		FROM connections 
		WHERE (requester_id = $1 OR receiver_id = $1) 
		AND status = 'accepted'
	`, userID)

	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var connectedUsers []string
	for rows.Next() {
		var connectedUserID string
		if err := rows.Scan(&connectedUserID); err != nil {
			continue
		}
		connectedUsers = append(connectedUsers, connectedUserID)
	}

	return connectedUsers, nil
}