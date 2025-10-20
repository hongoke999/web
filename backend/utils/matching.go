package utils

import (
	"matchme/backend/models"
	"math"
	"strings"
)

type MatchScore struct {
	TotalScore      int `json:"total_score"`
	LocationScore   int `json:"location_score"`
	InterestScore   int `json:"interest_score"`
	MusicScore      int `json:"music_score"`
	FoodScore       int `json:"food_score"`
	ActivityScore   int `json:"activity_score"`
	LookingForScore int `json:"looking_for_score"`
}

// CalculateEnhancedMatchScore calculates match score between two profiles
func CalculateEnhancedMatchScore(currentProfile, targetProfile models.Profile) MatchScore {
	score := MatchScore{}

	// Location matching (highest priority)
	if currentProfile.Location == targetProfile.Location {
		score.LocationScore = 100
	} else {
		score.LocationScore = 0
	}

	// Basic interest matching (simplified - in real app, parse JSON and compare arrays)
	if currentProfile.Interests != "" && targetProfile.Interests != "" {
		// In a real implementation, you'd parse the JSON and compare arrays
		if len(currentProfile.Interests) > 0 && len(targetProfile.Interests) > 0 {
			score.InterestScore = 75 // Simplified score
		}
	}

	// Music preference matching
	score.MusicScore = calculateStringSimilarity(currentProfile.Music, targetProfile.Music)

	// Food preference matching
	score.FoodScore = calculateStringSimilarity(currentProfile.Food, targetProfile.Food)

	// Activities matching
	score.ActivityScore = calculateStringSimilarity(currentProfile.Activities, targetProfile.Activities)

	// Looking for compatibility
	if currentProfile.LookingFor != "" && targetProfile.LookingFor != "" {
		score.LookingForScore = 60 // Simplified compatibility score
	}

	// Calculate total score (weighted)
	score.TotalScore = (score.LocationScore * 3) +
		(score.InterestScore * 2) +
		(score.MusicScore * 1) +
		(score.FoodScore * 1) +
		(score.ActivityScore * 1) +
		(score.LookingForScore * 2)

	score.TotalScore = score.TotalScore / 10 // Normalize to 0-100 scale

	return score
}

// calculateStringSimilarity calculates a simple similarity score between two strings
func calculateStringSimilarity(str1, str2 string) int {
	if str1 == "" || str2 == "" {
		return 0
	}

	// Convert to lowercase for case-insensitive comparison
	str1 = strings.ToLower(strings.TrimSpace(str1))
	str2 = strings.ToLower(strings.TrimSpace(str2))

	// Simple word-based similarity
	words1 := strings.Fields(str1)
	words2 := strings.Fields(str2)

	if len(words1) == 0 || len(words2) == 0 {
		return 0
	}

	// Count common words
	commonCount := 0
	wordSet := make(map[string]bool)
	
	for _, word := range words1 {
		wordSet[word] = true
	}
	
	for _, word := range words2 {
		if wordSet[word] {
			commonCount++
		}
	}

	// Calculate similarity percentage
	totalUniqueWords := len(wordSet) + (len(words2) - commonCount)
	if totalUniqueWords == 0 {
		return 0
	}

	similarity := float64(commonCount) / float64(totalUniqueWords)
	return int(similarity * 100)
}

// CalculateDistanceScore calculates score based on geographical distance
func CalculateDistanceScore(lat1, lon1, lat2, lon2 float64) int {
	// Check if coordinates are valid (not zero)
	if lat1 == 0 && lon1 == 0 || lat2 == 0 && lon2 == 0 {
		return 0
	}

	// Simplified distance calculation
	distance := calculateHaversineDistance(lat1, lon1, lat2, lon2)
	
	if distance < 10 { // Within 10km
		return 100
	} else if distance < 50 { // Within 50km
		return 75
	} else if distance < 100 { // Within 100km
		return 50
	} else if distance < 200 { // Within 200km
		return 25
	}
	return 0
}

