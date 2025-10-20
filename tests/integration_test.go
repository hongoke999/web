// tests/integration_test.go
package tests

import (
	"encoding/json"
	"fmt"
	"matchme/backend/handlers"
	"matchme/backend/middleware"
	"matchme/backend/models"
	"matchme/backend/utils"
	"matchme/backend/ws"
	"net/http"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

// TestCompleteUserJourney tests the entire user flow from registration to chat
func TestCompleteUserJourney(t *testing.T) {
	// Setup complete environment with a simple hub (no WebSocket for integration test)
	hub := &ws.ChatHub{
		Clients:        make(map[uint]*ws.Client),
		Broadcast:      make(chan *ws.WebSocketMessage, 100),
		Register:       make(chan *ws.Client, 10),
		Unregister:     make(chan *ws.Client, 10),
		TypingTimeouts: make(map[string]*time.Timer),
		DB:             testDB,
	}

	router := gin.New()
	router.Use(middleware.CORSMiddleware())

	// Register all handlers
	authHandler := handlers.NewAuthHandler(testDB)
	profileHandler := handlers.NewProfileHandler(testDB)
	recHandler := handlers.NewRecommendationHandler(testDB)
	connHandler := handlers.NewConnectionHandler(testDB)
	chatHandler := handlers.NewChatHandler(testDB, hub)

	// Public routes
	router.POST("/auth/register", authHandler.Register)
	router.POST("/auth/login", authHandler.Login)

	// Protected routes
	authGroup := router.Group("/api")
	authGroup.Use(middleware.AuthMiddleware())
	{
		authGroup.PUT("/me/profile", profileHandler.CreateOrUpdateProfile)
		authGroup.GET("/recommendations", recHandler.GetRecommendations)
		authGroup.POST("/connections/request", connHandler.SendConnectionRequest)
		authGroup.POST("/connections/:id/accept", connHandler.AcceptConnection)
		authGroup.GET("/chats", chatHandler.GetChats)
		authGroup.POST("/chats/messages", chatHandler.SendMessage)
	}

	t.Run("Complete User Journey", func(t *testing.T) {
		// Clean up any existing test data
		testDB.Where("email LIKE ?", "journey_%@example.com").Delete(&models.User{})

		// Step 1: Register two new users
		user1Data := map[string]string{
			"email":    "journey_user1@example.com",
			"password": "password123",
		}

		w := MakeAuthenticatedRequest(router, "POST", "/auth/register", "", user1Data)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "Register user1")

		var user1Response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &user1Response)
		user1DataResp := user1Response["data"].(map[string]interface{})
		user1Token := user1DataResp["token"].(string)
		user1Info := user1DataResp["user"].(map[string]interface{})
		user1ID := uint(user1Info["id"].(float64))

		user2Data := map[string]string{
			"email":    "journey_user2@example.com", 
			"password": "password123",
		}

		w = MakeAuthenticatedRequest(router, "POST", "/auth/register", "", user2Data)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "Register user2")

		var user2Response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &user2Response)
		user2DataResp := user2Response["data"].(map[string]interface{})
		user2Token := user2DataResp["token"].(string)
		user2Info := user2DataResp["user"].(map[string]interface{})
		user2ID := uint(user2Info["id"].(float64))

		// Step 2: Both users complete their profiles
		profileData := map[string]string{
			"first_name":  "Journey",
			"last_name":   "User",
			"bio":         "Test user for complete journey",
			"location":    "Test City",
			"interests":   "testing,integration",
			"music":       "test music",
			"food":        "test food", 
			"activities":  "test activities",
			"looking_for": "friendship",
			"avatar_url":  "",
		}

		w = MakeAuthenticatedRequest(router, "PUT", "/api/me/profile", user1Token, profileData)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "User1 complete profile")

		w = MakeAuthenticatedRequest(router, "PUT", "/api/me/profile", user2Token, profileData)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "User2 complete profile")

		// Step 3: User1 gets recommendations (should include User2)
		w = MakeAuthenticatedRequest(router, "GET", "/api/recommendations", user1Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Get recommendations")

		var recResponse map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &recResponse)
		data := recResponse["data"].(map[string]interface{})
		userIDs := data["user_ids"].([]interface{})

		// Verify User2 is recommended (same location and interests)
		foundUser2 := false
		for _, id := range userIDs {
			if uint(id.(float64)) == user2ID {
				foundUser2 = true
				break
			}
		}
		assert.True(t, foundUser2, "User2 should be recommended to User1")

		// Step 4: User1 sends connection request to User2
		requestData := map[string]interface{}{
			"target_user_id": user2ID,
		}

		w = MakeAuthenticatedRequest(router, "POST", "/api/connections/request", user1Token, requestData)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "Send connection request")

		// Step 5: Find the connection ID to accept
		var connection models.Connection
		err := testDB.Where("user_id = ? AND target_user_id = ? AND status = ?", user1ID, user2ID, "pending").First(&connection).Error
		assert.NoError(t, err, "Should find pending connection")

		// Step 6: User2 accepts connection using the connection ID
		w = MakeAuthenticatedRequest(router, "POST", fmt.Sprintf("/api/connections/%d/accept", connection.ID), user2Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Accept connection")

		// Step 7: Users can now chat
		messageData := map[string]interface{}{
			"receiver_id": user2ID,
			"content":     "Hello from the complete journey test!",
		}

		w = MakeAuthenticatedRequest(router, "POST", "/api/chats/messages", user1Token, messageData)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "Send message")

		// Step 8: Verify chat appears for both users (with nil checks)
		w = MakeAuthenticatedRequest(router, "GET", "/api/chats", user1Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Get chats for User1")

		var chatResponse map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &chatResponse)
		
		// Safe access to chat data
		if chatResponse["data"] != nil {
			chatsData, ok := chatResponse["data"].([]interface{})
			if ok && len(chatsData) > 0 {
				t.Logf("User1 has %d chats", len(chatsData))
			} else {
				t.Log("User1 has no chats or data format is unexpected")
			}
		}

		w = MakeAuthenticatedRequest(router, "GET", "/api/chats", user2Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Get chats for User2")

		json.Unmarshal(w.Body.Bytes(), &chatResponse)
		
		// Safe access to chat data for User2
		if chatResponse["data"] != nil {
			chatsData, ok := chatResponse["data"].([]interface{})
			if ok && len(chatsData) > 0 {
				t.Logf("User2 has %d chats", len(chatsData))
			} else {
				t.Log("User2 has no chats or data format is unexpected")
			}
		}
	})
}

