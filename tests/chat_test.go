package tests

import (
	"bytes"
	"encoding/json"
	"fmt"
	"matchme/backend/handlers"
	"matchme/backend/models"
	"matchme/backend/services"
	"matchme/backend/utils"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

// ==================== Test Helpers ====================

// SetupTestDatabase creates an in-memory SQLite database for testing
func SetupTestDatabase() *gorm.DB {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		panic("failed to connect test database")
	}

	// Migrate tables
	db.AutoMigrate(&models.User{}, &models.Profile{}, &models.Connection{}, &models.Message{}, &models.TypingStatus{})
	return db
}

// CreateTestUser creates a test user and returns the user ID and token
func CreateTestUser(db *gorm.DB, email, password string) (uint, string) {
	passwordHash, _ := utils.HashPassword(password)
	user := models.User{
		Email:        email,
		PasswordHash: passwordHash,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
	db.Create(&user)

	token, _ := utils.GenerateJWT(user.ID, user.Email)
	return user.ID, token
}

// CreateTestConnection creates a connection between two users
func CreateTestConnection(db *gorm.DB, user1ID, user2ID uint, status string) {
	db.Create(&models.Connection{
		UserID:       user1ID,
		TargetUserID: user2ID,
		Status:       status,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	})
}

// AssertHTTPStatus is a helper to assert HTTP status codes
func AssertHTTPStatus(t *testing.T, expected int, actual int, message string) {
	assert.Equal(t, expected, actual, "%s: expected status %d, got %d", message, expected, actual)
}

// ==================== Chat Handler Tests ====================

// TestMessageSending tests sending messages between users
func TestMessageSending(t *testing.T) {
	db := SetupTestDatabase()
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	// Create test users
	user1ID, _ := CreateTestUser(db, "test1@example.com", "password")
	user2ID, _ := CreateTestUser(db, "test2@example.com", "password")

	// Create profiles
	db.Create(&models.Profile{UserID: user1ID, FirstName: "User1", LastName: "Test"})
	db.Create(&models.Profile{UserID: user2ID, FirstName: "User2", LastName: "Test"})

	// Create connection between users
	CreateTestConnection(db, user1ID, user2ID, "accepted")

	// Setup router - use nil hub for testing (the handler should handle nil gracefully)
	router := gin.Default()
	chatHandler := handlers.NewChatHandler(db, nil)
	
	// Add auth middleware for testing
	router.Use(func(c *gin.Context) {
		c.Set("userID", user1ID)
	})

	router.POST("/chats/messages", chatHandler.SendMessage)

	// Test sending message
	messageReq := handlers.SendMessageRequest{
		ReceiverID: user2ID,
		Content:    "Hello, test message!",
	}

	body, _ := json.Marshal(messageReq)
	req, _ := http.NewRequest("POST", "/chats/messages", bytes.NewBuffer(body))
	req.Header.Set("Content-Type", "application/json")
	
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusCreated, w.Code)
	
	var response map[string]interface{}
	json.Unmarshal(w.Body.Bytes(), &response)
	
	assert.Equal(t, "Operation successful", response["message"])
	assert.NotNil(t, response["data"])
}

