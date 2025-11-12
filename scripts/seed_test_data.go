package scripts

import (
	"log"
	"matchme/backend/models"

	"gorm.io/gorm"
)

func SeedTestData(db *gorm.DB) error {
	log.Println("Seeding test data...")

	// Create test users with obviously matching and non-matching profiles
	users := []struct {
		email    string
		password string
		profile  models.Profile
	}{
		// Good match examples (same location, similar interests)
		{
			email:    "alice@example.com",
			password: "password123",
			profile: models.Profile{
				FirstName:  "Alice",
				LastName:   "Smith",
				Bio:        "Love hiking and outdoor activities",
				Location:   "New York",
				Interests:  "hiking,reading,music",
				Music:      "rock,pop",
				Food:       "italian,vegetarian",
				Activities: "hiking,yoga",
				LookingFor: "Someone who loves nature",
				AvatarURL:  "https://api.dicebear.com/7.x/avataaars/svg?seed=Alice-Smith",
			},
		},
		{
			email:    "bob@example.com", 
			password: "password123",
			profile: models.Profile{
				FirstName:  "Bob",
				LastName:   "Johnson",
				Bio:        "Enjoy hiking and outdoor adventures",
				Location:   "New York",
				Interests:  "hiking,photography,travel",
				Music:      "rock,indie",
				Food:       "vegetarian,mediterranean",
				Activities: "hiking,photography",
				LookingFor: "Adventure partner",
				AvatarURL:  "https://api.dicebear.com/7.x/avataaars/svg?seed=Bob-Johnson",
			},
		},
		// Poor match examples (different location, different interests)
		{
			email:    "charlie@example.com",
			password: "password123", 
			profile: models.Profile{
				FirstName:  "Charlie",
				LastName:   "Brown",
				Bio:        "Indoor person who loves movies",
				Location:   "Los Angeles", 
				Interests:  "movies,gaming",
				Music:      "electronic",
				Food:       "fastfood",
				Activities: "gaming,netflix",
				LookingFor: "Gaming buddy",
				AvatarURL:  "https://api.dicebear.com/7.x/avataaars/svg?seed=Charlie-Brown",
			},
		},
		{
			email:    "diana@example.com",
			password: "password123",
			profile: models.Profile{
				FirstName:  "Diana",
				LastName:   "Prince",
				Bio:        "Fitness enthusiast and health conscious",
				Location:   "Miami",
				Interests:  "fitness,health,nutrition",
				Music:      "hiphop,workout",
				Food:       "healthy,organic",
				Activities: "gym,running",
				LookingFor: "Fitness partner",
				AvatarURL:  "https://api.dicebear.com/7.x/avataaars/svg?seed=Diana-Prince",
			},
		},
	}

	for _, userData := range users {
		// Check if user already exists
		var existingUser models.User
		if err := db.Where("email = ?", userData.email).First(&existingUser).Error; err == nil {
			log.Printf("User %s already exists, skipping", userData.email)
			continue
		}

		// Create user
		user := models.User{
			Email: userData.email,
			PasswordHash: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi", // "password" hashed
		}
		
		if err := db.Create(&user).Error; err != nil {
			log.Printf("Failed to create user %s: %v", userData.email, err)
			continue
		}

		// Create profile
		profile := userData.profile
		profile.UserID = user.ID
		
		if err := db.Create(&profile).Error; err != nil {
			log.Printf("Failed to create profile for user %s: %v", userData.email, err)
		} else {
			log.Printf("Created user: %s with profile", userData.email)
		}
	}

	log.Println("Test data seeding completed!")
	return nil
}