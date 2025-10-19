package utils

import (
	"matchme/backend/models"
	"math"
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
		score.InterestScore = 75 // Simplified score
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

	// Simple implementation - count common words
	// In a real application, you'd use more sophisticated string comparison
	commonCount := 0
	totalCount := 0

	// This is a simplified version - real implementation would be more complex
	if len(str1) > 0 && len(str2) > 0 {
		commonCount = 50 // Placeholder
		totalCount = 100
	}

	if totalCount == 0 {
		return 0
	}

	return (commonCount * 100) / totalCount
}

// CalculateDistanceScore calculates score based on geographical distance
func CalculateDistanceScore(lat1, lon1, lat2, lon2 float64) int {
	// Simplified distance calculation
	// In real implementation, use Haversine formula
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
	
	distance := R * c // Distance in kilometers
	return distance
}