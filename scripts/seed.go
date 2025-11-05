package scripts

import (
	"encoding/json"
	"fmt"
	"log"
	"matchme/backend/models"
	"matchme/backend/utils"
	"math/rand"
	"time"

	"gorm.io/gorm"
)

// Finnish cities for realistic location data
var finnishCities = []string{
	"Helsinki", "Espoo", "Tampere", "Vantaa", "Oulu", 
	"Turku", "Jyväskylä", "Lahti", "Kuopio", "Pori",
	"Lappeenranta", "Vaasa", "Kotka", "Joensuu", "Hämeenlinna",
	"Porvoo", "Mikkeli", "Hyvinkää", "Nurmijärvi", "Järvenpää",
}

// Sample interests data
var sampleInterests = []string{
	"Photography", "Hiking", "Reading", "Cooking", "Travel",
	"Music", "Sports", "Art", "Gaming", "Dancing",
	"Yoga", "Cycling", "Swimming", "Writing", "Painting",
	"Movies", "Theater", "Fashion", "Technology", "Science",
}

// Sample music genres
var musicGenres = []string{
	"Rock", "Pop", "Jazz", "Classical", "Electronic",
	"Hip Hop", "R&B", "Country", "Indie", "Metal",
	"Folk", "Blues", "Reggae", "Punk", "Soul",
}

// Sample food preferences
var foodTypes = []string{
	"Italian", "Japanese", "Mexican", "Thai", "Indian",
	"French", "Chinese", "Greek", "Spanish", "Vietnamese",
	"Korean", "Mediterranean", "Vegetarian", "Vegan", "Street Food",
}

// Sample activities
var activities = []string{
	"Hiking", "Board Games", "Concerts", "Museums", "Coffee Shops",
	"Cooking Classes", "Dancing", "Sports Events", "Travel", "Photography",
	"Art Exhibitions", "Reading Clubs", "Yoga", "Running", "Swimming",
}

// Sample looking for options
var lookingForOptions = []string{
	"Friendship", "Dating", "Networking", "Activity Partners",
	"Travel Buddies", "Learning Partners", "Business Connections",
}

// SeedTestData seeds the database with test users
func SeedTestData(db *gorm.DB) error {
	log.Println("Seeding test data...")

	// Create test users
	users := generateTestUsers(100)

	// Create users in database
	for _, user := range users {
		// Create user account
		if err := db.Create(&user.User).Error; err != nil {
			return fmt.Errorf("failed to create user: %w", err)
		}

		// Create profile
		profile := user.Profile
		profile.UserID = user.User.ID
		if err := db.Create(&profile).Error; err != nil {
			return fmt.Errorf("failed to create profile: %w", err)
		}
	}

	log.Printf("Successfully seeded %d test users", len(users))
	return nil
}

// TestUser represents a complete test user with both User and Profile
type TestUser struct {
	User    models.User
	Profile models.Profile
}