// calculateHaversineDistance calculates distance between two points using Haversine formula
func calculateHaversineDistance(lat1, lon1, lat2, lon2 float64) float64 {
	const R = 6371 // Earth's radius in kilometers
	
	// Convert degrees to radians
	lat1Rad := lat1 * math.Pi / 180
	lon1Rad := lon1 * math.Pi / 180
	lat2Rad := lat2 * math.Pi / 180
	lon2Rad := lon2 * math.Pi / 180
	
	// Differences
	dLat := lat2Rad - lat1Rad
	dLon := lon2Rad - lon1Rad
	
	// Haversine formula
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1Rad)*math.Cos(lat2Rad)*
			math.Sin(dLon/2)*math.Sin(dLon/2)
	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	
	return R * c
}

// EnhancedMatchScore represents comprehensive match scoring
type EnhancedMatchScore struct {
	TotalScore      int     `json:"total_score"`
	LocationScore   int     `json:"location_score"`
	InterestScore   int     `json:"interest_score"`
	MusicScore      int     `json:"music_score"`
	FoodScore       int     `json:"food_score"`
	ActivityScore   int     `json:"activity_score"`
	LookingForScore int     `json:"looking_for_score"`
	DistanceScore   int     `json:"distance_score"`
	Compatibility   float64 `json:"compatibility"` // 0-1 scale
}

// CalculateEnhancedCompatibility calculates comprehensive compatibility between two profiles
func CalculateEnhancedCompatibility(profile1, profile2 models.Profile) EnhancedMatchScore {
	score := EnhancedMatchScore{}
	
	// Calculate individual component scores
	score.LocationScore = calculateLocationScore(profile1.Location, profile2.Location)
	score.InterestScore = calculateInterestsScore(profile1.Interests, profile2.Interests)
	score.MusicScore = calculateMusicScore(profile1.Music, profile2.Music)
	score.FoodScore = calculateFoodScore(profile1.Food, profile2.Food)
	score.ActivityScore = calculateActivityScore(profile1.Activities, profile2.Activities)
	score.LookingForScore = calculateLookingForScore(profile1.LookingFor, profile2.LookingFor)
	
	// Calculate distance score if coordinates are available
	if profile1.Latitude != 0 && profile1.Longitude != 0 && 
	   profile2.Latitude != 0 && profile2.Longitude != 0 {
		score.DistanceScore = CalculateDistanceScore(
			profile1.Latitude, profile1.Longitude,
			profile2.Latitude, profile2.Longitude,
		)
	} else {
		// If no coordinates, use location string matching for distance score
		if profile1.Location == profile2.Location {
			score.DistanceScore = 100
		} else {
			score.DistanceScore = 0
		}
	}
	
	// Calculate weighted total score
	weights := map[string]int{
		"location":   3,
		"interests":  2,
		"music":      1,
		"food":       1,
		"activities": 1,
		"looking":    2,
		"distance":   2,
	}
	
	totalWeightedScore := 
		score.LocationScore * weights["location"] +
		score.InterestScore * weights["interests"] +
		score.MusicScore * weights["music"] +
		score.FoodScore * weights["food"] +
		score.ActivityScore * weights["activities"] +
		score.LookingForScore * weights["looking"] +
		score.DistanceScore * weights["distance"]
	
	totalPossibleScore := 100 * (weights["location"] + weights["interests"] + 
		weights["music"] + weights["food"] + weights["activities"] + 
		weights["looking"] + weights["distance"])
	
	if totalPossibleScore > 0 {
		score.TotalScore = (totalWeightedScore * 100) / totalPossibleScore
		score.Compatibility = float64(score.TotalScore) / 100.0
	}
	
	return score
}

