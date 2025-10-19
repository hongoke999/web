package handlers

import (
	"matchme/backend/models"
	"matchme/backend/services"
	"matchme/backend/ws"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ChatHandler struct {
	db          *gorm.DB
	chatService *services.ChatService
	wsHandler   *WebSocketHandler
}

func NewChatHandler(db *gorm.DB, hub *ws.ChatHub) *ChatHandler {
	return &ChatHandler{
		db:          db,
		chatService: services.NewChatService(db),
		wsHandler:   NewWebSocketHandler(hub, db),
	}
}

type SendMessageRequest struct {
	ReceiverID uint   `json:"receiver_id" binding:"required"`
	Content    string `json:"content" binding:"required,min=1,max=1000"`
}

// GetChats returns list of all chats for the current user
func (h *ChatHandler) GetChats(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	chats, err := h.chatService.GetChatList(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get chats"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data":    chats,
	})
}

// GetChatMessages returns paginated messages for a specific chat
func (h *ChatHandler) GetChatMessages(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	chatID := c.Param("chat_id")

	// Validate user has access to this chat
	var message models.Message
	err := h.db.Where("chat_id = ? AND (sender_id = ? OR receiver_id = ?)", 
		chatID, userID, userID).
		First(&message).Error
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Chat not found"})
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

	messages, err := h.chatService.GetMessages(chatID, page, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get messages"})
		return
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

// SendMessage sends a new message
func (h *ChatHandler) SendMessage(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	var req SendMessageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	// Cannot send message to self
	if req.ReceiverID == userID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot send message to yourself"})
		return
	}

	message, err := h.chatService.SendMessage(userID, req.ReceiverID, req.Content)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to send message"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Operation successful",
		"data":    message,
	})
}

// MarkMessageAsRead marks a specific message as read
func (h *ChatHandler) MarkMessageAsRead(c *gin.Context) {
	h.wsHandler.MarkMessageAsReadRealtime(c)
}

// MarkChatAsRead marks all messages in a chat as read
func (h *ChatHandler) MarkChatAsRead(c *gin.Context) {
	userID := c.MustGet("userID").(uint)
	chatID := c.Param("chat_id")

	// Validate user has access to this chat
	var message models.Message
	err := h.db.Where("chat_id = ? AND (sender_id = ? OR receiver_id = ?)", 
		chatID, userID, userID).
		First(&message).Error
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Chat not found"})
		return
	}

	if err := h.chatService.MarkMessagesAsRead(chatID, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to mark messages as read"})
		return
	}

	// Send read receipts for all messages in this chat
	var unreadMessages []models.Message
	h.db.Where("chat_id = ? AND receiver_id = ? AND read = ?", chatID, userID, false).Find(&unreadMessages)
	
	for _, msg := range unreadMessages {
		readReceipt := &ws.WebSocketMessage{
			Type:   "read_receipt",
			ChatID: chatID,
			UserID: userID,
			Data: map[string]interface{}{
				"message_id": msg.ID,
				"chat_id":    chatID,
				"reader_id":  userID,
				"timestamp":  time.Now(),
			},
		}
		h.wsHandler.hub.BroadcastToUser(msg.SenderID, readReceipt)
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"message": "All messages marked as read",
		},
	})
}

// GetUnreadCount returns total unread messages count
func (h *ChatHandler) GetUnreadCount(c *gin.Context) {
	userID := c.MustGet("userID").(uint)

	count, err := h.chatService.GetUnreadCount(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get unread count"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Operation successful",
		"data": gin.H{
			"unread_count": count,
		},
	})
}

// SendTypingIndicator sends typing status
func (h *ChatHandler) SendTypingIndicator(c *gin.Context) {
	h.wsHandler.SendTypingIndicator(c)
}

// GetOnlineStatus checks if a user is online
func (h *ChatHandler) GetOnlineStatus(c *gin.Context) {
	h.wsHandler.GetOnlineStatus(c)
}