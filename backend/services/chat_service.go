package services

import (
	"matchme/backend/models"
	"time"

	"gorm.io/gorm"
)

type ChatService struct {
	db *gorm.DB
}

func NewChatService(db *gorm.DB) *ChatService {
	return &ChatService{db: db}
}

type ChatResponse struct {
	ChatID      string          `json:"chat_id"`
	UserID      uint            `json:"user_id"`
	FirstName   string          `json:"first_name"`
	LastName    string          `json:"last_name"`
	AvatarURL   string          `json:"avatar_url"`
	LastMessage *models.Message `json:"last_message,omitempty"`
	UnreadCount int             `json:"unread_count"`
}

// GetChatList returns all chats for a user with the most recent first
func (s *ChatService) GetChatList(userID uint) ([]ChatResponse, error) {
	var chats []ChatResponse

	// Get all unique chat IDs where the user is involved
	var chatIDs []string
	err := s.db.Model(&models.Message{}).
		Distinct("chat_id").
		Where("sender_id = ? OR receiver_id = ?", userID, userID).
		Pluck("chat_id", &chatIDs).Error
	if err != nil {
		return nil, err
	}

	for _, chatID := range chatIDs {
		// Get the other user in the chat
		var otherUserID uint
		var message models.Message
		
		// Find a message in this chat to determine the other user
		err := s.db.Where("chat_id = ? AND (sender_id = ? OR receiver_id = ?)", 
			chatID, userID, userID).
			Order("timestamp DESC").
			First(&message).Error
		if err != nil {
			continue
		}

		// Determine the other user ID
		if message.SenderID == userID {
			otherUserID = message.ReceiverID
		} else {
			otherUserID = message.SenderID
		}

		// Get user profile
		var profile models.Profile
		err = s.db.Where("user_id = ?", otherUserID).First(&profile).Error
		if err != nil {
			continue
		}

		// Get last message
		var lastMessage models.Message
		err = s.db.Where("chat_id = ?", chatID).
			Order("timestamp DESC").
			First(&lastMessage).Error
		if err != nil {
			continue
		}

		// Get unread count
		var unreadCount int64
		err = s.db.Model(&models.Message{}).
			Where("chat_id = ? AND receiver_id = ? AND read = ?", 
				chatID, userID, false).
			Count(&unreadCount).Error
		if err != nil {
			unreadCount = 0
		}

		chat := ChatResponse{
			ChatID:      chatID,
			UserID:      otherUserID,
			FirstName:   profile.FirstName,
			LastName:    profile.LastName,
			AvatarURL:   profile.AvatarURL,
			LastMessage: &lastMessage,
			UnreadCount: int(unreadCount),
		}

		chats = append(chats, chat)
	}

	// Sort by last message timestamp (most recent first)
	for i := 0; i < len(chats)-1; i++ {
		for j := i + 1; j < len(chats); j++ {
			if chats[i].LastMessage.Timestamp.Before(chats[j].LastMessage.Timestamp) {
				chats[i], chats[j] = chats[j], chats[i]
			}
		}
	}

	return chats, nil
}

// GetMessages returns paginated messages for a chat
func (s *ChatService) GetMessages(chatID string, page, limit int) ([]models.Message, error) {
	var messages []models.Message

	offset := (page - 1) * limit

	err := s.db.Where("chat_id = ?", chatID).
		Order("timestamp DESC").
		Offset(offset).
		Limit(limit).
		Find(&messages).Error

	if err != nil {
		return nil, err
	}

	// Reverse to get chronological order
	for i, j := 0, len(messages)-1; i < j; i, j = i+1, j-1 {
		messages[i], messages[j] = messages[j], messages[i]
	}

	return messages, nil
}

// SendMessage sends a new message and returns it
func (s *ChatService) SendMessage(senderID, receiverID uint, content string) (*models.Message, error) {
	// Validate connection exists
	var connection models.Connection
	err := s.db.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)",
		senderID, receiverID, receiverID, senderID).
		Where("status = ?", "accepted").
		First(&connection).Error
	if err != nil {
		return nil, err
	}

	// Create message
	chatID := models.GenerateChatID(senderID, receiverID)
	message := models.Message{
		ChatID:      chatID,
		SenderID:    senderID,
		ReceiverID:  receiverID,
		Content:     content,
		MessageType: "text",
		Timestamp:   time.Now(),
		Read:        false,
	}

	err = s.db.Create(&message).Error
	if err != nil {
		return nil, err
	}

	return &message, nil
}

// MarkMessagesAsRead marks all messages in a chat as read for a user
func (s *ChatService) MarkMessagesAsRead(chatID string, userID uint) error {
	return s.db.Model(&models.Message{}).
		Where("chat_id = ? AND receiver_id = ? AND read = ?", chatID, userID, false).
		Updates(map[string]interface{}{
			"read":    true,
			"read_at": time.Now(),
		}).Error
}

// GetUnreadCount returns total unread messages count for a user
func (s *ChatService) GetUnreadCount(userID uint) (int, error) {
	var count int64
	err := s.db.Model(&models.Message{}).
		Where("receiver_id = ? AND read = ?", userID, false).
		Count(&count).Error

	return int(count), err
}