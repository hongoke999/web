package utils

import (
	"encoding/json"
	"matchme/backend/models"
	"math"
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

// CalculateEnhancedMatchScore calculates compatibility with weighted factors and proximity filtering
func CalculateEnhancedMatchScore(currentProfile, targetProfile models.Profile) MatchScore {
	var score MatchScore

	// 1. Location Matching (30% weight) - ✅ ENHANCED with proximity
	score.LocationScore = calculateEnhancedLocationScore(currentProfile, targetProfile)

	// If location score is 0 (too far away), return early with 0 total score
	if score.LocationScore == 0 {
		return MatchScore{TotalScore: 0}
	}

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

// ✅ NEW: Enhanced location scoring with proximity calculation
func calculateEnhancedLocationScore(profile1, profile2 models.Profile) int {
	// If either profile doesn't have location data, use basic string matching
	if !profile1.HasLocationData() || !profile2.HasLocationData() {
		return calculateBasicLocationScore(profile1.Location, profile2.Location)
	}

	// Calculate distance between coordinates
	distance := CalculateDistance( // ✅ FIXED: Changed to exported function
		profile1.Latitude, profile1.Longitude,
		profile2.Latitude, profile2.Longitude,
	)

	// Use the stricter distance limit (the smaller of the two max distances)
	maxDistance := min(profile1.MaxDistance, profile2.MaxDistance)

	// If within range, calculate proximity score
	if distance <= float64(maxDistance) {
		// Score based on proximity (closer = higher score)
		proximityRatio := 1 - (distance / float64(maxDistance))
		return int(proximityRatio * 100)
	}

	// Too far away - no match
	return 0
}

// ✅ FIXED: CalculateDistance is now exported (capitalized)
func CalculateDistance(lat1, lon1, lat2, lon2 float64) float64 {
	const R = 6371 // Earth radius in kilometers

	// Convert to radians
	lat1Rad := lat1 * math.Pi / 180
	lon1Rad := lon1 * math.Pi / 180
	lat2Rad := lat2 * math.Pi / 180
	lon2Rad := lon2 * math.Pi / 180

	// Haversine formula
	dlat := lat2Rad - lat1Rad
	dlon := lon2Rad - lon1Rad

	a := math.Sin(dlat/2)*math.Sin(dlat/2) +
		math.Cos(lat1Rad)*math.Cos(lat2Rad)*
			math.Sin(dlon/2)*math.Sin(dlon/2)

	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	distance := R * c

	return distance
}

// Basic location scoring for profiles without coordinates
func calculateBasicLocationScore(loc1, loc2 string) int {
	if loc1 == loc2 {
		return 100
	}

	// Simple city matching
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

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}