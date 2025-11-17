package test

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"matchme/backend/internal/models"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/joho/godotenv"
	_ "github.com/lib/pq"
)

var (
	testDB      *sql.DB
	authTokens  = make(map[string]string)
	testUserIDs = make(map[string]string)
	baseURL     string
)

func TestMain(m *testing.M) {
	// Load .env file from the backend directory
	err := godotenv.Load("../.env")
	if err != nil {
		log.Println("No .env file found in backend directory, using system environment variables")
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	baseURL = fmt.Sprintf("http://localhost:%s", port)
	
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL environment variable is required")
	}

	log.Printf("Using database: %s", dbURL)
	log.Printf("Using base URL: %s", baseURL)

	testDB, err = sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	// Test the connection
	err = testDB.Ping()
	if err != nil {
		log.Fatalf("Failed to ping database: %v", err)
	}
	log.Println("✅ Successfully connected to database")

	// Cleanup before tests
	cleanupTestData()
	
	code := m.Run()
	
	// Cleanup after tests
	cleanupTestData()
	
	if testDB != nil {
		testDB.Close()
	}
	
	os.Exit(code)
}

// Helper functions
func cleanupTestData() {
	if testDB == nil {
		return
	}
	
	// Use a transaction for better cleanup
	tx, err := testDB.Begin()
	if err != nil {
		log.Printf("Error starting transaction for cleanup: %v", err)
		return
	}
	defer tx.Rollback() // Safe to call even if committed
	
	// Clear all test data in correct order due to foreign key constraints
	queries := []string{
		"DELETE FROM dismissals WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com%')",
		"DELETE FROM messages WHERE sender_id IN (SELECT id FROM users WHERE email LIKE '%@example.com%') OR receiver_id IN (SELECT id FROM users WHERE email LIKE '%@example.com%')",
		"DELETE FROM connections WHERE requester_id IN (SELECT id FROM users WHERE email LIKE '%@example.com%') OR receiver_id IN (SELECT id FROM users WHERE email LIKE '%@example.com%')", 
		"DELETE FROM profiles WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com%')",
		"DELETE FROM users WHERE email LIKE '%@example.com%'",
	}
	
	for _, query := range queries {
		_, err := tx.Exec(query)
		if err != nil {
			log.Printf("Error executing cleanup query (%s): %v", query, err)
		}
	}
	
	if err := tx.Commit(); err != nil {
		log.Printf("Error committing cleanup transaction: %v", err)
	} else {
		log.Println("🧹 Test data cleaned up")
	}
}

func registerUser(t *testing.T, email, password string) string {
	// Ensure email is unique by adding timestamp if not already present
	if !strings.Contains(email, "%d") {
		timestamp := time.Now().UnixNano()
		email = fmt.Sprintf("%s_%d", strings.Replace(email, "@example.com", "", 1), timestamp) + "@example.com"
	}
	
	reqBody := map[string]string{
		"email":    email,
		"password": password,
	}
	body, _ := json.Marshal(reqBody)

	resp, err := http.Post(baseURL+"/api/register", "application/json", bytes.NewReader(body))
	if err != nil {
		t.Fatalf("Failed to register user: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200, got %d. Response: %s", resp.StatusCode, string(body))
	}

	var result map[string]string
	json.NewDecoder(resp.Body).Decode(&result)

	authTokens[result["user_id"]] = result["token"]
	testUserIDs[email] = result["user_id"]
	
	t.Logf("Registered user: %s with ID: %s", email, result["user_id"])
	return result["user_id"]
}

func loginUser(t *testing.T, email, password string) string {
	reqBody := map[string]string{
		"email":    email,
		"password": password,
	}
	body, _ := json.Marshal(reqBody)

	resp, err := http.Post(baseURL+"/api/login", "application/json", bytes.NewReader(body))
	if err != nil {
		t.Fatalf("Failed to login user: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200, got %d. Response: %s", resp.StatusCode, string(body))
	}

	var result map[string]string
	json.NewDecoder(resp.Body).Decode(&result)

	authTokens[result["user_id"]] = result["token"]
	return result["user_id"]
}

