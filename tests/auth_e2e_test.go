// tests/auth_e2e_test.go
package tests

import (
	"encoding/json"
	"matchme/backend/handlers"
	"matchme/backend/middleware"
	"matchme/backend/models"
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func TestAuthEndToEnd(t *testing.T) {
	// Setup router
	router := gin.New()
	router.Use(middleware.CORSMiddleware())
	authHandler := handlers.NewAuthHandler(testDB)

	// Public routes
	router.POST("/auth/register", authHandler.Register)
	router.POST("/auth/login", authHandler.Login)
	router.POST("/auth/logout", middleware.AuthMiddleware(), authHandler.Logout)

	t.Run("Complete User Registration Flow", func(t *testing.T) {
		// Clean up any existing test user
		testDB.Where("email = ?", "e2e_test@example.com").Delete(&models.User{})

		// Step 1: Register new user
		registerData := map[string]string{
			"email":    "e2e_test@example.com",
			"password": "securepassword123",
		}

		w := MakeAuthenticatedRequest(router, "POST", "/auth/register", "", registerData)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "User registration")

		var registerResponse map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &registerResponse)

		// Verify response structure
		assert.Equal(t, "Operation successful", registerResponse["message"])
		data := registerResponse["data"].(map[string]interface{})
		assert.NotEmpty(t, data["token"])
		assert.NotNil(t, data["user"])

		userData := data["user"].(map[string]interface{})
		assert.Equal(t, "e2e_test@example.com", userData["email"])
		assert.NotZero(t, userData["id"])

		token := data["token"].(string)
		assert.NotEmpty(t, token)

		// Step 2: Login with registered credentials
		w = MakeAuthenticatedRequest(router, "POST", "/auth/login", "", registerData)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "User login")

		var loginResponse map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &loginResponse)
		loginData := loginResponse["data"].(map[string]interface{})
		assert.NotEmpty(t, loginData["token"])

		// Step 3: Test logout
		w = MakeAuthenticatedRequest(router, "POST", "/auth/logout", token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "User logout")
	})

	t.Run("Registration Validation", func(t *testing.T) {
		testCases := []struct {
			name          string
			email         string
			password      string
			expectedCode  int
			errorContains string
		}{
			{
				name:          "Invalid email",
				email:         "invalid-email",
				password:      "password123",
				expectedCode:  http.StatusBadRequest,
				errorContains: "Invalid request",
			},
			{
				name:          "Short password",
				email:         "test@example.com",
				password:      "123",
				expectedCode:  http.StatusBadRequest,
				errorContains: "Invalid request",
			},
			{
				name:          "Duplicate email",
				email:         "e2e_test@example.com", // Already registered
				password:      "password123",
				expectedCode:  http.StatusBadRequest,
				errorContains: "User already exists",
			},
		}

		for _, tc := range testCases {
			t.Run(tc.name, func(t *testing.T) {
				data := map[string]string{
					"email":    tc.email,
					"password": tc.password,
				}

				w := MakeAuthenticatedRequest(router, "POST", "/auth/register", "", data)
				AssertHTTPStatus(t, tc.expectedCode, w.Code, tc.name)

				if tc.errorContains != "" {
					var response map[string]interface{}
					json.Unmarshal(w.Body.Bytes(), &response)
					assert.Contains(t, response["error"], tc.errorContains)
				}
			})
		}
	})

	t.Run("Authentication Middleware Protection", func(t *testing.T) {
		// Test accessing protected route without token
		w := MakeAuthenticatedRequest(router, "POST", "/auth/logout", "", nil)
		AssertHTTPStatus(t, http.StatusUnauthorized, w.Code, "Protected route without token")

		// Test with invalid token
		w = MakeAuthenticatedRequest(router, "POST", "/auth/logout", "invalid-token", nil)
		AssertHTTPStatus(t, http.StatusUnauthorized, w.Code, "Protected route with invalid token")
	})
}