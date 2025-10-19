// backend/tests/chat_test.go
package tests

import (
	"matchme/backend/handlers"
	"matchme/backend/models"
	"testing"

	"github.com/stretchr/testify/assert"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

func TestChatIDGeneration(t *testing.T) {
	chatID := models.GenerateChatID(1, 2)
	assert.Equal(t, "chat_1_2", chatID) // Updated to match new format

	chatID2 := models.GenerateChatID(2, 1)
	assert.Equal(t, "chat_1_2", chatID2) // Should be the same regardless of order

	chatID3 := models.GenerateChatID(100, 50)
	assert.Equal(t, "chat_50_100", chatID3) // Updated to match new format
}

func TestChatHandlerCreation(t *testing.T) {
	db, _ := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	handler := handlers.NewChatHandler(db, nil)
	assert.NotNil(t, handler)
}

func TestMessageModel(t *testing.T) {
	// Setup test database
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	assert.NoError(t, err)

	// Run migrations
	err = db.AutoMigrate(&models.Message{})
	assert.NoError(t, err)

	// Test creating a message
	message := models.Message{
		ChatID:      "chat_1_2", // Updated to match new format
		SenderID:    1,
		ReceiverID:  2,
		Content:     "Hello, world!",
		MessageType: "text",
	}

	result := db.Create(&message)
	assert.NoError(t, result.Error)
	assert.NotZero(t, message.ID)
}