func makeAuthenticatedRequest(t *testing.T, method, url string, body interface{}, userID string) *http.Response {
	var bodyBytes []byte
	if body != nil {
		bodyBytes, _ = json.Marshal(body)
	}

	req, err := http.NewRequest(method, baseURL+url, bytes.NewReader(bodyBytes))
	if err != nil {
		t.Fatalf("Failed to create request: %v", err)
	}

	token, exists := authTokens[userID]
	if !exists {
		t.Fatalf("No auth token for user %s", userID)
	}

	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		t.Fatalf("Failed to make request: %v", err)
	}

	return resp
}

func stringPtr(s string) *string {
	return &s
}

func float64Ptr(f float64) *float64 {
	return &f
}

func intPtr(i int) *int {
	return &i
}

// ===== INDEPENDENT TESTS =====

// Test 1: User Registration and Login
func TestUserRegistrationAndLogin(t *testing.T) {
	t.Log("Testing user registration and login...")
	
	// Test successful registration
	reqBody := map[string]string{
		"email":    fmt.Sprintf("test_registration_%d@example.com", time.Now().UnixNano()),
		"password": "password123",
	}
	body, _ := json.Marshal(reqBody)

	resp, err := http.Post(baseURL+"/api/register", "application/json", bytes.NewReader(body))
	if err != nil {
		t.Fatalf("Failed to register user: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200, got %d. Response: %s", resp.StatusCode, string(body))
	}

	var result map[string]string
	json.NewDecoder(resp.Body).Decode(&result)
	
	if result["token"] == "" {
		t.Fatalf("Expected token in response")
	}
	if result["user_id"] == "" {
		t.Fatalf("Expected user_id in response")
	}

	t.Log("✅ User registration successful")

	// Test login with same credentials
	loginResp, err := http.Post(baseURL+"/api/login", "application/json", bytes.NewReader(body))
	if err != nil {
		t.Fatalf("Failed to login user: %v", err)
	}
	defer loginResp.Body.Close()

	if loginResp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(loginResp.Body)
		t.Fatalf("Expected status 200 for login, got %d. Response: %s", loginResp.StatusCode, string(body))
	}

	var loginResult map[string]string
	json.NewDecoder(loginResp.Body).Decode(&loginResult)
	if loginResult["token"] == "" {
		t.Fatalf("Expected token in login response")
	}

	t.Log("✅ User login successful")
}

// Test 2: Profile Management
func TestProfileManagement(t *testing.T) {
	t.Log("Testing profile management...")
	
	userID := registerUser(t, "profile_mgmt", "password123")

	// Test that profile is not complete initially
	var isComplete bool
	err := testDB.QueryRow("SELECT COALESCE(is_complete, false) FROM profiles WHERE user_id = $1", userID).Scan(&isComplete)
	if err != nil {
		// If no profile exists, that's fine - it means is_complete is false
		if err != sql.ErrNoRows {
			t.Fatalf("Failed to check profile completion: %v", err)
		}
		isComplete = false
	}
	
	if isComplete {
		t.Fatalf("Profile should not be complete initially")
	}

	// Update profile with minimum 5 biographical data points
	profileUpdate := models.ProfileUpdateRequest{
		Username:  fmt.Sprintf("profileuser_%d", time.Now().UnixNano()),
		FirstName: stringPtr("John"),
		LastName:  stringPtr("Doe"),
		AboutMe:   stringPtr("I'm a test user with complete profile"),
		Interests: []string{"Reading", "Hiking"},
		Hobbies:   []string{"Photography"},
		Latitude:  float64Ptr(40.7128),
		Longitude: float64Ptr(-74.0060),
	}

	resp := makeAuthenticatedRequest(t, "PUT", "/api/profile", profileUpdate, userID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for profile update, got %d. Response: %s", resp.StatusCode, string(body))
	}
	resp.Body.Close()

	// Verify profile is now complete
	err = testDB.QueryRow("SELECT is_complete FROM profiles WHERE user_id = $1", userID).Scan(&isComplete)
	if err != nil {
		t.Fatalf("Failed to check profile completion: %v", err)
	}
	if !isComplete {
		t.Fatalf("Profile should be complete after update with 5+ biographical points")
	}

	t.Log("✅ Profile completion test passed")

	// Test profile endpoints - first check if profile exists
	resp = makeAuthenticatedRequest(t, "GET", "/api/me", nil, userID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for /api/me, got %d. Response: %s", resp.StatusCode, string(body))
	}
	var userResp models.UserResponse
	json.NewDecoder(resp.Body).Decode(&userResp)
	if userResp.ID != userID {
		t.Fatalf("Expected user ID %s, got %s", userID, userResp.ID)
	}
	resp.Body.Close()
	t.Log("✅ /api/me endpoint works")

	// Test /api/me/bio
	resp = makeAuthenticatedRequest(t, "GET", "/api/me/bio", nil, userID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for /api/me/bio, got %d. Response: %s", resp.StatusCode, string(body))
	} else {
		t.Log("✅ /api/me/bio endpoint works")
	}
	resp.Body.Close()

	t.Log("✅ Profile management test passed")
}

