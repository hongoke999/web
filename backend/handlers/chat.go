package handlers

import (
	"matchme/backend/models"
	"matchme/backend/websocket"
	"matchme/database"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SendMessageRequest struct {
	ReceiverID uint   `json:"receiver_id" binding:"required"`
	Content    string `json:"content" binding:"required,min=1,max=5000"`
}

type MessageResponse struct {
	ID         uint      `json:"id"`
	SenderID   uint      `json:"sender_id"`
	ReceiverID uint      `json:"receiver_id"`
	Content    string    `json:"content"`
	Read       bool      `json:"read"`
	ReadAt     *string   `json:"read_at,omitempty"`
	CreatedAt  string    `json:"created_at"`
	UpdatedAt  string    `json:"updated_at"`
}

type ConversationResponse struct {
	OtherUserID    uint   `json:"other_user_id"`
	OtherUserName  string `json:"other_user_name"`
	OtherUserAvatar string `json:"other_user_avatar"`
	LastMessage    string `json:"last_message"`
	LastMessageAt  string `json:"last_message_at"`
	UnreadCount    int    `json:"unread_count"`
	IsOnline       bool   `json:"is_online"`
}

type TypingRequest struct {
	ReceiverID uint `json:"receiver_id" binding:"required"`
	IsTyping   bool `json:"is_typing"`
}

// SendMessage sends a message between connected users
func SendMessage(c *gin.Context) {
	userID, _ := c.Get("userID")
	senderID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(senderID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to send messages"})
		return
	}

	var req SendMessageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
		return
	}

	// Sanitize content
	req.Content = strings.TrimSpace(req.Content)

	// Validate message content
	if len(req.Content) == 0 || len(req.Content) > 5000 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Message must be between 1 and 5000 characters"})
		return
	}

	// Check if receiver has completed profile
	if !hasCompletedProfile(req.ReceiverID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"}) // Consistent 404
		return
	}

	// Check if users are connected (must be accepted connection)
	if !areUsersConnected(senderID, req.ReceiverID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Can only message connected users"})
		return
	}

	// Create message
	message := models.Message{
		SenderID:   senderID,
		ReceiverID: req.ReceiverID,
		Content:    req.Content,
		Read:       false,
	}

	if err := database.DB.Create(&message).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to send message"})
		return
	}

	// Update chat metadata
	updateChatMetadata(senderID, req.ReceiverID, message.ID)

	// Prepare response
	var readAt *string
	if message.ReadAt != nil {
		readAtStr := message.ReadAt.Format(time.RFC3339)
		readAt = &readAtStr
	}

	response := MessageResponse{
		ID:         message.ID,
		SenderID:   message.SenderID,
		ReceiverID: message.ReceiverID,
		Content:    message.Content,
		Read:       message.Read,
		ReadAt:     readAt,
		CreatedAt:  message.CreatedAt.Format(time.RFC3339),
		UpdatedAt:  message.UpdatedAt.Format(time.RFC3339),
	}

	// Broadcast via WebSocket
	websocket.BroadcastMessage(senderID, req.ReceiverID, response)

	c.JSON(http.StatusCreated, response)
}

// GetMessages returns paginated message history between two users
func GetMessages(c *gin.Context) {
	userID, _ := c.Get("userID")
	currentUserID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to view messages"})
		return
	}

	otherUserIDStr := c.Param("userID")
	otherUserID, err := strconv.ParseUint(otherUserIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if other user has completed profile
	if !hasCompletedProfile(uint(otherUserID)) {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"}) // Consistent 404
		return
	}

	// Check connection (must be accepted connection)
	if !areUsersConnected(currentUserID, uint(otherUserID)) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not connected to this user"})
		return
	}

	// Pagination
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	
	// Validate pagination parameters
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 50
	}
	
	offset := (page - 1) * limit

	var messages []models.Message
	if err := database.DB.
		Where("(sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)",
			currentUserID, otherUserID, otherUserID, currentUserID).
		Order("created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&messages).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get messages"})
		return
	}

	// Mark messages as read when user views them
	if err := database.DB.Model(&models.Message{}).
		Where("receiver_id = ? AND sender_id = ? AND read = ?", currentUserID, otherUserID, false).
		Updates(map[string]interface{}{
			"read":    true,
			"read_at": time.Now(),
		}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to mark messages as read"})
		return
	}

	// Prepare response
	response := make([]MessageResponse, len(messages))
	for i, msg := range messages {
		var readAt *string
		if msg.ReadAt != nil {
			readAtStr := msg.ReadAt.Format(time.RFC3339)
			readAt = &readAtStr
		}

		response[i] = MessageResponse{
			ID:         msg.ID,
			SenderID:   msg.SenderID,
			ReceiverID: msg.ReceiverID,
			Content:    msg.Content,
			Read:       msg.Read,
			ReadAt:     readAt,
			CreatedAt:  msg.CreatedAt.Format(time.RFC3339),
			UpdatedAt:  msg.UpdatedAt.Format(time.RFC3339),
		}
	}

	c.JSON(http.StatusOK, response)
}

