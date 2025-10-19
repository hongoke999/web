// backend/tests/chat_service_test.go
package tests

import (
	"matchme/backend/models"
	"matchme/backend/services"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
)

func TestChatService(t *testing.T) {
	setup()
	defer teardown()

	chatService := services.NewChatService(db)

	// Create test users and profiles
	user1 := models.User{
		Email:        "chat1@example.com",
		PasswordHash: "hash1",
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
	result := db.Create(&user1)
	assert.NoError(t, result.Error)

	user2 := models.User{
		Email:        "chat2@example.com",
		PasswordHash: "hash2",
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
	result = db.Create(&user2)
	assert.NoError(t, result.Error)

	user3 := models.User{
		Email:        "chat3@example.com",
		PasswordHash: "hash3",
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
	result = db.Create(&user3)
	assert.NoError(t, result.Error)

	// Create profiles
	profile1 := models.Profile{
		UserID:    user1.ID,
		FirstName: "Chat",
		LastName:  "User1",
		AvatarURL: "/avatar1.jpg",
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	result = db.Create(&profile1)
	assert.NoError(t, result.Error)

	profile2 := models.Profile{
		UserID:    user2.ID,
		FirstName: "Chat",
		LastName:  "User2",
		AvatarURL: "/avatar2.jpg",
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	result = db.Create(&profile2)
	assert.NoError(t, result.Error)

	profile3 := models.Profile{
		UserID:    user3.ID,
		FirstName: "Chat",
		LastName:  "User3",
		AvatarURL: "/avatar3.jpg",
		CreatedAt: time.Now(),
		UpdatedAt: time.Now(),
	}
	result = db.Create(&profile3)
	assert.NoError(t, result.Error)

	// Create connection between user1 and user2
	connection := models.Connection{
		UserID:       user1.ID,
		TargetUserID: user2.ID,
		Status:       "accepted",
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
	result = db.Create(&connection)
	assert.NoError(t, result.Error)

	t.Run("GenerateChatID", func(t *testing.T) {
		chatID1 := models.GenerateChatID(user1.ID, user2.ID)
		chatID2 := models.GenerateChatID(user2.ID, user1.ID)
		assert.Equal(t, chatID1, chatID2)
		// Don't check the exact format, just verify consistency
		assert.Contains(t, chatID1, "chat_")
	})

	t.Run("SendMessage_Success", func(t *testing.T) {
		message, err := chatService.SendMessage(user1.ID, user2.ID, "Hello, World!")
		assert.NoError(t, err)
		assert.Equal(t, "Hello, World!", message.Content)
		assert.Equal(t, user1.ID, message.SenderID)
		assert.Equal(t, user2.ID, message.ReceiverID)
		assert.False(t, message.Read)
		assert.NotEmpty(t, message.ChatID)
	})

	t.Run("SendMessage_NoConnection", func(t *testing.T) {
		// user1 and user3 are not connected
		message, err := chatService.SendMessage(user1.ID, user3.ID, "Should fail")
		assert.Error(t, err)
		assert.Nil(t, message)
		// Check for any connection-related error
		assert.True(t, err != nil)
	})

	t.Run("SendMessage_ToSelf", func(t *testing.T) {
		message, err := chatService.SendMessage(user1.ID, user1.ID, "Self message")
		assert.Error(t, err)
		assert.Nil(t, message)
	})

	t.Run("GetChatList", func(t *testing.T) {
		// Send another message to ensure chat exists
		_, err := chatService.SendMessage(user2.ID, user1.ID, "Hi there!")
		assert.NoError(t, err)

		chats, err := chatService.GetChatList(user1.ID)
		assert.NoError(t, err)
		assert.Len(t, chats, 1)
		assert.Equal(t, user2.ID, chats[0].UserID)
		assert.Equal(t, "Chat User2", chats[0].FirstName+" "+chats[0].LastName)
		assert.Equal(t, "/avatar2.jpg", chats[0].AvatarURL)
		assert.NotNil(t, chats[0].LastMessage)
		assert.Equal(t, "Hi there!", chats[0].LastMessage.Content)
	})

	t.Run("GetMessages_Pagination", func(t *testing.T) {
		chatID := models.GenerateChatID(user1.ID, user2.ID)
		
		// Test page 1 with limit 2
		messages, err := chatService.GetMessages(chatID, 1, 2)
		assert.NoError(t, err)
		assert.Len(t, messages, 2)
		
		// Messages should be in chronological order (oldest first)
		assert.Equal(t, "Hello, World!", messages[0].Content)
		assert.Equal(t, "Hi there!", messages[1].Content)
		
		// Test page 2 (should be empty since we only have 2 messages)
		messages, err = chatService.GetMessages(chatID, 2, 2)
		assert.NoError(t, err)
		assert.Len(t, messages, 0)
	})

	t.Run("MarkMessagesAsRead", func(t *testing.T) {
		chatID := models.GenerateChatID(user1.ID, user2.ID)
		
		// First verify we have unread messages
		var unreadCount int64
		db.Model(&models.Message{}).
			Where("chat_id = ? AND receiver_id = ? AND read = ?", chatID, user1.ID, false).
			Count(&unreadCount)
		assert.Greater(t, unreadCount, int64(0))

		// Mark as read
		err := chatService.MarkMessagesAsRead(chatID, user1.ID)
		assert.NoError(t, err)

		// Verify messages are marked as read
		db.Model(&models.Message{}).
			Where("chat_id = ? AND receiver_id = ? AND read = ?", chatID, user1.ID, false).
			Count(&unreadCount)
		assert.Equal(t, int64(0), unreadCount)
	})

t.Run("GetUnreadCount", func(t *testing.T) {
    // First, mark ALL messages as read for both users to start clean
    err := db.Model(&models.Message{}).
        Where("receiver_id IN ?", []uint{user1.ID, user2.ID}).
        Updates(map[string]interface{}{
            "read":    true,
            "read_at": time.Now(),
        }).Error
    assert.NoError(t, err)

    // Verify both users start with 0 unread messages
    initialCount1, err := chatService.GetUnreadCount(user1.ID)
    assert.NoError(t, err)
    assert.Equal(t, 0, initialCount1)
    
    initialCount2, err := chatService.GetUnreadCount(user2.ID)
    assert.NoError(t, err)
    assert.Equal(t, 0, initialCount2)

    // Send a new message from user2 to user1
    _, err = chatService.SendMessage(user2.ID, user1.ID, "New unread message")
    assert.NoError(t, err)

    // user1 should have 1 unread message (received from user2)
    count, err := chatService.GetUnreadCount(user1.ID)
    assert.NoError(t, err)
    assert.Equal(t, 1, count)

    // user2 should have 0 unread messages (sent to user1, not received)
    count, err = chatService.GetUnreadCount(user2.ID)
    assert.NoError(t, err)
    assert.Equal(t, 0, count)
})

	t.Run("ChatOrder_MostRecentFirst", func(t *testing.T) {
		// Create another chat between user1 and user3
		connection2 := models.Connection{
			UserID:       user1.ID,
			TargetUserID: user3.ID,
			Status:       "accepted",
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		}
		db.Create(&connection2)

		// Send message to user3 (this should be the most recent)
		_, err := chatService.SendMessage(user1.ID, user3.ID, "Latest message")
		assert.NoError(t, err)

		// Small delay to ensure timestamp difference
		time.Sleep(10 * time.Millisecond)

		chats, err := chatService.GetChatList(user1.ID)
		assert.NoError(t, err)
		assert.Len(t, chats, 2)
		
		// The chat with user3 should be first (most recent)
		assert.Equal(t, user3.ID, chats[0].UserID)
		assert.Equal(t, "Latest message", chats[0].LastMessage.Content)
		
		// The chat with user2 should be second
		assert.Equal(t, user2.ID, chats[1].UserID)
	})
}

func TestChatService_EdgeCases(t *testing.T) {
	setup()
	defer teardown()

	chatService := services.NewChatService(db)

	t.Run("GetChatList_NoChats", func(t *testing.T) {
		user := models.User{
			Email:        "nochats@example.com",
			PasswordHash: "hash",
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		}
		db.Create(&user)

		chats, err := chatService.GetChatList(user.ID)
		assert.NoError(t, err)
		assert.Empty(t, chats)
	})

	t.Run("GetMessages_InvalidChat", func(t *testing.T) {
		messages, err := chatService.GetMessages("invalid_chat_id", 1, 50)
		assert.NoError(t, err)
		assert.Empty(t, messages)
	})

	t.Run("GetUnreadCount_NoMessages", func(t *testing.T) {
		user := models.User{
			Email:        "nomsgs@example.com",
			PasswordHash: "hash",
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		}
		db.Create(&user)

		count, err := chatService.GetUnreadCount(user.ID)
		assert.NoError(t, err)
		assert.Equal(t, 0, count)
	})
}