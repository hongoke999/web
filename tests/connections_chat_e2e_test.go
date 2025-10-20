// tests/connections_chat_e2e_test.go
package tests

import (
	"encoding/json"
	"fmt"
	"matchme/backend/handlers"
	"matchme/backend/middleware"
	"matchme/backend/models"
	"matchme/backend/ws"
	"net/http"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func TestConnectionsAndChatEndToEnd(t *testing.T) {
	// Setup router with WebSocket hub - use a properly initialized hub
	hub := &ws.ChatHub{
		Clients:        make(map[uint]*ws.Client),
		Broadcast:      make(chan *ws.WebSocketMessage, 100),
		Register:       make(chan *ws.Client, 10),
		Unregister:     make(chan *ws.Client, 10),
		TypingTimeouts: make(map[string]*time.Timer),
		DB:             testDB,
	}
	
	// Run hub in goroutine with panic recovery
	go func() {
		defer func() {
			if r := recover(); r != nil {
				t.Logf("Hub recovered from panic: %v", r)
			}
		}()
		hub.Run()
	}()
	
	// Give hub time to start
	time.Sleep(100 * time.Millisecond)

	router := gin.New()
	router.Use(middleware.CORSMiddleware())
	
	connHandler := handlers.NewConnectionHandler(testDB)
	chatHandler := handlers.NewChatHandler(testDB, hub)

	// Create test users
	user1ID, user1Token := CreateTestUser(testDB, "conn_user1@example.com", "password123")
	user2ID, user2Token := CreateTestUser(testDB, "conn_user2@example.com", "password123")
	user3ID, user3Token := CreateTestUser(testDB, "conn_user3@example.com", "password123")

	// Create complete profiles
	CreateCompleteTestProfile(testDB, user1ID, "New York")
	CreateCompleteTestProfile(testDB, user2ID, "New York")
	CreateCompleteTestProfile(testDB, user3ID, "New York")

	// Setup routes
	authGroup := router.Group("/api")
	authGroup.Use(middleware.AuthMiddleware())
	{
		// Connection routes
		authGroup.GET("/connections", connHandler.GetConnections)
		authGroup.POST("/connections/request", connHandler.SendConnectionRequest)
		authGroup.POST("/connections/:id/accept", connHandler.AcceptConnection)
		authGroup.POST("/connections/:id/decline", connHandler.DeclineConnection)
		authGroup.POST("/connections/:id/disconnect", connHandler.Disconnect)
		authGroup.GET("/connections/pending/incoming", connHandler.GetPendingIncoming)
		authGroup.GET("/connections/pending/outgoing", connHandler.GetPendingOutgoing)

		// Chat routes
		authGroup.GET("/chats", chatHandler.GetChats)
		authGroup.GET("/chats/:chat_id/messages", chatHandler.GetChatMessages)
		authGroup.POST("/chats/messages", chatHandler.SendMessage)
		authGroup.PUT("/chats/messages/:id/read", chatHandler.MarkMessageAsRead)
		authGroup.GET("/chats/unread-count", chatHandler.GetUnreadCount)
	}

	t.Run("Complete Connection Flow", func(t *testing.T) {
		// Step 1: User1 sends connection request to User2
		requestData := map[string]interface{}{
			"target_user_id": user2ID,
		}

		w := MakeAuthenticatedRequest(router, "POST", "/api/connections/request", user1Token, requestData)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "Send connection request")

		// Step 2: User2 checks pending incoming requests
		w = MakeAuthenticatedRequest(router, "GET", "/api/connections/pending/incoming", user2Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Get pending incoming requests")

		var response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &response)
		data := response["data"].(map[string]interface{})
		userIDs := data["user_ids"].([]interface{})

		assert.Len(t, userIDs, 1, "Should have one pending request")
		assert.Equal(t, float64(user1ID), userIDs[0], "Pending request should be from user1")

		// Step 3: User1 checks pending outgoing requests
		w = MakeAuthenticatedRequest(router, "GET", "/api/connections/pending/outgoing", user1Token, nil)
		json.Unmarshal(w.Body.Bytes(), &response)
		data = response["data"].(map[string]interface{})
		userIDs = data["user_ids"].([]interface{})

		assert.Len(t, userIDs, 1, "Should have one outgoing request")
		assert.Equal(t, float64(user2ID), userIDs[0], "Outgoing request should be to user2")

		// Step 4: Find the connection ID to accept
		var connection models.Connection
		err := testDB.Where("user_id = ? AND target_user_id = ? AND status = ?", user1ID, user2ID, "pending").First(&connection).Error
		assert.NoError(t, err, "Should find pending connection")
		
		// Step 5: User2 accepts the connection using the connection ID
		w = MakeAuthenticatedRequest(router, "POST", fmt.Sprintf("/api/connections/%d/accept", connection.ID), user2Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Accept connection request")

		// Step 6: Verify both users see each other in connections
		w = MakeAuthenticatedRequest(router, "GET", "/api/connections", user1Token, nil)
		json.Unmarshal(w.Body.Bytes(), &response)
		data = response["data"].(map[string]interface{})
		userIDs = data["user_ids"].([]interface{})

		assert.Contains(t, userIDs, float64(user2ID), "User1 should see User2 in connections")

		w = MakeAuthenticatedRequest(router, "GET", "/api/connections", user2Token, nil)
		json.Unmarshal(w.Body.Bytes(), &response)
		data = response["data"].(map[string]interface{})
		userIDs = data["user_ids"].([]interface{})

		assert.Contains(t, userIDs, float64(user1ID), "User2 should see User1 in connections")
	})

	t.Run("Chat Between Connected Users", func(t *testing.T) {
		// Ensure users are connected
		CreateTestConnection(testDB, user1ID, user2ID, "accepted")

		// Step 1: Send message from User1 to User2
		messageData := map[string]interface{}{
			"receiver_id": user2ID,
			"content":     "Hello User2, this is a test message!",
		}

		w := MakeAuthenticatedRequest(router, "POST", "/api/chats/messages", user1Token, messageData)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "Send message between connected users")

		// Step 2: Get chat list for User1
		w = MakeAuthenticatedRequest(router, "GET", "/api/chats", user1Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Get chat list")

		var response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &response)
		chatsData := response["data"].([]interface{})

		assert.Greater(t, len(chatsData), 0, "Should have at least one chat")
		
		if len(chatsData) > 0 {
			firstChat := chatsData[0].(map[string]interface{})
			assert.Equal(t, float64(user2ID), firstChat["user_id"], "Chat should be with User2")
			assert.NotNil(t, firstChat["last_message"], "Should have last message")
		}

		// Step 3: Get messages for the chat
		chatID := models.GenerateChatID(user1ID, user2ID)
		w = MakeAuthenticatedRequest(router, "GET", fmt.Sprintf("/api/chats/%s/messages", chatID), user1Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Get chat messages")

		json.Unmarshal(w.Body.Bytes(), &response)
		data := response["data"].(map[string]interface{})
		messages := data["messages"].([]interface{})

		assert.Greater(t, len(messages), 0, "Should have messages in chat")
		
		if len(messages) > 0 {
			firstMessage := messages[0].(map[string]interface{})
			assert.Equal(t, "Hello User2, this is a test message!", firstMessage["content"])
			assert.Equal(t, float64(user1ID), firstMessage["sender_id"])
			assert.Equal(t, false, firstMessage["read"])
		}

		// Step 4: Check unread count for User2
		w = MakeAuthenticatedRequest(router, "GET", "/api/chats/unread-count", user2Token, nil)
		json.Unmarshal(w.Body.Bytes(), &response)
		data = response["data"].(map[string]interface{})
		unreadCount := data["unread_count"].(float64)

		assert.Greater(t, unreadCount, float64(0), "User2 should have unread messages")

		// Step 5: Mark message as read
		var message models.Message
		testDB.Where("chat_id = ? AND receiver_id = ?", chatID, user2ID).First(&message)

		w = MakeAuthenticatedRequest(router, "PUT", fmt.Sprintf("/api/chats/messages/%d/read", message.ID), user2Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Mark message as read")

		// Verify message is now read
		testDB.First(&message, message.ID)
		assert.True(t, message.Read, "Message should be marked as read")
	})

	t.Run("Chat Access Control", func(t *testing.T) {
		// User3 is not connected to User1, should not access chat
		chatID := models.GenerateChatID(user1ID, user2ID)
		
		w := MakeAuthenticatedRequest(router, "GET", fmt.Sprintf("/api/chats/%s/messages", chatID), user3Token, nil)
		AssertHTTPStatus(t, http.StatusNotFound, w.Code, "Non-connected user cannot access chat")

		// Try to send message to non-connected user
		messageData := map[string]interface{}{
			"receiver_id": user3ID,
			"content":     "This should fail",
		}

		w = MakeAuthenticatedRequest(router, "POST", "/api/chats/messages", user1Token, messageData)
		AssertHTTPStatus(t, http.StatusInternalServerError, w.Code, "Cannot send message to non-connected user")
	})
	
	// Clean up - close the hub
	close(hub.Broadcast)
	close(hub.Register)
	close(hub.Unregister)
}