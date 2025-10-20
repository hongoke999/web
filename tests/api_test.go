package tests

import (
	"bytes"
	"encoding/json"
	"fmt"
	"matchme/backend/models"
	"matchme/backend/routes"
	"matchme/database"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"gorm.io/gorm"
)

var (
	router *gin.Engine
	db     *gorm.DB
)

func setup() {
	// Initialize test database (use SQLite for tests)
	var err error
	db, err = database.InitSQLite()
	if err != nil {
		panic("Failed to connect to test database: " + err.Error())
	}

	// Run migrations first to ensure ALL tables exist
	err = database.RunMigrations(db)
	if err != nil {
		panic("Failed to run migrations: " + err.Error())
	}

	// Clear all tables in correct order to avoid foreign key constraints
	// Now ALL tables should exist including typing_status
	tables := []string{"messages", "typing_status", "connections", "profiles", "users"}
	for _, table := range tables {
		if err := db.Exec("DELETE FROM " + table).Error; err != nil {
			// This should not happen now since migrations ran
			fmt.Printf("Warning: Could not clear table %s: %v\n", table, err)
		}
	}

	// Reset auto-increment counters (SQLite specific)
	db.Exec("DELETE FROM sqlite_sequence")

	// Verify the database is clean
	var userCount int64
	db.Model(&models.User{}).Count(&userCount)
	if userCount > 0 {
		panic("Database not properly cleaned - users still exist")
	}

	var profileCount int64
	db.Model(&models.Profile{}).Count(&profileCount)
	if profileCount > 0 {
		panic("Database not properly cleaned - profiles still exist")
	}

	// Setup router
	gin.SetMode(gin.TestMode)
	router = gin.Default()
	routes.SetupRoutes(router, db, nil)
}

func teardown() {
	// Clean up test database
	if db != nil {
		sqlDB, _ := db.DB()
		if sqlDB != nil {
			sqlDB.Close()
		}
	}
}

func TestMain(m *testing.M) {
	setup()
	defer teardown()
	m.Run()
}

func TestHealthEndpoint(t *testing.T) {
	req, _ := http.NewRequest("GET", "/health", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	
	var response map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &response)
	assert.NoError(t, err)
	
	assert.Equal(t, "ok", response["status"])
	assert.Equal(t, "development", response["environment"])
}

func TestRegisterEndpoint(t *testing.T) {
	email := fmt.Sprintf("test%d@example.com", time.Now().UnixNano())
	registerData := map[string]string{
		"email":    email,
		"password": "password123",
	}
	jsonData, _ := json.Marshal(registerData)

	req, _ := http.NewRequest("POST", "/auth/register", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	// Print the response for debugging
	fmt.Printf("Status: %d\n", w.Code)
	fmt.Printf("Response: %s\n", w.Body.String())

	assert.Equal(t, http.StatusCreated, w.Code)
	
	var response map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &response)
	assert.NoError(t, err)
	
	assert.Equal(t, "Operation successful", response["message"])
	
	data := response["data"].(map[string]interface{})
	assert.Contains(t, data, "token")
	assert.Contains(t, data, "user")
}