// TestMessagePagination tests paginated message retrieval
func TestMessagePagination(t *testing.T) {
	db := SetupTestDatabase()
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	// Create test users and connection
	user1ID, _ := CreateTestUser(db, "test1@example.com", "password")
	user2ID, _ := CreateTestUser(db, "test2@example.com", "password")

	// Create connection
	CreateTestConnection(db, user1ID, user2ID, "accepted")

	// Create test messages
	chatID := models.GenerateChatID(user1ID, user2ID)
	for i := 0; i < 15; i++ {
		db.Create(&models.Message{
			ChatID:     chatID,
			SenderID:   user1ID,
			ReceiverID: user2ID,
			Content:    fmt.Sprintf("Test message %d", i),
			Timestamp:  time.Now().Add(time.Duration(i) * time.Minute),
		})
	}

	// Setup router
	router := gin.Default()
	chatHandler := handlers.NewChatHandler(db, nil)
	
	router.Use(func(c *gin.Context) {
		c.Set("userID", user1ID)
	})

	router.GET("/chats/:chat_id/messages", chatHandler.GetChatMessages)

	// Test pagination
	req, _ := http.NewRequest("GET", "/chats/"+chatID+"/messages?page=1&limit=10", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	
	var response map[string]interface{}
	json.Unmarshal(w.Body.Bytes(), &response)
	
	assert.Equal(t, "Operation successful", response["message"])
	assert.NotNil(t, response["data"])
}

// TestChatAccessControl tests chat access permissions
func TestChatAccessControl(t *testing.T) {
	db := SetupTestDatabase()
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	// Create test users
	user1ID, _ := CreateTestUser(db, "user1@example.com", "password")
	user2ID, _ := CreateTestUser(db, "user2@example.com", "password")
	user3ID, _ := CreateTestUser(db, "user3@example.com", "password") // Not connected

	// Create connection only between user1 and user2
	CreateTestConnection(db, user1ID, user2ID, "accepted")

	// Setup router
	router := gin.Default()
	chatHandler := handlers.NewChatHandler(db, nil)
	
	router.Use(func(c *gin.Context) {
		c.Set("userID", user1ID)
	})

	router.GET("/chats/:chat_id/messages", chatHandler.GetChatMessages)

	// Try to access chat with user3 (should fail)
	chatID := models.GenerateChatID(user1ID, user3ID)
	req, _ := http.NewRequest("GET", "/chats/"+chatID+"/messages", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusNotFound, w.Code)
}

// TestReadReceipts tests message read receipt functionality
func TestReadReceipts(t *testing.T) {
	db := SetupTestDatabase()
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	// Create test users and connection
	user1ID, _ := CreateTestUser(db, "sender@example.com", "password")
	user2ID, _ := CreateTestUser(db, "receiver@example.com", "password")

	CreateTestConnection(db, user1ID, user2ID, "accepted")

	// Create unread message
	message := models.Message{
		ChatID:     models.GenerateChatID(user1ID, user2ID),
		SenderID:   user1ID,
		ReceiverID: user2ID,
		Content:    "Test message",
		Timestamp:  time.Now(),
		Read:       false,
	}
	db.Create(&message)

	// Setup router with nil hub (handler should handle this gracefully)
	router := gin.Default()
	chatHandler := handlers.NewChatHandler(db, nil)
	
	router.Use(func(c *gin.Context) {
		c.Set("userID", user2ID) // Receiver marking as read
	})

	router.PUT("/chats/messages/:id/read", chatHandler.MarkMessageAsRead)

	// Mark message as read
	req, _ := http.NewRequest("PUT", fmt.Sprintf("/chats/messages/%d/read", message.ID), nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)

	// Verify message was marked as read
	var updatedMessage models.Message
	db.First(&updatedMessage, message.ID)
	assert.True(t, updatedMessage.Read)
}

// TestUnreadCount tests unread message counting
func TestUnreadCount(t *testing.T) {
	db := SetupTestDatabase()
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	// Create test users and connection
	user1ID, _ := CreateTestUser(db, "user1@example.com", "password")
	user2ID, _ := CreateTestUser(db, "user2@example.com", "password")

	CreateTestConnection(db, user1ID, user2ID, "accepted")

	chatID := models.GenerateChatID(user1ID, user2ID)

	// Create mix of read and unread messages
	db.Create(&models.Message{
		ChatID:     chatID,
		SenderID:   user1ID,
		ReceiverID: user2ID,
		Content:    "Unread message 1",
		Timestamp:  time.Now(),
		Read:       false,
	})

	db.Create(&models.Message{
		ChatID:     chatID,
		SenderID:   user1ID,
		ReceiverID: user2ID,
		Content:    "Unread message 2",
		Timestamp:  time.Now(),
		Read:       false,
	})

	db.Create(&models.Message{
		ChatID:     chatID,
		SenderID:   user1ID,
		ReceiverID: user2ID,
		Content:    "Read message",
		Timestamp:  time.Now(),
		Read:       true,
	})

	// Setup router
	router := gin.Default()
	chatHandler := handlers.NewChatHandler(db, nil)
	
	router.Use(func(c *gin.Context) {
		c.Set("userID", user2ID)
	})

	router.GET("/chats/unread-count", chatHandler.GetUnreadCount)

	// Get unread count
	req, _ := http.NewRequest("GET", "/chats/unread-count", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	
	var response map[string]interface{}
	json.Unmarshal(w.Body.Bytes(), &response)
	
	data := response["data"].(map[string]interface{})
	assert.Equal(t, float64(2), data["unread_count"]) // Should have 2 unread messages
}

// ==================== Chat Service Tests ====================

// TestMessageSendingSimple tests sending messages without WebSocket dependencies
func TestMessageSendingSimple(t *testing.T) {
	db := SetupTestDatabase()
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	// Create test users
	user1ID, _ := CreateTestUser(db, "test1@example.com", "password")
	user2ID, _ := CreateTestUser(db, "test2@example.com", "password")

	// Create connection between users
	CreateTestConnection(db, user1ID, user2ID, "accepted")

	// Use the service directly to test core functionality
	chatService := services.NewChatService(db)

	// Test sending message via service
	message, err := chatService.SendMessage(user1ID, user2ID, "Hello, test message!")
	assert.NoError(t, err)
	assert.NotNil(t, message)
	assert.Equal(t, "Hello, test message!", message.Content)
	assert.Equal(t, user1ID, message.SenderID)
	assert.Equal(t, user2ID, message.ReceiverID)
}

// TestMessagePaginationSimple tests paginated message retrieval using service
func TestMessagePaginationSimple(t *testing.T) {
	db := SetupTestDatabase()
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	// Create test users and connection
	user1ID, _ := CreateTestUser(db, "test1@example.com", "password")
	user2ID, _ := CreateTestUser(db, "test2@example.com", "password")

	// Create connection
	CreateTestConnection(db, user1ID, user2ID, "accepted")

	chatService := services.NewChatService(db)

	// Create test messages
	for i := 0; i < 15; i++ {
		_, err := chatService.SendMessage(user1ID, user2ID, fmt.Sprintf("Test message %d", i))
		assert.NoError(t, err)
	}

	// Get messages using service
	chatID := models.GenerateChatID(user1ID, user2ID)
	messages, err := chatService.GetMessages(chatID, 1, 10)
	assert.NoError(t, err)
	assert.Len(t, messages, 10)
}

// TestReadReceiptsSimple tests message read receipt functionality using service
func TestReadReceiptsSimple(t *testing.T) {
	db := SetupTestDatabase()
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	// Create test users and connection
	user1ID, _ := CreateTestUser(db, "sender@example.com", "password")
	user2ID, _ := CreateTestUser(db, "receiver@example.com", "password")

	CreateTestConnection(db, user1ID, user2ID, "accepted")

	chatService := services.NewChatService(db)

	// Send a message
	message, err := chatService.SendMessage(user1ID, user2ID, "Test message")
	assert.NoError(t, err)
	assert.False(t, message.Read) // Should be unread initially

	// Mark as read using service
	chatID := models.GenerateChatID(user1ID, user2ID)
	err = chatService.MarkMessagesAsRead(chatID, user2ID)
	assert.NoError(t, err)

	// Verify message was marked as read
	var updatedMessage models.Message
	db.First(&updatedMessage, message.ID)
	assert.True(t, updatedMessage.Read)
}

// TestUnreadCountSimple tests unread message counting using service
func TestUnreadCountSimple(t *testing.T) {
	db := SetupTestDatabase()
	defer func() {
		sqlDB, _ := db.DB()
		sqlDB.Close()
	}()

	// Create test users and connection
	user1ID, _ := CreateTestUser(db, "user1@example.com", "password")
	user2ID, _ := CreateTestUser(db, "user2@example.com", "password")

	CreateTestConnection(db, user1ID, user2ID, "accepted")

	chatService := services.NewChatService(db)

	// Create mix of read and unread messages
	chatService.SendMessage(user1ID, user2ID, "Unread message 1")
	chatService.SendMessage(user1ID, user2ID, "Unread message 2")
	readMessage, _ := chatService.SendMessage(user1ID, user2ID, "Read message")

	// Mark one message as read
	var messageToRead models.Message
	db.First(&messageToRead, readMessage.ID)
	messageToRead.Read = true
	db.Save(&messageToRead)

	// Get unread count using service
	count, err := chatService.GetUnreadCount(user2ID)
	assert.NoError(t, err)
	assert.Equal(t, 2, count) // Should have 2 unread messages
}