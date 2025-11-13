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

	go client.writePump()
	go client.readPump()
}

func (c *Client) readPump() {
	defer func() {
		c.hub.unregister <- c
		c.conn.Close()
	}()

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
				w.Write([]byte{'\n'})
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

	var connected bool
	err := c.db.QueryRow(`
		SELECT EXISTS(
			SELECT 1 FROM connections
			WHERE ((requester_id = $1 AND receiver_id = $2) OR (requester_id = $2 AND receiver_id = $1))
			  AND status = 'accepted'
		)
	`, c.userID, receiverID).Scan(&connected)

	if err != nil || !connected {
		return
	}

	var messageID string
	err = c.db.QueryRow(`
		INSERT INTO messages (sender_id, receiver_id, content, read, created_at)
		VALUES ($1, $2, $3, false, CURRENT_TIMESTAMP)
		RETURNING id
	`, c.userID, receiverID, content).Scan(&messageID)

	if err != nil {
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

	c.send <- msgBytes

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

	msg := models.WebSocketMessage{
		Type: "typing",
		Payload: map[string]interface{}{
			"user_id":   c.userID,
			"is_typing": isTyping,
		},
	}

	msgBytes, _ := json.Marshal(msg)
	c.hub.SendToUser(receiverID, msgBytes)
}
