package handlers

import (
	"matchme/backend/models"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ChatHandler struct {
	db *gorm.DB
}

func NewChatHandler(db *gorm.DB) *ChatHandler {
	return &ChatHandler{
		db: db,
	}
}

type SendMessageRequest struct {
	ReceiverID uint   `json:"receiver_id" binding:"required"`
	Content    string `json:"content" binding:"required,min=1,max=1000"`
}

type ChatResponse struct {
	ChatID      string          `json:"chat_id"`
	UserID      uint            `json:"user_id"`
	UserName    string          `json:"user_name"`
	AvatarURL   string          `json:"avatar_url"`
	LastMessage *models.Message `json:"last_message,omitempty"`
	UnreadCount int             `json:"unread_count"`
}

// SendMessage sends a new message to another user
func (h *ChatHandler) SendMessage(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var req SendMessageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	// Validate: cannot send message to self
	if req.ReceiverID == userID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot send message to yourself"})
		return
	}

	// Check if users are connected
	var connection models.Connection
	err := h.db.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
		userID, req.ReceiverID, req.ReceiverID, userID).
		Where("status = ?", "accepted").
		First(&connection).Error

	if err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": "You can only message connected users"})
		return
	}

	// Generate chat ID
	chatID := generateChatID(userID, req.ReceiverID)

	// Create message
	message := models.Message{
		ChatID:      chatID,
		SenderID:    userID,
		ReceiverID:  req.ReceiverID,
		Content:     req.Content,
		MessageType: "text",
		Timestamp:   time.Now(),
		Read:        false,
		ReadAt:      time.Time{},
	}

	if err := h.db.Create(&message).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to send message"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message":      "Message sent successfully",
			"chat_id":      chatID,
			"message_data": message,
		},
	})
}

// GetChats returns list of chats for the current user
func (h *ChatHandler) GetChats(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	// Get all unique chat IDs where the user is involved
	var chatIDs []string
	h.db.Model(&models.Message{}).
		Where("sender_id = ? OR receiver_id = ?", userID, userID).
		Distinct("chat_id").
		Pluck("chat_id", &chatIDs)

	chats := make([]ChatResponse, 0)

	for _, chatID := range chatIDs {
		// Get the other user in the chat
		var otherUserID uint
		h.db.Raw(`
			SELECT CASE 
				WHEN sender_id = ? THEN receiver_id 
				ELSE sender_id 
			END as other_user
			FROM messages 
			WHERE chat_id = ? AND (sender_id = ? OR receiver_id = ?)
			LIMIT 1
		`, userID, chatID, userID, userID).Scan(&otherUserID)

		// Get user profile
		var profile models.Profile
		if err := h.db.Where("user_id = ?", otherUserID).First(&profile).Error; err != nil {
			continue // Skip if profile not found
		}

		// Get last message
		var lastMessage models.Message
		h.db.Where("chat_id = ?", chatID).
			Order("timestamp DESC").
			First(&lastMessage)

		// Get unread count
		var unreadCount int64
		h.db.Model(&models.Message{}).
			Where("chat_id = ? AND receiver_id = ? AND read = ?", chatID, userID, false).
			Count(&unreadCount)

		chat := ChatResponse{
			ChatID:      chatID,
			UserID:      otherUserID,
			UserName:    profile.FirstName + " " + profile.LastName,
			AvatarURL:   profile.AvatarURL,
			LastMessage: &lastMessage,
			UnreadCount: int(unreadCount),
		}

		chats = append(chats, chat)
	}

	// Sort chats by last message timestamp (most recent first)
	for i := 0; i < len(chats)-1; i++ {
		for j := i + 1; j < len(chats); j++ {
			if chats[i].LastMessage.Timestamp.Before(chats[j].LastMessage.Timestamp) {
				chats[i], chats[j] = chats[j], chats[i]
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"chats": chats,
		},
	})
}

// GetMessages returns paginated messages for a specific chat
func (h *ChatHandler) GetMessages(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	chatID := c.Param("chat_id")

	// Verify user has access to this chat
	var messageCount int64
	h.db.Model(&models.Message{}).
		Where("chat_id = ? AND (sender_id = ? OR receiver_id = ?)", chatID, userID, userID).
		Count(&messageCount)

	if messageCount == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Chat not found"})
		return
	}

	// Pagination parameters
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	offset := (page - 1) * limit

	var messages []models.Message
	if err := h.db.Where("chat_id = ?", chatID).
		Order("timestamp DESC").
		Limit(limit).
		Offset(offset).
		Find(&messages).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get messages"})
		return
	}

	// Mark messages as read if they are received by current user
	if len(messages) > 0 {
		var messageIDs []uint
		for _, msg := range messages {
			if msg.ReceiverID == userID && !msg.Read {
				messageIDs = append(messageIDs, msg.ID)
			}
		}

		if len(messageIDs) > 0 {
			h.db.Model(&models.Message{}).
				Where("id IN ?", messageIDs).
				Updates(map[string]interface{}{
					"read":    true,
					"read_at": time.Now(),
				})
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"messages": messages,
			"page":     page,
			"limit":    limit,
			"has_more": len(messages) == limit,
		},
	})
}

// MarkMessagesAsRead marks all messages in a chat as read for the current user
func (h *ChatHandler) MarkMessagesAsRead(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	chatID := c.Param("chat_id")

	// Verify user has access to this chat
	if !h.verifyChatAccess(chatID, userID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Chat not found"})
		return
	}

	// Mark all unread messages as read
	result := h.db.Model(&models.Message{}).
		Where("chat_id = ? AND receiver_id = ? AND read = ?", chatID, userID, false).
		Updates(map[string]interface{}{
			"read":    true,
			"read_at": time.Now(),
		})

	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to mark messages as read"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message":     "Messages marked as read",
			"read_count":  result.RowsAffected,
			"marked_read": true,
		},
	})
}

// GetUnreadCount returns total unread messages count for the user
func (h *ChatHandler) GetUnreadCount(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var unreadCount int64
	h.db.Model(&models.Message{}).
		Where("receiver_id = ? AND read = ?", userID, false).
		Count(&unreadCount)

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"unread_count": unreadCount,
		},
	})
}

// Helper function to verify chat access
func (h *ChatHandler) verifyChatAccess(chatID string, userID uint) bool {
	var count int64
	h.db.Model(&models.Message{}).
		Where("chat_id = ? AND (sender_id = ? OR receiver_id = ?)", chatID, userID, userID).
		Count(&count)
	return count > 0
}

// Helper function to generate consistent chat ID
func generateChatID(userID1, userID2 uint) string {
	if userID1 < userID2 {
		return strconv.FormatUint(uint64(userID1), 10) + "_" + strconv.FormatUint(uint64(userID2), 10)
	}
	return strconv.FormatUint(uint64(userID2), 10) + "_" + strconv.FormatUint(uint64(userID1), 10)
}