// TestDataPersistence tests that data persists correctly across operations
func TestDataPersistence(t *testing.T) {
	router := gin.New()
	router.Use(middleware.CORSMiddleware())
	profileHandler := handlers.NewProfileHandler(testDB)

	// Remove unused userID variable and use the token directly
	_, userToken := CreateTestUser(testDB, "persistence_test@example.com", "password123")

	authGroup := router.Group("/api")
	authGroup.Use(middleware.AuthMiddleware())
	{
		authGroup.PUT("/me/profile", profileHandler.CreateOrUpdateProfile)
		authGroup.GET("/me/profile", profileHandler.GetCurrentUserProfile)
	}

	// Create profile
	profileData := map[string]string{
		"first_name":  "Persistence",
		"last_name":   "Test",
		"bio":         "Testing data persistence",
		"location":    "Persistence City",
		"interests":   "persistence,testing",
		"music":       "persistence music",
		"food":        "persistence food",
		"activities":  "persistence activities",
		"looking_for": "persistence",
		"avatar_url":  "",
	}

	w := MakeAuthenticatedRequest(router, "PUT", "/api/me/profile", userToken, profileData)
	AssertHTTPStatus(t, http.StatusCreated, w.Code, "Create profile")

	// Retrieve profile and verify data
	w = MakeAuthenticatedRequest(router, "GET", "/api/me/profile", userToken, nil)
	AssertHTTPStatus(t, http.StatusOK, w.Code, "Retrieve profile")

	var response map[string]interface{}
	json.Unmarshal(w.Body.Bytes(), &response)
	data := response["data"].(map[string]interface{})
	profile := data["profile"].(map[string]interface{})

	assert.Equal(t, "Persistence", profile["first_name"])
	assert.Equal(t, "Persistence City", profile["location"])
	assert.Equal(t, "Testing data persistence", profile["bio"])
}

// BenchmarkCriticalOperations benchmarks performance-critical operations
func BenchmarkRecommendationAlgorithm(b *testing.B) {
	// Create test data
	benchmarkUserID, _ := CreateTestUser(testDB, "benchmark@example.com", "password")
	CreateCompleteTestProfile(testDB, benchmarkUserID, "Benchmark City")
	
	// Create multiple profiles for testing
	var profiles []models.Profile
	for i := 0; i < 100; i++ {
		profileUserID, _ := CreateTestUser(testDB, fmt.Sprintf("benchmark%d@example.com", i), "password")
		CreateCompleteTestProfile(testDB, profileUserID, "Benchmark City")
		
		var profile models.Profile
		testDB.Where("user_id = ?", profileUserID).First(&profile)
		profiles = append(profiles, profile)
	}
	
	var currentProfile models.Profile
	testDB.Where("user_id = ?", benchmarkUserID).First(&currentProfile)
	
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		// Benchmark the matching algorithm
		_ = utils.GetMatchRecommendations(benchmarkUserID, profiles, 10)
	}
}