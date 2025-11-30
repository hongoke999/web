package websocket

import (
	"database/sql"
	"encoding/json"
	"log"
	"matchme/backend/internal/auth"
	"net/http"
	"strings"
	"time"

	"github.com/gorilla/websocket"
	"github.com/google/uuid"
)

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = (pongWait * 9) / 10
	maxMessageSize = 512
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

type Client struct {
	hub    *Hub
	conn   *websocket.Conn
	send   chan []byte
	userID string
	db     *sql.DB
}

func ServeWs(hub *Hub, db *sql.DB, w http.ResponseWriter, r *http.Request) {
	authHeader := r.Header.Get("Authorization")
	if authHeader == "" {
		authHeader = r.URL.Query().Get("token")
		if authHeader != "" {
			authHeader = "Bearer " + authHeader
		}
	}
	
	if authHeader == "" {
		http.Error(w, "Authorization required", http.StatusUnauthorized)
		return
	}

	parts := strings.Split(authHeader, " ")
	if len(parts) != 2 || parts[0] != "Bearer" {
		http.Error(w, "Invalid authorization format", http.StatusUnauthorized)
		return
	}

	claims, err := auth.ValidateToken(parts[1])
	if err != nil {
		http.Error(w, "Invalid token", http.StatusUnauthorized)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println(err)
		return
	}

	client := &Client{
		hub:    hub,
		conn:   conn,
		send:   make(chan []byte, 256),
		userID: claims.UserID,
		db:     db,
	}

	client.hub.register <- client

	// Send initial online status of connected users
	client.sendInitialOnlineStatus()

	go client.writePump()
	go client.readPump()
}

func (c *Client) sendInitialOnlineStatus() {
	// Get user's connected users
	connectedUsers, err := c.hub.GetConnectedUsers(c.userID)
	if err != nil {
		return
	}

	for _, connectedUserID := range connectedUsers {
		// Check if this connected user is online
		if c.hub.IsUserOnline(connectedUserID) {
			statusMsg := map[string]interface{}{
				"type": "user_status",
				"payload": map[string]interface{}{
					"user_id":   connectedUserID,
					"is_online": true,
					"timestamp": time.Now().Unix(),
				},
			}

			msgBytes, _ := json.Marshal(statusMsg)
			c.send <- msgBytes
		}
	}
}

func (c *Client) readPump() {
	defer func() {
		c.hub.unregister <- c
		c.conn.Close()
	}()

	c.conn.SetReadLimit(maxMessageSize)
	c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		c.conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		_, message, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("error: %v", err)
			}
			break
		}

		var wsMsg map[string]interface{}
		if err := json.Unmarshal(message, &wsMsg); err != nil {
			log.Printf("Error unmarshaling message: %v", err)
			continue
		}

		messageType, ok := wsMsg["type"].(string)
		if !ok {
			continue
		}

		payload, _ := wsMsg["payload"].(map[string]interface{})

		switch messageType {
		case "chat_message":
			c.handleChatMessage(payload)
		case "typing":
			c.handleTyping(payload)
		case "ping":
			c.handlePing()
		case "messages_read":
			c.handleMessagesRead(payload)
		}
	}
}

func (c *Client) writePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			w.Write(message)

			n := len(c.send)
			for i := 0; i < n; i++ {
				w.Write(<-c.send)
			}

			if err := w.Close(); err != nil {
				return
			}

		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func (c *Client) handleChatMessage(payload map[string]interface{}) {
	receiverID, ok := payload["receiver_id"].(string)
	if !ok {
		log.Printf("Invalid receiver_id in chat message")
		return
	}

	content, ok := payload["content"].(string)
	if !ok || content == "" {
		log.Printf("Invalid content in chat message")
		return
	}

	// Check if users are connected using the hub's method
	if !c.hub.AreUsersConnected(c.userID, receiverID) {
		log.Printf("Users %s and %s are not connected", c.userID, receiverID)
		return
	}

	var messageID string
	var createdAt time.Time
	err := c.db.QueryRow(`
		INSERT INTO messages (id, sender_id, receiver_id, content, read, created_at)
		VALUES ($1, $2, $3, $4, false, CURRENT_TIMESTAMP)
		RETURNING id, created_at
	`, uuid.New().String(), c.userID, receiverID, content).Scan(&messageID, &createdAt)

	if err != nil {
		log.Printf("Error saving message: %v", err)
		return
	}

	// Create properly formatted message for frontend
	msg := map[string]interface{}{
		"type": "new_message",
		"payload": map[string]interface{}{
			"id":          messageID,
			"sender_id":   c.userID,
			"receiver_id": receiverID,
			"content":     content,
			"read":        false,
			"created_at":  createdAt.Format(time.RFC3339),
		},
	}

	msgBytes, err := json.Marshal(msg)
	if err != nil {
		log.Printf("Error marshaling message: %v", err)
		return
	}

	// Send to sender (confirm their own message)
	c.send <- msgBytes

	// Send to receiver if online
	c.hub.SendToUser(receiverID, msgBytes)
	
	log.Printf("Message sent from %s to %s", c.userID, receiverID)
}

func (c *Client) handleTyping(payload map[string]interface{}) {
	receiverID, ok := payload["receiver_id"].(string)
	if !ok {
		return
	}

	isTyping, ok := payload["is_typing"].(bool)
	if !ok {
		return
	}

	// Check if users are connected
	if !c.hub.AreUsersConnected(c.userID, receiverID) {
		return
	}

	msg := map[string]interface{}{
		"type": "typing",
		"payload": map[string]interface{}{
			"user_id":    c.userID,
			"is_typing":  isTyping,
			"timestamp":  time.Now().Unix(),
		},
	}

	msgBytes, _ := json.Marshal(msg)
	c.hub.SendToUser(receiverID, msgBytes)
}

func (c *Client) handlePing() {
	// Respond to ping with pong
	pongMsg := map[string]interface{}{
		"type": "pong",
		"payload": map[string]interface{}{
			"timestamp": time.Now().Unix(),
		},
	}
	msgBytes, _ := json.Marshal(pongMsg)
	c.send <- msgBytes
}

func (c *Client) handleMessagesRead(payload map[string]interface{}) {
	senderID, ok := payload["sender_id"].(string)
	if !ok {
		return
	}

	receiverID, ok := payload["receiver_id"].(string)
	if !ok {
		return
	}

	// Verify the client has permission to mark these messages as read
	if receiverID != c.userID {
		return
	}

	// Update messages as read in database
	_, err := c.db.Exec(`
		UPDATE messages
		SET read = true
		WHERE sender_id = $1 AND receiver_id = $2 AND read = false
	`, senderID, receiverID)

	if err != nil {
		log.Printf("Error updating message read status: %v", err)
		return
	}

	// Notify the sender that their messages were read
	readMsg := map[string]interface{}{
		"type": "message_read",
		"payload": map[string]interface{}{
			"sender_id":   senderID,
			"receiver_id": receiverID,
			"timestamp":   time.Now().Unix(),
		},
	}

	msgBytes, _ := json.Marshal(readMsg)
	c.hub.SendToUser(senderID, msgBytes)
	
	log.Printf("Messages from %s marked as read by %s", senderID, receiverID)
}