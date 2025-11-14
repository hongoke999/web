package websocket

import (
	"database/sql"
	"encoding/json"
	"log"
	"matchme/backend/internal/auth"
	"matchme/backend/internal/models"
	"net/http"
	"strings"
	"time"

	"github.com/gorilla/websocket"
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

		var wsMsg models.WebSocketMessage
		if err := json.Unmarshal(message, &wsMsg); err != nil {
			continue
		}

		switch wsMsg.Type {
		case "chat_message":
			c.handleChatMessage(wsMsg.Payload)
		case "typing":
			c.handleTyping(wsMsg.Payload)
		case "ping":
			c.handlePing()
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
		return
	}

	content, ok := payload["content"].(string)
	if !ok || content == "" {
		return
	}

	// Check if users are connected using the hub's method
	if !c.hub.AreUsersConnected(c.userID, receiverID) {
		return
	}

	var messageID string
	err := c.db.QueryRow(`
		INSERT INTO messages (sender_id, receiver_id, content, read, created_at)
		VALUES ($1, $2, $3, false, CURRENT_TIMESTAMP)
		RETURNING id
	`, c.userID, receiverID, content).Scan(&messageID)

	if err != nil {
		log.Printf("Error saving message: %v", err)
		return
	}

	msg := models.WebSocketMessage{
		Type: "new_message",
		Payload: map[string]interface{}{
			"id":          messageID,
			"sender_id":   c.userID,
			"receiver_id": receiverID,
			"content":     content,
			"read":        false,
			"created_at":  time.Now().Format(time.RFC3339),
		},
	}

	msgBytes, _ := json.Marshal(msg)

	// Send to sender
	c.send <- msgBytes

	// Send to receiver if online
	c.hub.SendToUser(receiverID, msgBytes)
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

	msg := models.WebSocketMessage{
		Type: "typing",
		Payload: map[string]interface{}{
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