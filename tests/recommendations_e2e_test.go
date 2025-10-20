// tests/recommendations_e2e_test.go
package tests

import (
	"encoding/json"
	"fmt"
	"matchme/backend/handlers"
	"matchme/backend/middleware"
	"matchme/backend/models"
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func TestRecommendationsEndToEnd(t *testing.T) {
	// Setup router
	router := gin.New()
	router.Use(middleware.CORSMiddleware())
	recHandler := handlers.NewRecommendationHandler(testDB)
	profileHandler := handlers.NewProfileHandler(testDB)

	// Create test users with different profiles for matching tests
	mainUserID, mainToken := CreateTestUser(testDB, "main_user@example.com", "password123")
	goodMatchID, _ := CreateTestUser(testDB, "good_match@example.com", "password123") // Remove unused token
	poorMatchID, _ := CreateTestUser(testDB, "poor_match@example.com", "password123") // Remove unused token
	otherLocationID, _ := CreateTestUser(testDB, "other_location@example.com", "password123")

	// Setup routes
	authGroup := router.Group("/api")
	authGroup.Use(middleware.AuthMiddleware())
	{
		authGroup.GET("/recommendations", recHandler.GetRecommendations)
		authGroup.GET("/recommendations/enhanced", recHandler.GetEnhancedRecommendations)
		authGroup.POST("/recommendations/:id/dismiss", recHandler.DismissRecommendation)
		authGroup.GET("/me/profile", profileHandler.GetCurrentUserProfile)
		authGroup.PUT("/me/profile", profileHandler.CreateOrUpdateProfile)
	}

	t.Run("Profile Completion Requirement", func(t *testing.T) {
		// User without complete profile should not get recommendations
		w := MakeAuthenticatedRequest(router, "GET", "/api/recommendations", mainToken, nil)
		AssertHTTPStatus(t, http.StatusForbidden, w.Code, "No recommendations without complete profile")

		var response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &response)
		assert.Contains(t, response["error"], "Profile not complete")
	})

	t.Run("Good Match Recommendation", func(t *testing.T) {
		// Create profiles with high compatibility
		CreateCompleteTestProfile(testDB, mainUserID, "New York")
		CreateCompleteTestProfile(testDB, goodMatchID, "New York")    // Same location
		CreateCompleteTestProfile(testDB, poorMatchID, "New York")    // Same location but different interests
		CreateCompleteTestProfile(testDB, otherLocationID, "Boston") // Different location

		// Update poor match to have very different interests
		testDB.Model(&models.Profile{}).Where("user_id = ?", poorMatchID).Updates(map[string]interface{}{
			"interests":  "golf,chess", // Very different from main user's interests
			"music":      "classical",
			"food":       "french",
			"activities": "golf,chess",
		})

		// Get recommendations
		w := MakeAuthenticatedRequest(router, "GET", "/api/recommendations", mainToken, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Get recommendations with complete profile")

		var response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &response)
		data := response["data"].(map[string]interface{})
		userIDs := data["user_ids"].([]interface{})

		// Should only get users from same location
		assert.True(t, len(userIDs) <= 10, "Should return max 10 recommendations")

		// Verify good match is recommended
		foundGoodMatch := false
		for _, id := range userIDs {
			if uint(id.(float64)) == goodMatchID {
				foundGoodMatch = true
				break
			}
		}
		assert.True(t, foundGoodMatch, "Good match should be recommended")

		// Verify different location user is not recommended
		foundOtherLocation := false
		for _, id := range userIDs {
			if uint(id.(float64)) == otherLocationID {
				foundOtherLocation = true
				break
			}
		}
		assert.False(t, foundOtherLocation, "Different location user should not be recommended")
	})

	t.Run("Recommendation Dismissal", func(t *testing.T) {
		// Dismiss a recommendation
		w := MakeAuthenticatedRequest(router, "POST", fmt.Sprintf("/api/recommendations/%d/dismiss", goodMatchID), mainToken, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Dismiss recommendation")

		// Get recommendations again
		w = MakeAuthenticatedRequest(router, "GET", "/api/recommendations", mainToken, nil)
		var response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &response)
		data := response["data"].(map[string]interface{})
		userIDs := data["user_ids"].([]interface{})

		// Verify dismissed user is not in recommendations
		foundDismissed := false
		for _, id := range userIDs {
			if uint(id.(float64)) == goodMatchID {
				foundDismissed = true
				break
			}
		}
		assert.False(t, foundDismissed, "Dismissed user should not appear in recommendations")
	})

	t.Run("Enhanced Recommendations with Scores", func(t *testing.T) {
		w := MakeAuthenticatedRequest(router, "GET", "/api/recommendations/enhanced", mainToken, nil)
		AssertHTTPStatus(t, http.StatusOK, w.Code, "Get enhanced recommendations")

		var response map[string]interface{}
		json.Unmarshal(w.Body.Bytes(), &response)
		data := response["data"].(map[string]interface{})
		recommendations := data["recommendations"].([]interface{})

		// Verify enhanced response structure
		if len(recommendations) > 0 {
			firstRec := recommendations[0].(map[string]interface{})
			assert.Contains(t, firstRec, "total_score")
			assert.Contains(t, firstRec, "compatibility")
			assert.Contains(t, firstRec, "breakdown")
		}
	})
}