// Test 3: Profile Privacy - Users far apart should not see each other
func TestProfilePrivacy(t *testing.T) {
	t.Log("Testing profile privacy for users far apart...")
	
	user1ID := registerUser(t, "privacy_user1", "password123")
	user2ID := registerUser(t, "privacy_user2", "password123")

	// Complete both profiles with DIFFERENT locations so they won't be recommended
	completeProfileDifferentLocation(t, user1ID, fmt.Sprintf("user1_%d", time.Now().UnixNano()), 40.7128, -74.0060) // New York
	completeProfileDifferentLocation(t, user2ID, fmt.Sprintf("user2_%d", time.Now().UnixNano()), 34.0522, -118.2437) // Los Angeles (~4000km away)

	// User2 tries to access User1's profile - should get 404 because they're too far apart
	resp := makeAuthenticatedRequest(t, "GET", "/api/users/"+user1ID, nil, user2ID)
	if resp.StatusCode != http.StatusNotFound {
		body, _ := io.ReadAll(resp.Body)
		t.Logf("Got status %d instead of 404. Response: %s", resp.StatusCode, string(body))
		t.Fatalf("Expected status 404 for unauthorized profile access (users too far apart), got %d", resp.StatusCode)
	}
	resp.Body.Close()

	t.Log("✅ Profile privacy test passed - users too far apart cannot see each other")
}

// Test 3b: Profile Visibility for Recommended Users
func TestProfileVisibilityForRecommendedUsers(t *testing.T) {
	t.Log("Testing profile visibility for recommended users...")
	
	user1ID := registerUser(t, "rec_visible_user1", "password123")
	user2ID := registerUser(t, "rec_visible_user2", "password123")

	// Complete both profiles with SAME location and matching interests so they WILL be recommended
	completeProfile(t, user1ID, fmt.Sprintf("recuser1_%d", time.Now().UnixNano()), 40.7128, -74.0060)
	completeProfile(t, user2ID, fmt.Sprintf("recuser2_%d", time.Now().UnixNano()), 40.7128, -74.0060)

	// User2 should be able to access User1's profile because they are recommended
	resp := makeAuthenticatedRequest(t, "GET", "/api/users/"+user1ID, nil, user2ID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for recommended user access, got %d. Response: %s", resp.StatusCode, string(body))
	}
	resp.Body.Close()

	t.Log("✅ Recommended users can see each other's profiles")
}

// Test 4: Recommendations
func TestRecommendations(t *testing.T) {
	t.Log("Testing recommendations...")
	
	userID := registerUser(t, "rec_user", "password123")

	// User without complete profile should get empty recommendations
	resp := makeAuthenticatedRequest(t, "GET", "/api/recommendations", nil, userID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for recommendations, got %d. Response: %s", resp.StatusCode, string(body))
	}

	var recResp models.RecommendationsResponse
	json.NewDecoder(resp.Body).Decode(&recResp)
	if len(recResp.IDs) != 0 {
		t.Fatalf("Expected empty recommendations for incomplete profile, got %d", len(recResp.IDs))
	}
	resp.Body.Close()

	// Complete the profile
	completeProfile(t, userID, fmt.Sprintf("recuser_%d", time.Now().UnixNano()), 40.7128, -74.0060)

	// Now should get recommendations (might be empty if no matches)
	resp = makeAuthenticatedRequest(t, "GET", "/api/recommendations", nil, userID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for recommendations, got %d. Response: %s", resp.StatusCode, string(body))
	}
	json.NewDecoder(resp.Body).Decode(&recResp)
	// Should return IDs array (might be empty)
	if len(recResp.IDs) > 10 {
		t.Fatalf("Expected max 10 recommendations, got %d", len(recResp.IDs))
	}
	
	t.Logf("Got %d recommendations for complete profile", len(recResp.IDs))
	resp.Body.Close()

	t.Log("✅ Recommendations test passed")
}