// generateTestUsers creates realistic test users based on prototype data
func generateTestUsers(count int) []TestUser {
	rand.Seed(time.Now().UnixNano())
	var users []TestUser

	// Sample names from the prototype
	firstNames := []string{
		"Alex", "Jules", "Markus", "Aisha", "Taylor", "Chris", "Sam", "Lisa", 
		"Mike", "Sarah", "Tom", "Emma", "David", "Rachel", "Kevin", "Olivia",
		"Daniel", "Sophia", "Brian", "Nina", "Carlos", "Maya", "Leo", "Zoe",
		"Lena", "Marcus", "Nora", "Oscar", "Piper", "Quinn", "Riley", "Uma",
	}

	lastNames := []string{
		"Boardgame", "Music", "Dev", "Hiking", "Swift", "Runner", "Reader",
		"Chef", "Artist", "Gardener", "Traveler", "Musician", "Yogi", "Gamer",
		"Dancer", "Photographer", "Writer", "Surfer", "Scientist", "Potter",
		"Astronomer", "Volunteer", "Explorer", "Creator",
	}

	bios := []string{
		"Loves board games 🎲", "Into gigs & vinyl 🎵", "Tech/professional interests 💻",
		"Outdoor activities 🥾", "Singer-songwriter 🎤", "Mountain lover ⛰️",
		"Marathon enthusiast 🏃‍♂️", "Book club organizer 📚", "Home cook & foodie 👨‍🍳",
		"Painter & illustrator 🎨", "Plant lover 🌱", "Adventure seeker ✈️",
		"Guitarist & composer 🎸", "Yoga instructor 🧘‍♀️", "Video game streamer 🎮",
		"Contemporary dancer 💃", "Portrait photographer 📷", "Poet & novelist ✍️",
		"Beach & wave rider 🏄‍♂️", "Research biologist 🔬", "Spanish cuisine expert 🥘",
		"Keraamikko 🏺", "Stargazer & telescope fan 🔭", "Community activist ❤️",
	}

	for i := 0; i < count; i++ {
		firstName := firstNames[rand.Intn(len(firstNames))]
		lastName := lastNames[rand.Intn(len(lastNames))]
		email := fmt.Sprintf("%s.%s%d@example.com", 
			firstName, lastName, rand.Intn(1000))

		// Create user
		passwordHash, _ := utils.HashPassword("password123")
		user := models.User{
			Email:        email,
			PasswordHash: passwordHash,
		}

		// Create profile
		profile := models.Profile{
			FirstName:  firstName,
			LastName:   lastName,
			Bio:        bios[rand.Intn(len(bios))],
			Location:   finnishCities[rand.Intn(len(finnishCities))],
			Interests:  generateInterestsJSON(),
			Music:      generateCommaSeparatedList(musicGenres, 3),
			Food:       generateCommaSeparatedList(foodTypes, 3),
			Activities: generateCommaSeparatedList(activities, 4),
			LookingFor: generateLookingForJSON(),
			AvatarURL:  generateAvatarURL(firstName, lastName),
		}

		users = append(users, TestUser{
			User:    user,
			Profile: profile,
		})
	}

	return users
}

// generateInterestsJSON creates a JSON string for interests
func generateInterestsJSON() string {
	interests := models.InterestsData{
		Hobbies:     randomSelection(sampleInterests, 5),
		MusicGenres: randomSelection(musicGenres, 3),
		FoodTypes:   randomSelection(foodTypes, 3),
		Activities:  randomSelection(activities, 4),
	}

	jsonData, _ := json.Marshal(interests)
	return string(jsonData)
}

// generateLookingForJSON creates a JSON string for looking_for
func generateLookingForJSON() string {
	lookingFor := randomSelection(lookingForOptions, 2)
	jsonData, _ := json.Marshal(lookingFor)
	return string(jsonData)
}

// generateCommaSeparatedList creates a comma-separated string from a list
func generateCommaSeparatedList(source []string, count int) string {
	selected := randomSelection(source, count)
	result := ""
	for i, item := range selected {
		if i > 0 {
			result += ", "
		}
		result += item
	}
	return result
}

// generateAvatarURL creates a placeholder avatar URL
func generateAvatarURL(firstName, lastName string) string {
	// Using a placeholder service - in production, you might use Gravatar or similar
	return fmt.Sprintf("https://ui-avatars.com/api/?name=%s+%s&background=random", 
		firstName, lastName)
}

// randomSelection returns a random selection of items from a slice
func randomSelection(source []string, count int) []string {
	if count > len(source) {
		count = len(source)
	}

	// Create a copy to avoid modifying the original
	copySource := make([]string, len(source))
	copy(copySource, source)

	// Shuffle and take first count elements
	rand.Shuffle(len(copySource), func(i, j int) {
		copySource[i], copySource[j] = copySource[j], copySource[i]
	})

	return copySource[:count]
}