func TestLoginEndpoint(t *testing.T) {
	// First register a user
	registerData := map[string]string{
		"email":    "login@example.com",
		"password": "password123",
	}
	jsonData, _ := json.Marshal(registerData)

	req, _ := http.NewRequest("POST", "/auth/register", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	router.ServeHTTP(httptest.NewRecorder(), req)

	// Now test login
	loginData := map[string]string{
		"email":    "login@example.com",
		"password": "password123",
	}
	jsonData, _ = json.Marshal(loginData)

	req, _ = http.NewRequest("POST", "/auth/login", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	
	var response map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &response)
	assert.NoError(t, err)
	
	assert.Equal(t, "Operation successful", response["message"])
	
	data := response["data"].(map[string]interface{})
	assert.Contains(t, data, "token")
	assert.Contains(t, data, "user")
}

func TestProtectedEndpointWithoutAuth(t *testing.T) {
	req, _ := http.NewRequest("GET", "/api/protected", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
}

func TestDatabaseInfoEndpoint(t *testing.T) {
	req, _ := http.NewRequest("GET", "/dev/db-info", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	
	var response map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &response)
	assert.NoError(t, err)
	
	assert.Equal(t, "Operation successful", response["message"])
	
	data := response["data"].(map[string]interface{})
	
	// Check if it's either sqlite or postgresql (both are valid for tests)
	databaseType := data["database_type"].(string)
	assert.True(t, databaseType == "sqlite" || databaseType == "postgresql", 
		"Database type should be either sqlite or postgresql, got: %s", databaseType)
	assert.Equal(t, "development", data["environment"])
}

func TestUserRegistrationValidation(t *testing.T) {
	// Test invalid email
	invalidEmailData := map[string]string{
		"email":    "invalid-email",
		"password": "password123",
	}
	jsonData, _ := json.Marshal(invalidEmailData)

	req, _ := http.NewRequest("POST", "/auth/register", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

// TestProfileCreation tests profile creation with authentication
func TestProfileCreation(t *testing.T) {
	// Register and login to get token
	email := fmt.Sprintf("profiletest%d@example.com", time.Now().UnixNano())
	registerData := map[string]string{
		"email":    email,
		"password": "password123",
	}
	jsonData, _ := json.Marshal(registerData)

	req, _ := http.NewRequest("POST", "/auth/register", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusCreated, w.Code)

	var registerResponse map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &registerResponse)
	assert.NoError(t, err)

	data := registerResponse["data"].(map[string]interface{})
	token := data["token"].(string)

	// Create profile with all required fields and enough data points
	profileData := map[string]interface{}{
		"first_name":  "Test",
		"last_name":   "User", 
		"bio":         "Test bio description with enough content to be valid",
		"location":    "Test City",
		"interests":   "reading,hiking,music", // Simple string instead of JSON
		"music":       "Rock, Jazz, Classical",
		"food":        "Italian, Mexican, Asian",
		"activities":  "Hiking, Reading, Swimming",
		"looking_for": "friendship, dating", // Simple string
		"avatar_url":  "https://example.com/avatar.jpg",
	}
	jsonData, _ = json.Marshal(profileData)

	req, _ = http.NewRequest("PUT", "/api/me/profile", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)

	// Debug output
	t.Logf("Profile Creation Status: %d", w.Code)
	if w.Code != http.StatusCreated {
		t.Logf("Profile Creation Error Response: %s", w.Body.String())
	}

	assert.Equal(t, http.StatusCreated, w.Code)
	
	if w.Code == http.StatusCreated {
		var profileResponse map[string]interface{}
		err = json.Unmarshal(w.Body.Bytes(), &profileResponse)
		assert.NoError(t, err)
		assert.Equal(t, "Operation successful", profileResponse["message"])
	}
}

// TestChatEndpoints tests the new chat functionality
func TestChatEndpoints(t *testing.T) {
	// Register two users with unique emails
	user1Email := fmt.Sprintf("chat_user1_%d@example.com", time.Now().UnixNano())
	user1Data := map[string]string{
		"email":    user1Email,
		"password": "password123",
	}
	jsonData, _ := json.Marshal(user1Data)

	req, _ := http.NewRequest("POST", "/auth/register", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	t.Logf("User1 Registration Status: %d", w.Code)
	if w.Code != http.StatusCreated {
		t.Logf("User1 Registration Response: %s", w.Body.String())
	}
	assert.Equal(t, http.StatusCreated, w.Code)

	var user1Response map[string]interface{}
	json.Unmarshal(w.Body.Bytes(), &user1Response)
	user1DataResp := user1Response["data"].(map[string]interface{})
	user1Token := user1DataResp["token"].(string)
	user1ID := uint(user1DataResp["user"].(map[string]interface{})["id"].(float64))

	user2Email := fmt.Sprintf("chat_user2_%d@example.com", time.Now().UnixNano())
	user2Data := map[string]string{
		"email":    user2Email,
		"password": "password123",
	}
	jsonData, _ = json.Marshal(user2Data)

	req, _ = http.NewRequest("POST", "/auth/register", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)

	t.Logf("User2 Registration Status: %d", w.Code)
	if w.Code != http.StatusCreated {
		t.Logf("User2 Registration Response: %s", w.Body.String())
	}
	assert.Equal(t, http.StatusCreated, w.Code)

	var user2Response map[string]interface{}
	json.Unmarshal(w.Body.Bytes(), &user2Response)
	user2DataResp := user2Response["data"].(map[string]interface{})
	user2Token := user2DataResp["token"].(string)
	user2ID := uint(user2DataResp["user"].(map[string]interface{})["id"].(float64))

	// Create profiles for both users
	profileData := map[string]interface{}{
		"first_name":  "Chat",
		"last_name":   "User",
		"bio":         "Test user for chat",
		"location":    "Test City",
		"interests":   "chatting,socializing",
		"music":       "Test Music",
		"food":        "Test Food",
		"activities":  "Testing,Chatting",
		"looking_for": "friendship",
	}
	jsonData, _ = json.Marshal(profileData)

	// Create profile for user1
	req, _ = http.NewRequest("PUT", "/api/me/profile", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+user1Token)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("User1 Profile Status: %d", w.Code)
	assert.Equal(t, http.StatusCreated, w.Code)

	// Create profile for user2
	req, _ = http.NewRequest("PUT", "/api/me/profile", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+user2Token)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("User2 Profile Status: %d", w.Code)
	assert.Equal(t, http.StatusCreated, w.Code)

	// User1 sends connection request to User2
	connData := map[string]interface{}{"target_user_id": user2ID}
	jsonData, _ = json.Marshal(connData)

	req, _ = http.NewRequest("POST", "/api/connections/request", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+user1Token)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Connection Request Status: %d", w.Code)
	assert.Equal(t, http.StatusCreated, w.Code)

	// Extract connection ID from response
	var connResponse map[string]interface{}
	json.Unmarshal(w.Body.Bytes(), &connResponse)
	connDataResp := connResponse["data"].(map[string]interface{})
	connection := connDataResp["connection"].(map[string]interface{})
	connectionID := uint(connection["id"].(float64))

	// User2 accepts connection
	req, _ = http.NewRequest("POST", fmt.Sprintf("/api/connections/%d/accept", connectionID), nil)
	req.Header.Set("Authorization", "Bearer "+user2Token)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Connection Accept Status: %d", w.Code)
	assert.Equal(t, http.StatusOK, w.Code)

	// Test sending a message from user1 to user2
	messageData := map[string]interface{}{
		"receiver_id": user2ID,
		"content":     "Hello from user1!",
	}
	jsonData, _ = json.Marshal(messageData)

	req, _ = http.NewRequest("POST", "/api/chats/messages", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+user1Token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Send Message Status: %d", w.Code)
	assert.Equal(t, http.StatusCreated, w.Code)

	// Test sending a message from user2 to user1
	messageData2 := map[string]interface{}{
		"receiver_id": user1ID,
		"content":     "Hello back from user2!",
	}
	jsonData, _ = json.Marshal(messageData2)

	req, _ = http.NewRequest("POST", "/api/chats/messages", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+user2Token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Send Message 2 Status: %d", w.Code)
	assert.Equal(t, http.StatusCreated, w.Code)

	// Test getting chats for user1
	req, _ = http.NewRequest("GET", "/api/chats", nil)
	req.Header.Set("Authorization", "Bearer "+user1Token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Get Chats User1 Status: %d", w.Code)
	assert.Equal(t, http.StatusOK, w.Code)

	// Verify chats response
	var chatsResponse map[string]interface{}
	json.Unmarshal(w.Body.Bytes(), &chatsResponse)
	chatsData := chatsResponse["data"].([]interface{})
	assert.Greater(t, len(chatsData), 0, "User1 should have at least one chat")

	// Test getting chats for user2
	req, _ = http.NewRequest("GET", "/api/chats", nil)
	req.Header.Set("Authorization", "Bearer "+user2Token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Get Chats User2 Status: %d", w.Code)
	assert.Equal(t, http.StatusOK, w.Code)

	// Test getting unread count for user1
	req, _ = http.NewRequest("GET", "/api/chats/unread-count", nil)
	req.Header.Set("Authorization", "Bearer "+user1Token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Unread Count User1 Status: %d", w.Code)
	assert.Equal(t, http.StatusOK, w.Code)

	// Test getting unread count for user2
	req, _ = http.NewRequest("GET", "/api/chats/unread-count", nil)
	req.Header.Set("Authorization", "Bearer "+user2Token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Unread Count User2 Status: %d", w.Code)
	assert.Equal(t, http.StatusOK, w.Code)

	// Get chat ID
	chatID := models.GenerateChatID(user1ID, user2ID)

	// Test getting messages for the chat (as user1)
	req, _ = http.NewRequest("GET", fmt.Sprintf("/api/chats/%s/messages?page=1&limit=50", chatID), nil)
	req.Header.Set("Authorization", "Bearer "+user1Token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Get Messages User1 Status: %d", w.Code)
	assert.Equal(t, http.StatusOK, w.Code)

	// Test getting messages for the chat (as user2)
	req, _ = http.NewRequest("GET", fmt.Sprintf("/api/chats/%s/messages?page=1&limit=50", chatID), nil)
	req.Header.Set("Authorization", "Bearer "+user2Token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	t.Logf("Get Messages User2 Status: %d", w.Code)
	assert.Equal(t, http.StatusOK, w.Code)
}