// Test 5: Basic Connection Flow
func TestBasicConnectionFlow(t *testing.T) {
	t.Log("Testing basic connection flow...")
	
	user1ID := registerUser(t, "conn_user1", "password123")
	user2ID := registerUser(t, "conn_user2", "password123")

	// Complete both profiles
	completeProfile(t, user1ID, fmt.Sprintf("connuser1_%d", time.Now().UnixNano()), 40.7128, -74.0060)
	completeProfile(t, user2ID, fmt.Sprintf("connuser2_%d", time.Now().UnixNano()), 40.7128, -74.0060)

	// User1 sends connection request to User2
	resp := makeAuthenticatedRequest(t, "POST", "/api/connections/request/"+user2ID, nil, user1ID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for connection request, got %d. Response: %s", resp.StatusCode, string(body))
	}
	resp.Body.Close()

	t.Log("✅ Basic connection flow test passed")
}

// Test 6: Connected Users Can See Profiles
func TestConnectedUsersCanSeeProfiles(t *testing.T) {
	t.Log("Testing that connected users can see each other's profiles...")
	
	user1ID := registerUser(t, "connected_user1", "password123")
	user2ID := registerUser(t, "connected_user2", "password123")

	// Complete both profiles
	completeProfile(t, user1ID, fmt.Sprintf("connected1_%d", time.Now().UnixNano()), 40.7128, -74.0060)
	completeProfile(t, user2ID, fmt.Sprintf("connected2_%d", time.Now().UnixNano()), 40.7128, -74.0060)

	// User1 sends connection request to User2
	resp := makeAuthenticatedRequest(t, "POST", "/api/connections/request/"+user2ID, nil, user1ID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for connection request, got %d. Response: %s", resp.StatusCode, string(body))
	}
	resp.Body.Close()

	// User2 accepts the connection request
	resp = makeAuthenticatedRequest(t, "POST", "/api/connections/accept/"+user1ID, nil, user2ID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for connection accept, got %d. Response: %s", resp.StatusCode, string(body))
	}
	resp.Body.Close()

	// Now User2 should be able to see User1's profile because they are connected
	resp = makeAuthenticatedRequest(t, "GET", "/api/users/"+user1ID, nil, user2ID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for connected user access, got %d. Response: %s", resp.StatusCode, string(body))
	}
	resp.Body.Close()

	t.Log("✅ Connected users can see each other's profiles")
}

// Test 7: Essential Functionality - Comprehensive Test
func TestEssentialFunctionality(t *testing.T) {
	t.Log("Testing essential functionality...")
	
	// Test Registration
	timestamp := time.Now().UnixNano()
	userID := registerUser(t, fmt.Sprintf("essential_%d", timestamp), "password123")
	
	// Test Profile Completion
	var isComplete bool
	err := testDB.QueryRow("SELECT COALESCE(is_complete, false) FROM profiles WHERE user_id = $1", userID).Scan(&isComplete)
	if err != nil && err != sql.ErrNoRows {
		t.Fatalf("Failed to check profile completion: %v", err)
	}
	
	if isComplete {
		t.Fatalf("Profile should not be complete initially")
	}

	// Complete profile
	profileUpdate := models.ProfileUpdateRequest{
		Username:    fmt.Sprintf("essentialuser_%d", timestamp),
		FirstName:   stringPtr("Essential"),
		LastName:    stringPtr("User"),
		AboutMe:     stringPtr("Essential test user"),
		Interests:   []string{"Reading", "Music", "Travel"},
		Hobbies:     []string{"Cooking", "Photography"},
		MusicGenres: []string{"Rock", "Jazz"},
		FoodTypes:   []string{"Italian", "Japanese"},
		LookingFor:  []string{"Friendship", "Networking"},
		Latitude:    float64Ptr(40.7128),
		Longitude:   float64Ptr(-74.0060),
		MaxRadiusKm: intPtr(50),
	}

	resp := makeAuthenticatedRequest(t, "PUT", "/api/profile", profileUpdate, userID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Expected status 200 for profile update, got %d. Response: %s", resp.StatusCode, string(body))
	}
	resp.Body.Close()

	// Verify profile completion
	err = testDB.QueryRow("SELECT is_complete FROM profiles WHERE user_id = $1", userID).Scan(&isComplete)
	if err != nil {
		t.Fatalf("Failed to verify profile completion: %v", err)
	}
	if !isComplete {
		t.Fatalf("Profile should be complete after update")
	}

	// Test recommendations after profile completion
	resp = makeAuthenticatedRequest(t, "GET", "/api/recommendations", nil, userID)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("Expected status 200 for recommendations")
	}
	
	var recResp models.RecommendationsResponse
	json.NewDecoder(resp.Body).Decode(&recResp)
	if len(recResp.IDs) > 10 {
		t.Fatalf("Expected max 10 recommendations, got %d", len(recResp.IDs))
	}
	resp.Body.Close()
	
	t.Logf("✅ Got %d recommendations after profile completion", len(recResp.IDs))

	// Test profile endpoints
	resp = makeAuthenticatedRequest(t, "GET", "/api/me", nil, userID)
	if resp.StatusCode != 200 {
		t.Errorf("Expected 200 for /api/me, got %d", resp.StatusCode)
	}
	resp.Body.Close()

	resp = makeAuthenticatedRequest(t, "GET", "/api/me/bio", nil, userID)
	if resp.StatusCode != 200 {
		t.Errorf("Expected 200 for /api/me/bio, got %d", resp.StatusCode)
	}
	resp.Body.Close()

	t.Log("✅ All essential functionality tests passed!")
}