// calculateLocationScore calculates score based on location similarity
func calculateLocationScore(loc1, loc2 string) int {
	if loc1 == "" || loc2 == "" {
		return 0
	}
	
	// Simple exact match for now
	// In production, use geocoding and distance calculation
	if loc1 == loc2 {
		return 100
	}
	
	// Partial match (same city, different neighborhoods, etc.)
	loc1Lower := strings.ToLower(loc1)
	loc2Lower := strings.ToLower(loc2)
	
	// Check if one location contains the other
	if strings.Contains(loc1Lower, loc2Lower) || strings.Contains(loc2Lower, loc1Lower) {
		return 75
	}
	
	// Check for common words
	words1 := strings.Fields(loc1Lower)
	words2 := strings.Fields(loc2Lower)
	
	commonWords := 0
	for _, word1 := range words1 {
		for _, word2 := range words2 {
			if word1 == word2 && len(word1) > 2 { // Only count words longer than 2 chars
				commonWords++
				break
			}
		}
	}
	
	if commonWords > 0 {
		return 50
	}
	
	return 0
}

// calculateInterestsScore calculates score based on interests compatibility
func calculateInterestsScore(interests1, interests2 string) int {
	if interests1 == "" || interests2 == "" {
		return 0
	}
	
	// For now, use string similarity for interests
	// In production, implement proper JSON parsing and array comparison
	return calculateStringSimilarity(interests1, interests2)
}

// calculateMusicScore calculates score based on music preferences
func calculateMusicScore(music1, music2 string) int {
	if music1 == "" || music2 == "" {
		return 0
	}
	
	// Use enhanced string similarity for music preferences
	return calculateEnhancedPreferenceSimilarity(music1, music2)
}

// calculateFoodScore calculates score based on food preferences
func calculateFoodScore(food1, food2 string) int {
	if food1 == "" || food2 == "" {
		return 0
	}
	
	return calculateEnhancedPreferenceSimilarity(food1, food2)
}

// calculateActivityScore calculates score based on activity preferences
func calculateActivityScore(activities1, activities2 string) int {
	if activities1 == "" || activities2 == "" {
		return 0
	}
	
	return calculateEnhancedPreferenceSimilarity(activities1, activities2)
}

// calculateLookingForScore calculates score based on relationship goals compatibility
func calculateLookingForScore(looking1, looking2 string) int {
	if looking1 == "" || looking2 == "" {
		return 0
	}
	
	// Define compatibility matrix
	compatibility := map[string]map[string]int{
		"friendship": {
			"friendship":    100,
			"dating":        60,
			"relationship":  40,
			"marriage":      20,
		},
		"dating": {
			"friendship":    60,
			"dating":        100,
			"relationship":  80,
			"marriage":      60,
		},
		"relationship": {
			"friendship":    40,
			"dating":        80,
			"relationship":  100,
			"marriage":      90,
		},
		"marriage": {
			"friendship":    20,
			"dating":        60,
			"relationship":  90,
			"marriage":      100,
		},
	}
	
	// Normalize input
	looking1 = strings.ToLower(strings.TrimSpace(looking1))
	looking2 = strings.ToLower(strings.TrimSpace(looking2))
	
	score1, exists1 := compatibility[looking1]
	if !exists1 {
		// If not found in matrix, use string similarity
		return calculateStringSimilarity(looking1, looking2)
	}
	
	score2, exists2 := score1[looking2]
	if !exists2 {
		return calculateStringSimilarity(looking1, looking2)
	}
	
	return score2
}

