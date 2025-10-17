package tests

import (
	"bytes"
	"encoding/json"
	"matchme/backend/models"
	"matchme/backend/routes"
	"matchme/database"
	"net/http"
	"net/http/httptest"
	"testing"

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

	// Run migrations
	err = database.RunMigrations(db)
	if err != nil {
		panic("Failed to run migrations: " + err.Error())
	}

	// Setup router
	router = gin.Default()
	routes.SetupRoutes(router, db)
}

func teardown() {
	// Clean up test database
	if db != nil {
		db.Migrator().DropTable(&models.User{}, &models.Profile{}, &models.Connection{}, &models.Message{})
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
	registerData := map[string]string{
		"email":    "test@example.com",
		"password": "password123",
	}
	jsonData, _ := json.Marshal(registerData)

	req, _ := http.NewRequest("POST", "/auth/register", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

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
	assert.Equal(t, "sqlite", data["database_type"])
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
	registerData := map[string]string{
		"email":    "profiletest@example.com",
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

	// Create profile
	profileData := map[string]string{
		"first_name": "Test",
		"last_name":  "User",
		"bio":        "Test bio description",
		"location":   "Test City",
		"interests":  `{"hobbies":["reading","hiking"]}`,
		"music":      "Rock, Jazz",
		"food":       "Italian, Mexican",
		"activities": "Hiking, Reading",
		"looking_for": `["friendship"]`,
	}
	jsonData, _ = json.Marshal(profileData)

	req, _ = http.NewRequest("PUT", "/api/me/profile", bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusCreated, w.Code)
	
	var profileResponse map[string]interface{}
	err = json.Unmarshal(w.Body.Bytes(), &profileResponse)
	assert.NoError(t, err)
	
	assert.Equal(t, "Operation successful", profileResponse["message"])
}