// Helper function to complete a profile
func completeProfile(t *testing.T, userID, username string, lat, long float64) {
	profileUpdate := models.ProfileUpdateRequest{
		Username:    username,
		FirstName:   stringPtr("Test"),
		LastName:    stringPtr("User"),
		AboutMe:     stringPtr("Test user with complete profile"),
		Interests:   []string{"Reading", "Music"},
		Hobbies:     []string{"Cooking"},
		MusicGenres: []string{"Rock"},
		FoodTypes:   []string{"Italian"},
		LookingFor:  []string{"Friendship"},
		Latitude:    float64Ptr(lat),
		Longitude:   float64Ptr(long),
		MaxRadiusKm: intPtr(50),
	}
	resp := makeAuthenticatedRequest(t, "PUT", "/api/profile", profileUpdate, userID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Failed to complete profile: expected 200, got %d. Response: %s", resp.StatusCode, string(body))
	}
	resp.Body.Close()
	
	// Verify the profile is marked as complete
	var isComplete bool
	err := testDB.QueryRow("SELECT is_complete FROM profiles WHERE user_id = $1", userID).Scan(&isComplete)
	if err != nil {
		t.Fatalf("Failed to verify profile completion: %v", err)
	}
	if !isComplete {
		t.Fatalf("Profile should be complete after update")
	}
}

// Helper function to complete a profile with different location
func completeProfileDifferentLocation(t *testing.T, userID, username string, lat, long float64) {
	profileUpdate := models.ProfileUpdateRequest{
		Username:    username,
		FirstName:   stringPtr("Test"),
		LastName:    stringPtr("User"),
		AboutMe:     stringPtr("Test user with complete profile"),
		Interests:   []string{"Reading", "Music"},
		Hobbies:     []string{"Cooking"},
		MusicGenres: []string{"Rock"},
		FoodTypes:   []string{"Italian"},
		LookingFor:  []string{"Friendship"},
		Latitude:    float64Ptr(lat),
		Longitude:   float64Ptr(long),
		MaxRadiusKm: intPtr(50), // Small radius so they won't match when far apart
	}
	resp := makeAuthenticatedRequest(t, "PUT", "/api/profile", profileUpdate, userID)
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("Failed to complete profile: expected 200, got %d. Response: %s", resp.StatusCode, string(body))
	}
	resp.Body.Close()
	
	// Verify the profile is marked as complete
	var isComplete bool
	err := testDB.QueryRow("SELECT is_complete FROM profiles WHERE user_id = $1", userID).Scan(&isComplete)
	if err != nil {
		t.Fatalf("Failed to verify profile completion: %v", err)
	}
	if !isComplete {
		t.Fatalf("Profile should be complete after update")
	}
}