// calculateEnhancedPreferenceSimilarity calculates similarity between preference strings
func calculateEnhancedPreferenceSimilarity(pref1, pref2 string) int {
	if pref1 == "" || pref2 == "" {
		return 0
	}
	
	pref1 = strings.ToLower(strings.TrimSpace(pref1))
	pref2 = strings.ToLower(strings.TrimSpace(pref2))
	
	// Split by common delimiters
	delimiters := []string{",", ";", "|", "&", "/"}
	
	// Replace delimiters with spaces for consistent splitting
	for _, delim := range delimiters {
		pref1 = strings.ReplaceAll(pref1, delim, " ")
		pref2 = strings.ReplaceAll(pref2, delim, " ")
	}
	
	// Split into individual preferences
	prefs1 := strings.Fields(pref1)
	prefs2 := strings.Fields(pref2)
	
	if len(prefs1) == 0 || len(prefs2) == 0 {
		return 0
	}
	
	// Calculate similarity using Jaccard index
	common := 0
	prefSet := make(map[string]bool)
	
	for _, pref := range prefs1 {
		prefSet[pref] = true
	}
	
	for _, pref := range prefs2 {
		if prefSet[pref] {
			common++
		}
	}
	
	totalUnique := len(prefSet)
	for _, pref := range prefs2 {
		if !prefSet[pref] {
			totalUnique++
		}
	}
	
	if totalUnique == 0 {
		return 0
	}
	
	similarity := float64(common) / float64(totalUnique)
	return int(similarity * 100)
}

// GetMatchRecommendations returns enhanced match recommendations
func GetMatchRecommendations(currentUserID uint, profiles []models.Profile, limit int) []models.Profile {
	if len(profiles) == 0 {
		return []models.Profile{}
	}
	
	// Find current user's profile
	var currentProfile models.Profile
	found := false
	for _, profile := range profiles {
		if profile.UserID == currentUserID {
			currentProfile = profile
			found = true
			break
		}
	}
	
	if !found {
		return []models.Profile{}
	}
	
	// Calculate compatibility scores for all profiles
	type ScoredProfile struct {
		Profile models.Profile
		Score   EnhancedMatchScore
	}
	
	scoredProfiles := make([]ScoredProfile, 0, len(profiles)-1)
	
	for _, profile := range profiles {
		if profile.UserID == currentUserID {
			continue // Skip current user
		}
		
		score := CalculateEnhancedCompatibility(currentProfile, profile)
		scoredProfiles = append(scoredProfiles, ScoredProfile{
			Profile: profile,
			Score:   score,
		})
	}
	
	// Sort by total score (descending)
	for i := 0; i < len(scoredProfiles)-1; i++ {
		for j := i + 1; j < len(scoredProfiles); j++ {
			if scoredProfiles[i].Score.TotalScore < scoredProfiles[j].Score.TotalScore {
				scoredProfiles[i], scoredProfiles[j] = scoredProfiles[j], scoredProfiles[i]
			}
		}
	}
	
	// Return top N profiles
	result := make([]models.Profile, 0, limit)
	for i := 0; i < len(scoredProfiles) && i < limit; i++ {
		result = append(result, scoredProfiles[i].Profile)
	}
	
	return result
}

// GetCompatibilityBreakdown returns detailed breakdown of compatibility between two users
func GetCompatibilityBreakdown(profile1, profile2 models.Profile) map[string]interface{} {
	score := CalculateEnhancedCompatibility(profile1, profile2)
	
	return map[string]interface{}{
		"total_score":      score.TotalScore,
		"compatibility":    score.Compatibility,
		"breakdown": map[string]int{
			"location":   score.LocationScore,
			"interests":  score.InterestScore,
			"music":      score.MusicScore,
			"food":       score.FoodScore,
			"activities": score.ActivityScore,
			"goals":      score.LookingForScore,
			"distance":   score.DistanceScore,
		},
		"interpretation": getScoreInterpretation(score.TotalScore),
	}
}

// getScoreInterpretation provides a human-readable interpretation of the score
func getScoreInterpretation(score int) string {
	switch {
	case score >= 90:
		return "Excellent match! Highly compatible across all dimensions."
	case score >= 80:
		return "Great match! Strong compatibility in most areas."
	case score >= 70:
		return "Good match! Solid compatibility with some shared interests."
	case score >= 60:
		return "Decent match! Some common ground worth exploring."
	case score >= 50:
		return "Potential match! Might share some interests."
	default:
		return "Limited compatibility. Consider other matches first."
	}
}