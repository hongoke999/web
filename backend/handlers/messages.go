package handlers

import (
	"matchme/backend/models"
	"matchme/database"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// SendMessageRequest represents the request to send a message
type SendMessageRequest struct {
	ReceiverID uint   `json:"receiver_id" binding:"required"`
	Content    string `json:"content" binding:"required"`
}

// SendMessage handles sending a message between connected users
func SendMessage(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	var req SendMessageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Prevent self-messaging
	if currentUserID == req.ReceiverID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot send message to yourself"})
		return
	}

	// Check if receiver exists
	var receiver models.User
	if err := database.DB.First(&receiver, req.ReceiverID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Receiver user not found"})
		return
	}

	// Check if users are connected (both directions)
	var connection models.Connection
	err := database.DB.Where("((user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)) AND status = ?",
		currentUserID, req.ReceiverID, req.ReceiverID, currentUserID, "accepted").
		First(&connection).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusForbidden, gin.H{"error": "You must be connected with this user to send messages"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to check connection"})
		return
	}

	// Validate message content
	message := models.Message{
		SenderID:   currentUserID,
		ReceiverID: req.ReceiverID,
		Content:    req.Content,
		Read:       false,
	}

	if err := message.Validate(); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Create message
	if err := database.DB.Create(&message).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to send message"})
		return
	}

	c.JSON(http.StatusCreated, message)
}

// GetMessages retrieves messages between the current user and another user
func GetMessages(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	otherUserIDStr := c.Param("userId")
	otherUserID, err := strconv.ParseUint(otherUserIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if users are connected
	var connection models.Connection
	err = database.DB.Where("((user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)) AND status = ?",
		currentUserID, uint(otherUserID), uint(otherUserID), currentUserID, "accepted").
		First(&connection).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusForbidden, gin.H{"error": "You must be connected with this user to view messages"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to check connection"})
		return
	}

	// Get pagination parameters
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 50
	}
	offset := (page - 1) * limit

	// Get messages between the two users
	var messages []models.Message
	var total int64

	query := database.DB.Where("((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))",
		currentUserID, uint(otherUserID), uint(otherUserID), currentUserID)

	// Count total
	if err := query.Model(&models.Message{}).Count(&total).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count messages"})
		return
	}

	// Get messages (most recent first)
	if err := query.Order("created_at DESC").Limit(limit).Offset(offset).Find(&messages).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve messages"})
		return
	}

	// Reverse to show oldest first
	for i, j := 0, len(messages)-1; i < j; i, j = i+1, j-1 {
		messages[i], messages[j] = messages[j], messages[i]
	}

	c.JSON(http.StatusOK, gin.H{
		"messages": messages,
		"total":    total,
		"page":     page,
		"limit":    limit,
	})
}

// ChatListResponse represents a chat in the chat list
type ChatListResponse struct {
	UserID      uint      `json:"user_id"`
	OtherUserID uint      `json:"other_user_id"`
	LastMessageID *uint   `json:"last_message_id,omitempty"`
	LastMessageAt *string `json:"last_message_at,omitempty"`
	UnreadCount uint      `json:"unread_count"`
}

// GetChats returns a list of chats for the current user
func GetChats(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	// Get all accepted connections
	var connections []models.Connection
	if err := database.DB.Where("(user_id = ? OR target_user_id = ?) AND status = ?",
		currentUserID, currentUserID, "accepted").Find(&connections).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get connections"})
		return
	}

	// Build chat list
	var chatList []ChatListResponse

	for _, conn := range connections {
		otherUserID := conn.TargetUserID
		if conn.TargetUserID == currentUserID {
			otherUserID = conn.UserID
		}

		// Get the last message between these users
		var lastMessage models.Message
		err := database.DB.Where("((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))",
			currentUserID, otherUserID, otherUserID, currentUserID).
			Order("created_at DESC").
			First(&lastMessage).Error

		chat := ChatListResponse{
			UserID:      currentUserID,
			OtherUserID: otherUserID,
			UnreadCount: 0,
		}

		if err == nil {
			lastMessageID := lastMessage.ID
			chat.LastMessageID = &lastMessageID
			lastMessageAt := lastMessage.CreatedAt.Format(time.RFC3339)
			chat.LastMessageAt = &lastMessageAt

			// Count unread messages (messages sent to current user that are unread)
			var unreadCount int64
			database.DB.Model(&models.Message{}).
				Where("sender_id = ? AND receiver_id = ? AND read = ?",
					otherUserID, currentUserID, false).
				Count(&unreadCount)
			chat.UnreadCount = uint(unreadCount)
		}

		chatList = append(chatList, chat)
	}

	c.JSON(http.StatusOK, chatList)
}

// MarkAsRead marks a message as read
func MarkAsRead(c *gin.Context) {
	userID, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	currentUserID := userID.(uint)

	messageIDStr := c.Param("id")
	messageID, err := strconv.ParseUint(messageIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid message ID"})
		return
	}

	// Get message
	var message models.Message
	if err := database.DB.First(&message, messageID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, gin.H{"error": "Message not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve message"})
		return
	}

	// Verify the message belongs to the current user (as receiver)
	if message.ReceiverID != currentUserID {
		c.JSON(http.StatusForbidden, gin.H{"error": "You can only mark your own received messages as read"})
		return
	}

	// Mark as read
	now := time.Now()
	if err := database.DB.Model(&message).Updates(map[string]interface{}{
		"read":    true,
		"read_at": now,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to mark message as read"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Message marked as read"})
}

