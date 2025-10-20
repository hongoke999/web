// tests/profile_e2e_test.go
package tests

import (
	"encoding/json"
	"fmt"
	"matchme/backend/handlers"
	"matchme/backend/middleware"
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func TestProfileEndToEnd(t *testing.T) {
	// Setup router
	router := gin.New()
	router.Use(middleware.CORSMiddleware())
	profileHandler := handlers.NewProfileHandler(testDB)

	// Create test users
	user1ID, user1Token := CreateTestUser(testDB, "profile_test1@example.com", "password123")
	user2ID, _ := CreateTestUser(testDB, "profile_test2@example.com", "password123") // Remove unused token assignment
	user3ID, user3Token := CreateTestUser(testDB, "profile_test3@example.com", "password123")

	// Setup routes with auth middleware
	authGroup := router.Group("/api")
	authGroup.Use(middleware.AuthMiddleware())
	{
		authGroup.GET("/me/profile", profileHandler.GetCurrentUserProfile)
		authGroup.PUT("/me/profile", profileHandler.CreateOrUpdateProfile)
		authGroup.GET("/me", profileHandler.GetCurrentUserBasicInfo)
		authGroup.GET("/me/bio", profileHandler.GetCurrentUserBio)
		authGroup.GET("/users/:id", profileHandler.GetUserBasicInfo)
		authGroup.GET("/users/:id/profile", profileHandler.GetUserPublicProfile)
		authGroup.GET("/users/:id/bio", profileHandler.GetUserBio)
	}

	t.Run("Complete Profile Lifecycle", func(t *testing.T) {
		// Step 1: Try to get profile before creation (should fail)
		w := MakeAuthenticatedRequest(router, "GET", "/api/me/profile", user1Token, nil)
		AssertHTTPStatus(t, http.StatusNotFound, w.Code, "Get non-existent profile")

		// Step 2: Create complete profile
		profileData := map[string]string{
			"first_name":  "John",
			"last_name":   "Doe",
			"bio":         "Software developer who loves hiking and reading",
			"location":    "New York",
			"interests":   "hiking,reading,programming",
			"music":       "rock,jazz,classical",
			"food":        "italian,asian,mexican",
			"activities":  "running,swimming,hiking",
			"looking_for": "friendship",
			"avatar_url":  "/uploads/avatar1.jpg",
		}

		w = MakeAuthenticatedRequest(router, "PUT", "/api/me/profile", user1Token, profileData)
		AssertHTTPStatus(t, http.StatusCreated, w.Code, "Create profile")

		var response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &response)
		assert.Equal(t, "Operation successful", response["message"])

		// Step 3: Get created profile
		w = MakeAuthenticatedRequest(router, "GET", "/api/me/profile", user1Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Get created profile")

		json.Unmarshal(w.Body.Bytes(), &response)
		data := response["data"].(map[string]interface{})
		profile := data["profile"].(map[string]interface{})

		assert.Equal(t, "John", profile["first_name"])
		assert.Equal(t, "New York", profile["location"])

		// Step 4: Update profile
		updateData := map[string]string{
			"first_name":  "John",
			"last_name":   "Doe",
			"bio":         "Updated bio - now also into photography",
			"location":    "Boston", // Changed location
			"interests":   "hiking,reading,programming,photography",
			"music":       "rock,jazz,classical",
			"food":        "italian,asian,mexican",
			"activities":  "running,swimming,hiking,photography",
			"looking_for": "friendship",
			"avatar_url":  "/uploads/avatar1.jpg",
		}

		w = MakeAuthenticatedRequest(router, "PUT", "/api/me/profile", user1Token, updateData)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Update profile")

		// Step 5: Verify update
		w = MakeAuthenticatedRequest(router, "GET", "/api/me/profile", user1Token, nil)
		json.Unmarshal(w.Body.Bytes(), &response)
		data = response["data"].(map[string]interface{})
		profile = data["profile"].(map[string]interface{})

		assert.Equal(t, "Boston", profile["location"])
		assert.Contains(t, profile["interests"], "photography")
	})

	t.Run("Profile Access Control", func(t *testing.T) {
		// Create profiles for both users
		CreateCompleteTestProfile(testDB, user1ID, "New York")
		CreateCompleteTestProfile(testDB, user2ID, "New York")
		CreateCompleteTestProfile(testDB, user3ID, "Los Angeles")

		// Test cases for profile access
		testCases := []struct {
			name         string
			viewerToken  string
			targetUserID uint
			expectedCode int
			description  string
		}{
			{
				name:         "View own profile",
				viewerToken:  user1Token,
				targetUserID: user1ID,
				expectedCode: http.StatusOK,
				description:  "Should be able to view own profile",
			},
			{
				name:         "View unrelated user profile",
				viewerToken:  user1Token,
				targetUserID: user3ID,
				expectedCode: http.StatusNotFound,
				description:  "Should not see unrelated users",
			},
		}

		for _, tc := range testCases {
			t.Run(tc.name, func(t *testing.T) {
				path := fmt.Sprintf("/api/users/%d", tc.targetUserID)
				w := MakeAuthenticatedRequest(router, "GET", path, tc.viewerToken, nil)
				AssertHTTPStatus(t, tc.expectedCode, w.Code, tc.description)
			})
		}

		// Test connected users can view each other's profiles
		CreateTestConnection(testDB, user1ID, user2ID, "accepted")

		w := MakeAuthenticatedRequest(router, "GET", fmt.Sprintf("/api/users/%d", user2ID), user1Token, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Connected users should see each other's profiles")
	})

	t.Run("Profile Validation - Minimum Data Points", func(t *testing.T) {
		// Test insufficient data points
		incompleteProfile := map[string]string{
			"first_name": "Incomplete",
			"last_name":  "User",
			"location":   "Test City",
			// Only 3 data points - needs minimum 5
		}

		w := MakeAuthenticatedRequest(router, "PUT", "/api/me/profile", user3Token, incompleteProfile)
		AssertHTTPStatus(t, http.StatusBadRequest, w.Code, "Insufficient biographical data points")

		var response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &response)
		assert.Contains(t, response["error"], "At least 5 biographical data points are required")
	})
}