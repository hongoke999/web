// tests/setup_test.go
package tests

import (
	"bytes"
	"encoding/json"
	"fmt"
	"matchme/backend/models"
	"matchme/backend/utils"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
)

var (
	testDB     *gorm.DB
	testRouter *gin.Engine
)

// TestMain sets up the test environment
func TestMain(m *testing.M) {
	setupTestEnvironment()
	code := m.Run()
	teardownTestEnvironment()
	os.Exit(code)
}

// setupTestEnvironment initializes test database and router
func setupTestEnvironment() {
	// Set test environment variables
	os.Setenv("ENVIRONMENT", "test")
	os.Setenv("JWT_SECRET", "test-secret-key-for-testing-only")

	// Use in-memory SQLite for testing
	var err error
	testDB, err = gorm.Open(sqlite.Open("file::memory:?cache=shared"), &gorm.Config{})
	if err != nil {
		panic("Failed to connect to test database: " + err.Error())
	}

	// Run migrations
	testDB.AutoMigrate(
		&models.User{},
		&models.Profile{},
		&models.Connection{},
		&models.Message{},
		&models.TypingStatus{},
	)

	// Setup Gin in test mode
	gin.SetMode(gin.TestMode)
	
	// Note: Router setup would be done in individual test files
	// since different tests need different handler configurations
}

func teardownTestEnvironment() {
	if testDB != nil {
		sqlDB, _ := testDB.DB()
		sqlDB.Close()
	}
}

// CreateTestUser helper function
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

// CreateCompleteTestProfile helper function
func CreateCompleteTestProfile(db *gorm.DB, userID uint, location string) {
	profile := models.Profile{
		UserID:     userID,
		FirstName:  "Test",
		LastName:   "User",
		Bio:        "I'm a test user for automated testing",
		Location:   location,
		Interests:  "hiking,reading,programming",
		Music:      "rock,jazz",
		Food:       "italian,asian",
		Activities: "running,swimming",
		LookingFor: "friendship",
		AvatarURL:  "/uploads/avatar.jpg",
		CreatedAt:  time.Now(),
		UpdatedAt:  time.Now(),
	}
	db.Create(&profile)
}

// CreateTestConnection helper function
func CreateTestConnection(db *gorm.DB, user1ID, user2ID uint, status string) {
	connection := models.Connection{
		UserID:       user1ID,
		TargetUserID: user2ID,
		Status:       status,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
	db.Create(&connection)
}

// CreateTestMessage helper function
func CreateTestMessage(db *gorm.DB, senderID, receiverID uint, content string) {
	chatID := models.GenerateChatID(senderID, receiverID)
	message := models.Message{
		ChatID:     chatID,
		SenderID:   senderID,
		ReceiverID: receiverID,
		Content:    content,
		Timestamp:  time.Now(),
		Read:       false,
	}
	db.Create(&message)
}

// AssertHTTPStatus custom assertion
func AssertHTTPStatus(t *testing.T, expected int, actual int, message string) {
	assert.Equal(t, expected, actual, "%s: expected status %d, got %d", message, expected, actual)
}

// MakeAuthenticatedRequest helper
func MakeAuthenticatedRequest(router *gin.Engine, method, path, token string, body interface{}) *httptest.ResponseRecorder {
	var reqBody []byte
	if body != nil {
		reqBody, _ = json.Marshal(body)
	}

	req, _ := http.NewRequest(method, path, bytes.NewBuffer(reqBody))
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	return w
}

// Add to setup_test.go

// SafeGetChats safely retrieves chats with error handling
func SafeGetChats(router *gin.Engine, token string) ([]interface{}, error) {
	w := MakeAuthenticatedRequest(router, "GET", "/api/chats", token, nil)
	if w.Code != http.StatusOK {
		return nil, fmt.Errorf("failed to get chats: status %d", w.Code)
	}

	var response map[string]interface{}
	json.Unmarshal(w.Body.Bytes(), &response)
	
	if response["data"] == nil {
		return []interface{}{}, nil
	}
	
	chats, ok := response["data"].([]interface{})
	if !ok {
		return []interface{}{}, nil
	}
	
	return chats, nil
}

// WaitForConnection waits for a connection to be established
func WaitForConnection(db *gorm.DB, user1ID, user2ID uint, timeout time.Duration) error {
	start := time.Now()
	for time.Since(start) < timeout {
		var connection models.Connection
		err := db.Where("(user_id = ? AND target_user_id = ?) OR (user_id = ? AND target_user_id = ?)", 
			user1ID, user2ID, user2ID, user1ID).
			Where("status = ?", "accepted").
			First(&connection).Error
		if err == nil {
			return nil
		}
		time.Sleep(100 * time.Millisecond)
	}
	return fmt.Errorf("connection not established within timeout")
}