// GetConversations returns list of all conversations for the current user
func GetConversations(c *gin.Context) {
	userID, _ := c.Get("userID")
	currentUserID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to view conversations"})
		return
	}

	// ✅ FIXED: PostgreSQL compatible approach using GORM instead of complex raw SQL
	type ConversationData struct {
		OtherUserID   uint      `json:"other_user_id"`
		LastMessage   string    `json:"last_message"`
		LastMessageAt time.Time `json:"last_message_at"`
		UnreadCount   int       `json:"unread_count"`
	}

	var conversations []ConversationData

	// Get all messages involving the current user, ordered by creation date
	var messages []models.Message
	if err := database.DB.
		Where("sender_id = ? OR receiver_id = ?", currentUserID, currentUserID).
		Order("created_at DESC").
		Find(&messages).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get messages"})
		return
	}

	// Process in memory to avoid complex PostgreSQL-specific SQL
	conversationMap := make(map[uint]*ConversationData)
	
	for _, msg := range messages {
		// Determine the other user in the conversation
		var otherUserID uint
		if msg.SenderID == currentUserID {
			otherUserID = msg.ReceiverID
		} else {
			otherUserID = msg.SenderID
		}

		// Initialize conversation if it doesn't exist
		if _, exists := conversationMap[otherUserID]; !exists {
			conversationMap[otherUserID] = &ConversationData{
				OtherUserID:   otherUserID,
				LastMessage:   msg.Content,
				LastMessageAt: msg.CreatedAt,
				UnreadCount:   0,
			}
		}

		conv := conversationMap[otherUserID]
		
		// Update last message if this one is newer
		if msg.CreatedAt.After(conv.LastMessageAt) {
			conv.LastMessage = msg.Content
			conv.LastMessageAt = msg.CreatedAt
		}

		// Count unread messages (messages from others to current user that are unread)
		if msg.ReceiverID == currentUserID && msg.SenderID == otherUserID && !msg.Read {
			conv.UnreadCount++
		}
	}

	// Convert map to slice
	for _, conv := range conversationMap {
		conversations = append(conversations, *conv)
	}

	// Get online users
	onlineUsers := websocket.GetOnlineUsers()
	onlineMap := make(map[uint]bool)
	for _, userID := range onlineUsers {
		onlineMap[userID] = true
	}

	// Enrich with user profile data
	response := make([]ConversationResponse, len(conversations))
	for i, conv := range conversations {
		// Get user profile for name and avatar
		var profile models.Profile
		if err := database.DB.Where("user_id = ?", conv.OtherUserID).First(&profile).Error; err != nil {
			continue // Skip if profile not found
		}

		response[i] = ConversationResponse{
			OtherUserID:    conv.OtherUserID,
			OtherUserName:  profile.FirstName + " " + profile.LastName,
			OtherUserAvatar: profile.AvatarURL,
			LastMessage:    conv.LastMessage,
			LastMessageAt:  conv.LastMessageAt.Format(time.RFC3339),
			UnreadCount:    conv.UnreadCount,
			IsOnline:       onlineMap[conv.OtherUserID],
		}
	}

	c.JSON(http.StatusOK, response)
}

// HandleTyping handles typing indicators
func HandleTyping(c *gin.Context) {
	userID, _ := c.Get("userID")
	senderID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(senderID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to use chat features"})
		return
	}

	var req TypingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid input data"})
		return
	}

	// Check if receiver has completed profile
	if !hasCompletedProfile(req.ReceiverID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"}) // Consistent 404
		return
	}

	// Check if users are connected (must be accepted connection)
	if !areUsersConnected(senderID, req.ReceiverID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not connected to this user"})
		return
	}

	// Broadcast typing indicator
	websocket.BroadcastTyping(senderID, req.ReceiverID, req.IsTyping)

	c.JSON(http.StatusOK, gin.H{"message": "Typing indicator sent"})
}

// MarkMessagesAsRead marks all messages from a user as read
func MarkMessagesAsRead(c *gin.Context) {
	userID, _ := c.Get("userID")
	currentUserID := userID.(uint)

	// Check if user has completed profile - ENFORCE PROFILE REQUIREMENT
	if !hasCompletedProfile(currentUserID) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Complete your profile to use chat features"})
		return
	}

	otherUserIDStr := c.Param("userID")
	otherUserID, err := strconv.ParseUint(otherUserIDStr, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Check if other user has completed profile
	if !hasCompletedProfile(uint(otherUserID)) {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"}) // Consistent 404
		return
	}

	// Check if users are connected
	if !areUsersConnected(currentUserID, uint(otherUserID)) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not connected to this user"})
		return
	}

	if err := database.DB.Model(&models.Message{}).
		Where("receiver_id = ? AND sender_id = ? AND read = ?", currentUserID, otherUserID, false).
		Updates(map[string]interface{}{
			"read":    true,
			"read_at": time.Now(),
		}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to mark messages as read"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Messages marked as read"})
}

// Helper function to update chat metadata
func updateChatMetadata(userID1, userID2 uint, lastMessageID uint) {
	now := time.Now()
	
	// Update or create chat records for both users
	chat1 := models.Chat{
		UserID:        userID1,
		OtherUserID:   userID2,
		LastMessageID: &lastMessageID,
		LastMessageAt: &now,
	}

	chat2 := models.Chat{
		UserID:        userID2,
		OtherUserID:   userID1,
		LastMessageID: &lastMessageID,
		LastMessageAt: &now,
	}

	// Update unread count for the receiver
	database.DB.Model(&models.Chat{}).
		Where("user_id = ? AND other_user_id = ?", userID2, userID1).
		UpdateColumn("unread_count", gorm.Expr("unread_count + 1"))

	// Save chat records
	database.DB.Save(&chat1)
	database.DB.Save(&chat2)
}