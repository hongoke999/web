package tests

import (
	"bytes"
	"encoding/json"
	"fmt"
	"matchme/backend/handlers"
	"matchme/backend/models"
	"matchme/backend/ws"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

// TestWebSocketHandlerEndpoints tests the WebSocket-related HTTP endpoints
func TestWebSocketHandlerEndpoints(t *testing.T) {
	setup()
	defer teardown()

	// Create hub and handler
	hub := ws.NewChatHub(db)
	go hub.Run()
	wsHandler := handlers.NewWebSocketHandler(hub, db)

	// Setup Gin router for testing
	router := gin.Default()
	router.Use(func(c *gin.Context) {
		// Mock authentication middleware for testing
		c.Set("userID", uint(1))
		c.Next()
	})

	// Test endpoints
	router.GET("/api/users/:id/online", wsHandler.GetOnlineStatus)
	router.POST("/api/chats/typing", wsHandler.SendTypingIndicator)
	router.PUT("/api/chats/messages/:id/read", wsHandler.MarkMessageAsReadRealtime)
	router.GET("/api/online-users", wsHandler.GetOnlineUsers)

	// Create test users and connection
	user1 := createTestUser(t, "handler1@example.com")
	user2 := createTestUser(t, "handler2@example.com")

	connection := models.Connection{
		UserID:       user1.ID,
		TargetUserID: user2.ID,
		Status:       "accepted",
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
	db.Create(&connection)

	t.Run("GetOnlineStatus", func(t *testing.T) {
		// Register user2 as online
		client := &ws.Client{
			Hub:    hub,
			UserID: user2.ID,
			Send:   make(chan *ws.WebSocketMessage, 256),
		}
		hub.Register <- client
		time.Sleep(100 * time.Millisecond)

		req, _ := http.NewRequest("GET", fmt.Sprintf("/api/users/%d/online", user2.ID), nil)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)

		var response map[string]interface{}
		err := json.Unmarshal(w.Body.Bytes(), &response)
		assert.NoError(t, err)

		data := response["data"].(map[string]interface{})
		assert.Equal(t, float64(user2.ID), data["user_id"])
		assert.True(t, data["online"].(bool))

		// Cleanup
		hub.Unregister <- client
	})

	t.Run("SendTypingIndicator", func(t *testing.T) {
		// Register user2 to receive typing indicators
		client := &ws.Client{
			Hub:    hub,
			UserID: user2.ID,
			Send:   make(chan *ws.WebSocketMessage, 256),
		}
		hub.Register <- client
		time.Sleep(100 * time.Millisecond)

		chatID := models.GenerateChatID(user1.ID, user2.ID)
		typingData := map[string]interface{}{
			"receiver_id": user2.ID,
			"chat_id":     chatID,
			"typing":      true,
		}
		jsonData, _ := json.Marshal(typingData)

		req, _ := http.NewRequest("POST", "/api/chats/typing", bytes.NewBuffer(jsonData))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)

		// Verify typing indicator was sent via WebSocket
		select {
		case msg := <-client.Send:
			assert.Equal(t, "typing_start", msg.Type)
			assert.Equal(t, user1.ID, msg.UserID)
		case <-time.After(1 * time.Second):
			t.Fatal("Typing indicator not sent via WebSocket")
		}

		// Cleanup
		hub.Unregister <- client
	})

	t.Run("MarkMessageAsReadRealtime", func(t *testing.T) {
		// Create a test message
		message := models.Message{
			ChatID:      models.GenerateChatID(user1.ID, user2.ID),
			SenderID:    user2.ID,
			ReceiverID:  user1.ID,
			Content:     "Test message for read receipt",
			MessageType: "text",
			Timestamp:   time.Now(),
			Read:        false,
		}
		db.Create(&message)

		// Register user2 to receive read receipt
		client := &ws.Client{
			Hub:    hub,
			UserID: user2.ID,
			Send:   make(chan *ws.WebSocketMessage, 256),
		}
		hub.Register <- client
		time.Sleep(100 * time.Millisecond)

		req, _ := http.NewRequest("PUT", fmt.Sprintf("/api/chats/messages/%d/read", message.ID), nil)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)

		// Verify message was marked as read in database
		var updatedMessage models.Message
		db.First(&updatedMessage, message.ID)
		assert.True(t, updatedMessage.Read)

		// Verify read receipt was sent via WebSocket
		select {
		case msg := <-client.Send:
			assert.Equal(t, "read_receipt", msg.Type)
			assert.Equal(t, user1.ID, msg.UserID)
		case <-time.After(1 * time.Second):
			t.Fatal("Read receipt not sent via WebSocket")
		}

		// Cleanup
		hub.Unregister <- client
	})

	t.Run("GetOnlineUsers", func(t *testing.T) {
		// Register user2 as online
		client := &ws.Client{
			Hub:    hub,
			UserID: user2.ID,
			Send:   make(chan *ws.WebSocketMessage, 256),
		}
		hub.Register <- client
		time.Sleep(100 * time.Millisecond)

		req, _ := http.NewRequest("GET", "/api/online-users", nil)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)

		var response map[string]interface{}
		err := json.Unmarshal(w.Body.Bytes(), &response)
		assert.NoError(t, err)

		data := response["data"].(map[string]interface{})
		onlineUsers := data["online_users"].(map[string]interface{})
		assert.Contains(t, onlineUsers, fmt.Sprintf("%v", user2.ID))
		assert.True(t, onlineUsers[fmt.Sprintf("%v", user2.ID)].(bool))

		// Cleanup
		hub.Unregister <- client
	})
}

// TestWebSocketErrorHandling tests error scenarios
func TestWebSocketErrorHandling(t *testing.T) {
	setup()
	defer teardown()

	hub := ws.NewChatHub(db)
	go hub.Run()
	wsHandler := handlers.NewWebSocketHandler(hub, db)

	router := gin.Default()
	router.Use(func(c *gin.Context) {
		c.Set("userID", uint(1))
		c.Next()
	})

	router.POST("/api/chats/typing", wsHandler.SendTypingIndicator)
	router.PUT("/api/chats/messages/:id/read", wsHandler.MarkMessageAsReadRealtime)

	t.Run("SendTypingToNonConnectedUser", func(t *testing.T) {
		// Create a user that's not connected to user1
		unconnectedUser := createTestUser(t, "unconnected@example.com")

		typingData := map[string]interface{}{
			"receiver_id": unconnectedUser.ID,
			"chat_id":     "chat_1_999",
			"typing":      true,
		}
		jsonData, _ := json.Marshal(typingData)

		req, _ := http.NewRequest("POST", "/api/chats/typing", bytes.NewBuffer(jsonData))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusForbidden, w.Code)
	})

	t.Run("MarkNonExistentMessageAsRead", func(t *testing.T) {
		req, _ := http.NewRequest("PUT", "/api/chats/messages/9999/read", nil)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusNotFound, w.Code)
	})

	t.Run("InvalidTypingRequest", func(t *testing.T) {
		invalidData := map[string]interface{}{
			"receiver_id": "not_a_number",
			"chat_id":     123, // should be string
		}
		jsonData, _ := json.Marshal(invalidData)

		req, _ := http.NewRequest("POST", "/api/chats/typing", bytes.NewBuffer(jsonData))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusBadRequest, w.Code)
	})
}