package main

import (
	"matchme/backend/models"
	"matchme/backend/utils"
	"fmt"
	// "log"
)

func TestPoorMatches() {
	fmt.Println("=== TESTING POOR MATCH FILTERING ===")
	
	// Create obviously poor matches
	poorProfile1 := models.Profile{
		FirstName:        "Rock",
		LastName:         "Lover",
		Location:         "Helsinki",
		Latitude:         60.1699,
		Longitude:        24.9384,
		MaxDistance:      50,
		PreferredDistance: "25",
		Interests:        `{"hobbies":["rock music","guitar"],"music_genres":["rock","metal"],"food_types":["pizza","burger"],"activities":["concerts","gaming"]}`,
		Music:            "rock,metal",
		Food:             "pizza,burger",
		Activities:       "concerts,gaming",
		LookingFor:       `["music_buddies"]`,
	}
	
	poorProfile2 := models.Profile{
		FirstName:        "Jazz",
		LastName:         "Fan", 
		Location:         "Tampere",
		Latitude:         61.4991,
		Longitude:        23.7871,
		MaxDistance:      50,
		PreferredDistance: "25",
		Interests:        `{"hobbies":["jazz music","piano"],"music_genres":["jazz","classical"],"food_types":["sushi","vegetarian"],"activities":["reading","yoga"]}`,
		Music:            "jazz,classical",
		Food:             "sushi,vegetarian",
		Activities:       "reading,yoga",
		LookingFor:       `["quiet_connections"]`,
	}
	
	// Calculate match score
	score := utils.CalculateEnhancedMatchScore(poorProfile1, poorProfile2)
	fmt.Printf("Poor Match Score: %d/100\n", score.TotalScore)
	fmt.Printf("Location Score: %d (0 means too far)\n", score.LocationScore)
	
	if score.TotalScore < 30 || score.LocationScore == 0 {
		fmt.Println("✅ SUCCESS: Poor matches correctly filtered out")
	} else {
		fmt.Println("❌ FAIL: Poor matches should be filtered out")
	}
}

func TestGoodMatches() {
	fmt.Println("=== TESTING GOOD MATCH RECOMMENDATION ===")
	
	// Create obviously good matches
	goodProfile1 := models.Profile{
		FirstName:        "Music",
		LastName:         "Lover",
		Location:         "Helsinki", 
		Latitude:         60.1699,
		Longitude:        24.9384,
		MaxDistance:      50,
		PreferredDistance: "25",
		Interests:        `{"hobbies":["music","hiking"],"music_genres":["rock","jazz"],"food_types":["pizza","sushi"],"activities":["hiking","gaming"]}`,
		Music:            "rock,jazz",
		Food:             "pizza,sushi", 
		Activities:       "hiking,gaming",
		LookingFor:       `["friends","music_buddies"]`,
	}
	
	goodProfile2 := models.Profile{
		FirstName:        "Adventure",
		LastName:         "Seeker",
		Location:         "Helsinki",
		Latitude:         60.1699, 
		Longitude:        24.9384,
		MaxDistance:      50,
		PreferredDistance: "25",
		Interests:        `{"hobbies":["music","hiking"],"music_genres":["rock","jazz"],"food_types":["pizza","sushi"],"activities":["hiking","gaming"]}`,
		Music:            "rock,jazz",
		Food:             "pizza,sushi",
		Activities:       "hiking,gaming", 
		LookingFor:       `["friends","hiking_partners"]`,
	}
	
	// Calculate match score
	score := utils.CalculateEnhancedMatchScore(goodProfile1, goodProfile2)
	fmt.Printf("Good Match Score: %d/100\n", score.TotalScore)
	fmt.Printf("Location Score: %d\n", score.LocationScore)
	
	if score.TotalScore >= 30 && score.LocationScore > 0 {
		fmt.Println("✅ SUCCESS: Good matches correctly recommended")
	} else {
		fmt.Println("❌ FAIL: Good matches should be recommended") 
	}
}

func TestDistanceFiltering() {
	fmt.Println("=== TESTING DISTANCE FILTERING ===")
	
	// Test different distance scenarios
	closeProfile := models.Profile{
		FirstName:        "Close",
		LastName:         "User",
		Location:         "Helsinki",
		Latitude:         60.1699,
		Longitude:        24.9384,
		MaxDistance:      50,
		PreferredDistance: "10",
	}
	
	farProfile := models.Profile{
		FirstName:        "Far",
		LastName:         "User",
		Location:         "Tampere", 
		Latitude:         61.4991,
		Longitude:        23.7871,
		MaxDistance:      50,
		PreferredDistance: "10",
	}
	
	// Test distance calculation
	distance := utils.CalculateDistance(
		closeProfile.Latitude, closeProfile.Longitude,
		farProfile.Latitude, farProfile.Longitude,
	)
	
	fmt.Printf("Distance between Helsinki and Tampere: %.2f km\n", distance)
	
	// Test if within preferred distance
	if distance > 10 {
		fmt.Println("✅ SUCCESS: Distance filtering works - users too far apart")
	} else {
		fmt.Println("❌ FAIL: Distance calculation incorrect")
	}
}

func main() {
	fmt.Println("Running Matching Algorithm Tests...")
	fmt.Println("===================================")
	
	TestPoorMatches()
	fmt.Println()
	TestGoodMatches() 
	fmt.Println()
	TestDistanceFiltering()
	
	fmt.Println("===================================")
	fmt.Println("All tests completed!")
}