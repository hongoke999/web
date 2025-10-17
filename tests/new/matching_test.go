package tests

import (
	"matchme/backend/models"
	"matchme/backend/utils"
	"testing"
)

func TestEnhancedMatching(t *testing.T) {
    // Test case 1: Perfect match
    profile1 := models.Profile{
        Location:   "New York, NY",
        Interests:  `{"hobbies": ["reading", "hiking"], "music_genres": ["rock", "jazz"], "food_types": ["italian", "mexican"], "activities": ["yoga", "swimming"]}`,
        Music:      "rock,jazz,blues",
        Food:       "italian,mexican,thai",
        Activities: "hiking,yoga,reading",
        LookingFor: `["friends", "activity-partners"]`,
    }
    
    profile2 := models.Profile{
        Location:   "New York, NY", 
        Interests:  `{"hobbies": ["reading", "hiking"], "music_genres": ["rock", "jazz"], "food_types": ["italian", "mexican"], "activities": ["yoga", "swimming"]}`,
        Music:      "rock,jazz",
        Food:       "italian,mexican",
        Activities: "hiking,yoga",
        LookingFor: `["friends", "activity-partners"]`,
    }
    
    score := utils.CalculateEnhancedMatchScore(profile1, profile2)
    
    if score.TotalScore < 80 {
        t.Errorf("Expected high score for perfect match, got %d", score.TotalScore)
    }
    
    // Test case 2: Poor match (different locations, no common interests)
    profile3 := models.Profile{
        Location:   "New York, NY",
        Interests:  `{"hobbies": ["gaming"], "music_genres": ["metal"], "food_types": ["fast-food"], "activities": ["gaming"]}`,
        Music:      "metal",
        Food:       "fast-food",
        Activities: "gaming",
    }
    
    profile4 := models.Profile{
        Location:   "Los Angeles, CA",
        Interests:  `{"hobbies": ["yoga"], "music_genres": ["classical"], "food_types": ["vegan"], "activities": ["meditation"]}`,
        Music:      "classical",
        Food:       "vegan",
        Activities: "meditation",
    }
    
    score2 := utils.CalculateEnhancedMatchScore(profile3, profile4)
    
    if score2.TotalScore > 30 {
        t.Errorf("Expected low score for poor match, got %d", score2.TotalScore)
    }
}