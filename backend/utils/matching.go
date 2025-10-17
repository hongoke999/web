package utils

import (
	"encoding/json"
	"matchme/backend/models"
	"strings"
)

type MatchScore struct {
	TotalScore     int `json:"total_score"`
	LocationScore  int `json:"location_score"`
	InterestScore  int `json:"interest_score"`
	MusicScore     int `json:"music_score"`
	FoodScore      int `json:"food_score"`
	ActivityScore  int `json:"activity_score"`
	LookingForScore int `json:"looking_for_score"`
}

// CalculateEnhancedMatchScore calculates compatibility with weighted factors
func CalculateEnhancedMatchScore(currentProfile, targetProfile models.Profile) MatchScore {
	var score MatchScore

	// 1. Location Matching (30% weight)
	score.LocationScore = calculateLocationScore(currentProfile.Location, targetProfile.Location)

	// 2. Interest Matching (25% weight)
	score.InterestScore = calculateInterestScore(currentProfile.Interests, targetProfile.Interests)

	// 3. Music Preference (15% weight)
	score.MusicScore = calculatePreferenceScore(currentProfile.Music, targetProfile.Music)

	// 4. Food Preference (15% weight)
	score.FoodScore = calculatePreferenceScore(currentProfile.Food, targetProfile.Food)

	// 5. Activities Matching (15% weight)
	score.ActivityScore = calculatePreferenceScore(currentProfile.Activities, targetProfile.Activities)

	// 6. Looking For Compatibility (bonus)
	score.LookingForScore = calculateLookingForScore(currentProfile.LookingFor, targetProfile.LookingFor)

	// Calculate total weighted score
	score.TotalScore = int(float64(score.LocationScore)*0.3 +
		float64(score.InterestScore)*0.25 +
		float64(score.MusicScore)*0.15 +
		float64(score.FoodScore)*0.15 +
		float64(score.ActivityScore)*0.15) +
		score.LookingForScore

	return score
}

func calculateLocationScore(loc1, loc2 string) int {
	if loc1 == loc2 {
		return 100
	}

	// Simple city matching - can be enhanced with coordinates later
	if strings.EqualFold(loc1, loc2) {
		return 100
	}

	// Partial match (same city, different neighborhood)
	if getCityName(loc1) == getCityName(loc2) {
		return 50
	}

	return 0
}

func getCityName(location string) string {
	parts := strings.Split(location, ",")
	if len(parts) > 0 {
		return strings.TrimSpace(parts[0])
	}
	return location
}

func calculateInterestScore(interests1, interests2 string) int {
	if interests1 == "" || interests2 == "" {
		return 0
	}

	// Parse JSON interests
	var int1, int2 models.InterestsData
	json.Unmarshal([]byte(interests1), &int1)
	json.Unmarshal([]byte(interests2), &int2)

	common := 0
	total := 0

	// Compare hobbies
	common += countCommonItems(int1.Hobbies, int2.Hobbies)
	total += len(int1.Hobbies) + len(int2.Hobbies)

	// Compare music genres
	common += countCommonItems(int1.MusicGenres, int2.MusicGenres)
	total += len(int1.MusicGenres) + len(int2.MusicGenres)

	// Compare food types
	common += countCommonItems(int1.FoodTypes, int2.FoodTypes)
	total += len(int1.FoodTypes) + len(int2.FoodTypes)

	// Compare activities
	common += countCommonItems(int1.Activities, int2.Activities)
	total += len(int1.Activities) + len(int2.Activities)

	if total == 0 {
		return 0
	}

	// Calculate percentage match
	return (common * 100) / total
}

func calculatePreferenceScore(pref1, pref2 string) int {
	if pref1 == "" || pref2 == "" {
		return 0
	}

	// Simple comma-separated values matching
	items1 := splitAndTrim(pref1)
	items2 := splitAndTrim(pref2)

	common := countCommonItems(items1, items2)
	total := len(items1) + len(items2)

	if total == 0 {
		return 0
	}

	return (common * 100) / total
}

func calculateLookingForScore(look1, look2 string) int {
	var seeking1, seeking2 []string
	json.Unmarshal([]byte(look1), &seeking1)
	json.Unmarshal([]byte(look2), &seeking2)

	// Bonus points if what one is looking for matches what the other has to offer
	bonus := 0

	// Simple reciprocal matching
	if hasCommonItems(seeking1, seeking2) {
		bonus += 20
	}

	return bonus
}

func countCommonItems(arr1, arr2 []string) int {
	count := 0
	for _, item1 := range arr1 {
		for _, item2 := range arr2 {
			if strings.EqualFold(strings.TrimSpace(item1), strings.TrimSpace(item2)) {
				count++
				break
			}
		}
	}
	return count
}

func hasCommonItems(arr1, arr2 []string) bool {
	for _, item1 := range arr1 {
		for _, item2 := range arr2 {
			if strings.EqualFold(strings.TrimSpace(item1), strings.TrimSpace(item2)) {
				return true
			}
		}
	}
	return false
}

func splitAndTrim(input string) []string {
	items := strings.Split(input, ",")
	result := make([]string, 0, len(items))
	for _, item := range items {
		trimmed := strings.TrimSpace(item)
		if trimmed != "" {
			result = append(result, trimmed)
		}
	}
	return result
}