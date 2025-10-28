package scripts

import (
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"time"

	"matchme/backend/models"
	"matchme/backend/utils"
	"matchme/database"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// Comprehensive test data with 100+ users
var testUsers = []struct {
	Email     string
	Password  string
	FirstName string
	LastName  string
	Bio       string
	Location  string
	Interests []string
	Music     []string
	Food      []string
	Activities []string
	LookingFor []string
}{
	// Tech Professionals
	{"alex.chen@tech.com", "password123", "Alex", "Chen", "Software engineer passionate about AI and machine learning", "San Francisco, CA", []string{"coding", "AI", "gaming", "hiking"}, []string{"electronic", "jazz", "classical"}, []string{"sushi", "ramen", "vegan"}, []string{"hackathons", "conferences", "rock climbing"}, []string{"tech professionals", "AI enthusiasts", "gamers"}},
	{"sarah.johnson@dev.com", "password123", "Sarah", "Johnson", "Full-stack developer who loves building web apps", "Seattle, WA", []string{"web development", "photography", "yoga"}, []string{"indie", "pop", "acoustic"}, []string{"mediterranean", "thai", "healthy"}, []string{"yoga", "photography", "travel"}, []string{"developers", "creative types", "health enthusiasts"}},
	{"mike.rodriguez@startup.com", "password123", "Mike", "Rodriguez", "Startup founder looking for co-founders and mentors", "Austin, TX", []string{"entrepreneurship", "networking", "fitness"}, []string{"rock", "hip-hop", "electronic"}, []string{"mexican", "bbq", "craft beer"}, []string{"networking events", "gym", "startup meetups"}, []string{"entrepreneurs", "investors", "mentors"}},
	
	// Creative Professionals
	{"emma.wilson@design.com", "password123", "Emma", "Wilson", "UI/UX designer who loves creating beautiful experiences", "New York, NY", []string{"design", "art", "travel", "coffee"}, []string{"indie", "folk", "electronic"}, []string{"italian", "french", "coffee"}, []string{"art galleries", "museums", "travel"}, []string{"designers", "artists", "travelers"}},
	{"james.brown@music.com", "password123", "James", "Brown", "Music producer and DJ looking for collaborators", "Los Angeles, CA", []string{"music production", "DJing", "concerts"}, []string{"electronic", "hip-hop", "jazz"}, []string{"street food", "sushi", "cocktails"}, []string{"concerts", "clubs", "music festivals"}, []string{"musicians", "DJs", "music lovers"}},
	{"lisa.garcia@art.com", "password123", "Lisa", "Garcia", "Visual artist and art teacher", "Portland, OR", []string{"painting", "sculpture", "teaching"}, []string{"classical", "world music", "ambient"}, []string{"organic", "vegetarian", "local"}, []string{"art studios", "galleries", "nature walks"}, []string{"artists", "teachers", "nature lovers"}},
	
	// Health & Fitness
	{"david.kim@fitness.com", "password123", "David", "Kim", "Personal trainer and nutritionist", "Denver, CO", []string{"fitness", "nutrition", "outdoor activities"}, []string{"workout music", "rock", "electronic"}, []string{"protein", "vegetables", "smoothies"}, []string{"gym", "hiking", "martial arts"}, []string{"fitness enthusiasts", "health conscious", "outdoor lovers"}},
	{"maria.silva@wellness.com", "password123", "Maria", "Silva", "Yoga instructor and meditation teacher", "Boulder, CO", []string{"yoga", "meditation", "mindfulness"}, []string{"ambient", "classical", "nature sounds"}, []string{"plant-based", "organic", "tea"}, []string{"yoga studios", "nature", "retreats"}, []string{"yogis", "meditators", "spiritual seekers"}},
	{"tom.anderson@running.com", "password123", "Tom", "Anderson", "Marathon runner and running coach", "Boston, MA", []string{"running", "marathons", "coaching"}, []string{"upbeat", "rock", "electronic"}, []string{"carbs", "protein", "hydration"}, []string{"running trails", "races", "gym"}, []string{"runners", "athletes", "coaches"}},
	
	// Food & Culinary
	{"chef.anna@culinary.com", "password123", "Anna", "Martinez", "Professional chef and food blogger", "Chicago, IL", []string{"cooking", "food photography", "travel"}, []string{"jazz", "latin", "world music"}, []string{"everything", "experimental", "local"}, []string{"cooking classes", "food tours", "restaurants"}, []string{"chefs", "food lovers", "travelers"}},
	{"baker.chris@bakery.com", "password123", "Chris", "Taylor", "Artisan baker and pastry chef", "San Diego, CA", []string{"baking", "pastry", "coffee"}, []string{"jazz", "classical", "indie"}, []string{"fresh bread", "pastries", "coffee"}, []string{"bakeries", "coffee shops", "markets"}, []string{"bakers", "coffee lovers", "food artisans"}},
	
	// Outdoor & Adventure
	{"hiker.sam@outdoor.com", "password123", "Sam", "Wilson", "Outdoor enthusiast and hiking guide", "Salt Lake City, UT", []string{"hiking", "camping", "photography"}, []string{"folk", "acoustic", "nature sounds"}, []string{"trail mix", "dehydrated", "local"}, []string{"mountains", "trails", "camping"}, []string{"hikers", "outdoor lovers", "adventurers"}},
	{"climber.jess@rock.com", "password123", "Jess", "Thompson", "Rock climber and adventure photographer", "Moab, UT", []string{"rock climbing", "photography", "adventure"}, []string{"rock", "electronic", "indie"}, []string{"energy bars", "water", "local"}, []string{"climbing gyms", "outdoor walls", "adventure"}, []string{"climbers", "adventurers", "photographers"}},
	
	// Gaming & Tech
	{"gamer.ryan@esports.com", "password123", "Ryan", "Lee", "Professional gamer and streamer", "Las Vegas, NV", []string{"gaming", "streaming", "esports"}, []string{"electronic", "rock", "hip-hop"}, []string{"energy drinks", "pizza", "snacks"}, []string{"gaming tournaments", "streaming", "LAN parties"}, []string{"gamers", "streamers", "esports players"}},
	{"dev.amy@indie.com", "password123", "Amy", "Chen", "Indie game developer and pixel artist", "Portland, OR", []string{"game development", "pixel art", "retro gaming"}, []string{"chiptune", "electronic", "indie"}, []string{"ramen", "boba", "asian"}, []string{"game jams", "art galleries", "retro gaming"}, []string{"game developers", "artists", "retro gamers"}},
	
	// Music & Entertainment
	{"musician.jake@band.com", "password123", "Jake", "Rodriguez", "Guitarist and songwriter in a local band", "Nashville, TN", []string{"music", "songwriting", "performing"}, []string{"rock", "blues", "folk"}, []string{"bbq", "whiskey", "local"}, []string{"concerts", "open mics", "recording studios"}, []string{"musicians", "songwriters", "music lovers"}},
	{"dj.sophia@nightlife.com", "password123", "Sophia", "Kumar", "DJ and nightlife promoter", "Miami, FL", []string{"DJing", "nightlife", "music production"}, []string{"electronic", "house", "techno"}, []string{"cocktails", "tapas", "late night"}, []string{"clubs", "festivals", "parties"}, []string{"DJs", "party people", "music producers"}},
	
	// Academic & Research
	{"prof.michael@university.com", "password123", "Michael", "Johnson", "Physics professor and researcher", "Cambridge, MA", []string{"physics", "research", "teaching"}, []string{"classical", "jazz", "ambient"}, []string{"coffee", "sandwiches", "wine"}, []string{"libraries", "conferences", "museums"}, []string{"academics", "researchers", "intellectuals"}},
	{"grad.student@phd.com", "password123", "Rachel", "Davis", "PhD student in psychology", "Berkeley, CA", []string{"psychology", "research", "writing"}, []string{"indie", "folk", "classical"}, []string{"coffee", "healthy", "vegetarian"}, []string{"libraries", "coffee shops", "research"}, []string{"grad students", "researchers", "academics"}},
	
	// Business & Finance
	{"banker.mark@finance.com", "password123", "Mark", "Williams", "Investment banker and financial advisor", "New York, NY", []string{"finance", "investing", "networking"}, []string{"jazz", "classical", "electronic"}, []string{"fine dining", "wine", "steak"}, []string{"networking events", "golf", "wine tastings"}, []string{"professionals", "investors", "entrepreneurs"}},
	{"consultant.lisa@strategy.com", "password123", "Lisa", "Anderson", "Management consultant and strategy expert", "Chicago, IL", []string{"strategy", "consulting", "travel"}, []string{"pop", "electronic", "jazz"}, []string{"business lunches", "international", "wine"}, []string{"business events", "travel", "networking"}, []string{"consultants", "executives", "professionals"}},
	
	// Add more users to reach 100+
	{"user1@example.com", "password123", "User", "One", "Looking for meaningful connections", "Phoenix, AZ", []string{"reading", "movies", "coffee"}, []string{"pop", "rock", "indie"}, []string{"italian", "mexican", "asian"}, []string{"book clubs", "movie nights", "coffee shops"}, []string{"readers", "movie lovers", "coffee enthusiasts"}},
	{"user2@example.com", "password123", "User", "Two", "Love outdoor activities and adventure", "Tucson, AZ", []string{"hiking", "biking", "photography"}, []string{"rock", "electronic", "folk"}, []string{"healthy", "local", "organic"}, []string{"trails", "parks", "outdoor events"}, []string{"outdoor lovers", "adventurers", "photographers"}},
	{"user3@example.com", "password123", "User", "Three", "Tech enthusiast and early adopter", "San Jose, CA", []string{"technology", "gadgets", "innovation"}, []string{"electronic", "ambient", "indie"}, []string{"sushi", "fusion", "tech food"}, []string{"tech meetups", "conferences", "startups"}, []string{"tech enthusiasts", "innovators", "early adopters"}},
	{"user4@example.com", "password123", "User", "Four", "Art lover and creative soul", "Santa Fe, NM", []string{"art", "painting", "sculpture"}, []string{"classical", "world music", "ambient"}, []string{"organic", "local", "artisanal"}, []string{"galleries", "museums", "art studios"}, []string{"artists", "art lovers", "creatives"}},
	{"user5@example.com", "password123", "User", "Five", "Fitness enthusiast and health coach", "Albuquerque, NM", []string{"fitness", "nutrition", "wellness"}, []string{"workout music", "electronic", "rock"}, []string{"protein", "vegetables", "smoothies"}, []string{"gym", "yoga", "wellness events"}, []string{"fitness enthusiasts", "health coaches", "wellness seekers"}},
}

// Additional locations for variety
var locations = []string{
	"San Francisco, CA", "Los Angeles, CA", "San Diego, CA", "Sacramento, CA", "Fresno, CA",
	"New York, NY", "Buffalo, NY", "Rochester, NY", "Syracuse, NY", "Albany, NY",
	"Chicago, IL", "Springfield, IL", "Peoria, IL", "Rockford, IL", "Aurora, IL",
	"Phoenix, AZ", "Tucson, AZ", "Mesa, AZ", "Chandler, AZ", "Scottsdale, AZ",
	"Houston, TX", "San Antonio, TX", "Dallas, TX", "Austin, TX", "Fort Worth, TX",
	"Philadelphia, PA", "Pittsburgh, PA", "Allentown, PA", "Erie, PA", "Reading, PA",
	"San Antonio, TX", "Dallas, TX", "Austin, TX", "Fort Worth, TX", "El Paso, TX",
	"Columbus, OH", "Cleveland, OH", "Cincinnati, OH", "Toledo, OH", "Akron, OH",
	"Charlotte, NC", "Raleigh, NC", "Greensboro, NC", "Durham, NC", "Winston-Salem, NC",
	"Detroit, MI", "Grand Rapids, MI", "Warren, MI", "Sterling Heights, MI", "Lansing, MI",
	"Jacksonville, FL", "Miami, FL", "Tampa, FL", "Orlando, FL", "St. Petersburg, FL",
	"Indianapolis, IN", "Fort Wayne, IN", "Evansville, IN", "South Bend, IN", "Carmel, IN",
	"Seattle, WA", "Spokane, WA", "Tacoma, WA", "Vancouver, WA", "Bellevue, WA",
	"Denver, CO", "Colorado Springs, CO", "Aurora, CO", "Fort Collins, CO", "Lakewood, CO",
	"Washington, DC", "Baltimore, MD", "Frederick, MD", "Rockville, MD", "Gaithersburg, MD",
	"Boston, MA", "Worcester, MA", "Springfield, MA", "Cambridge, MA", "Lowell, MA",
	"Memphis, TN", "Nashville, TN", "Knoxville, TN", "Chattanooga, TN", "Clarksville, TN",
	"Portland, OR", "Salem, OR", "Eugene, OR", "Gresham, OR", "Hillsboro, OR",
	"Oklahoma City, OK", "Tulsa, OK", "Norman, OK", "Broken Arrow, OK", "Lawton, OK",
	"Las Vegas, NV", "Henderson, NV", "Reno, NV", "North Las Vegas, NV", "Sparks, NV",
	"Louisville, KY", "Lexington, KY", "Bowling Green, KY", "Owensboro, KY", "Covington, KY",
	"Milwaukee, WI", "Madison, WI", "Green Bay, WI", "Kenosha, WI", "Racine, WI",
	"Albuquerque, NM", "Las Cruces, NM", "Rio Rancho, NM", "Santa Fe, NM", "Roswell, NM",
	"Tucson, AZ", "Mesa, AZ", "Chandler, AZ", "Scottsdale, AZ", "Glendale, AZ",
	"Atlanta, GA", "Augusta, GA", "Columbus, GA", "Savannah, GA", "Athens, GA",
	"Kansas City, MO", "St. Louis, MO", "Springfield, MO", "Independence, MO", "Columbia, MO",
	"New Orleans, LA", "Baton Rouge, LA", "Shreveport, LA", "Lafayette, LA", "Lake Charles, LA",
	"Cleveland, OH", "Cincinnati, OH", "Toledo, OH", "Akron, OH", "Dayton, OH",
	"Minneapolis, MN", "Saint Paul, MN", "Rochester, MN", "Duluth, MN", "Bloomington, MN",
	"Honolulu, HI", "Pearl City, HI", "Hilo, HI", "Kailua, HI", "Kaneohe, HI",
	"Anchorage, AK", "Fairbanks, AK", "Juneau, AK", "Sitka, AK", "Ketchikan, AK",
}

// Interest categories for random generation
var interestCategories = map[string][]string{
	"hobbies": {"reading", "writing", "photography", "painting", "drawing", "sculpture", "music", "singing", "dancing", "acting", "theater", "movies", "gaming", "board games", "puzzles", "gardening", "cooking", "baking", "crafts", "knitting", "sewing", "woodworking", "pottery", "jewelry making", "collecting", "antiques", "coins", "stamps", "comics", "books"},
	"sports": {"running", "cycling", "swimming", "hiking", "climbing", "yoga", "pilates", "dancing", "martial arts", "boxing", "tennis", "golf", "basketball", "soccer", "football", "baseball", "volleyball", "badminton", "table tennis", "skiing", "snowboarding", "surfing", "skateboarding", "roller skating", "ice skating", "gymnastics", "weightlifting", "crossfit", "fitness", "aerobics"},
	"tech": {"programming", "web development", "mobile development", "AI", "machine learning", "data science", "cybersecurity", "gaming", "streaming", "podcasting", "blogging", "vlogging", "social media", "digital marketing", "graphic design", "video editing", "photography", "drones", "robotics", "electronics", "3D printing", "VR", "AR", "blockchain", "cryptocurrency"},
	"outdoor": {"hiking", "camping", "backpacking", "rock climbing", "mountain biking", "kayaking", "canoeing", "fishing", "hunting", "bird watching", "nature photography", "gardening", "farming", "beekeeping", "outdoor cooking", "stargazing", "astronomy", "geocaching", "orienteering", "survival skills", "bushcraft", "wildlife", "conservation", "environmentalism"},
	"social": {"networking", "volunteering", "community service", "mentoring", "teaching", "coaching", "public speaking", "debate", "politics", "activism", "charity work", "fundraising", "event planning", "party planning", "hosting", "entertaining", "social media", "online communities", "forums", "discussion groups"},
}

var musicGenres = []string{"rock", "pop", "jazz", "classical", "electronic", "hip-hop", "country", "folk", "blues", "reggae", "latin", "world music", "ambient", "indie", "alternative", "metal", "punk", "funk", "soul", "R&B", "gospel", "opera", "choral", "instrumental", "acoustic", "symphonic", "orchestral", "chamber music", "baroque", "romantic", "modern", "contemporary"}

var foodTypes = []string{"italian", "mexican", "chinese", "japanese", "thai", "indian", "french", "mediterranean", "greek", "spanish", "german", "russian", "korean", "vietnamese", "lebanese", "turkish", "moroccan", "ethiopian", "brazilian", "peruvian", "american", "bbq", "seafood", "vegetarian", "vegan", "organic", "local", "farm-to-table", "fusion", "street food", "fine dining", "casual dining", "fast food", "comfort food", "healthy", "raw food", "paleo", "keto", "gluten-free", "dairy-free"}

var activities = []string{"concerts", "festivals", "museums", "galleries", "theater", "comedy shows", "sports events", "gaming tournaments", "book clubs", "wine tastings", "cooking classes", "dance classes", "yoga classes", "fitness classes", "language exchange", "trivia nights", "escape rooms", "board game nights", "movie nights", "hiking groups", "running clubs", "cycling groups", "photography walks", "art workshops", "pottery classes", "music lessons", "volunteer work", "community events", "networking events", "conferences", "workshops", "seminars", "retreats", "travel groups", "adventure tours", "food tours", "city tours", "ghost tours", "pub crawls", "bar hopping", "club nights"}

var lookingFor = []string{"friendship", "romance", "networking", "mentorship", "collaboration", "adventure", "travel companions", "workout partners", "study groups", "hobby groups", "professional connections", "creative partnerships", "business partnerships", "dating", "serious relationship", "casual dating", "marriage", "family", "community", "support", "guidance", "inspiration", "motivation", "challenge", "growth", "learning", "teaching", "sharing", "exploring", "discovering"}

// SeedComprehensiveData seeds the database with 100+ diverse users
func SeedComprehensiveData(db *gorm.DB) error {
	log.Println("Starting comprehensive data seeding...")

	// Clear existing data
	if err := clearExistingData(db); err != nil {
		return fmt.Errorf("failed to clear existing data: %v", err)
	}

	// Create users from predefined test data
	for _, userData := range testUsers {
		if err := createUserWithProfile(db, userData); err != nil {
			log.Printf("Failed to create user %s: %v", userData.Email, err)
			continue
		}
	}

	// Generate additional random users to reach 100+
	remainingUsers := 100 - len(testUsers)
	for i := 0; i < remainingUsers; i++ {
		userData := generateRandomUser(i + len(testUsers) + 1)
		if err := createUserWithProfile(db, userData); err != nil {
			log.Printf("Failed to create random user %d: %v", i+1, err)
			continue
		}
	}

	log.Printf("Successfully seeded %d users", 100)
	return nil
}

func clearExistingData(db *gorm.DB) error {
	// Delete in reverse order of dependencies
	if err := db.Exec("DELETE FROM connections").Error; err != nil {
		return err
	}
	if err := db.Exec("DELETE FROM profiles").Error; err != nil {
		return err
	}
	if err := db.Exec("DELETE FROM users").Error; err != nil {
		return err
	}
	return nil
}

func createUserWithProfile(db *gorm.DB, userData struct {
	Email       string
	Password    string
	FirstName   string
	LastName    string
	Bio         string
	Location    string
	Interests   []string
	Music       []string
	Food        []string
	Activities  []string
	LookingFor  []string
}) error {
	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(userData.Password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	// Create user
	user := models.User{
		Email:        userData.Email,
		PasswordHash: string(hashedPassword),
	}

	if err := db.Create(&user).Error; err != nil {
		return err
	}

	// Convert slices to JSON strings
	interestsJSON, _ := json.Marshal(userData.Interests)
	musicJSON, _ := json.Marshal(userData.Music)
	foodJSON, _ := json.Marshal(userData.Food)
	activitiesJSON, _ := json.Marshal(userData.Activities)
	lookingForJSON, _ := json.Marshal(userData.LookingFor)

	// Create profile
	profile := models.Profile{
		UserID:     user.ID,
		FirstName:  userData.FirstName,
		LastName:   userData.LastName,
		Bio:        userData.Bio,
		Location:   userData.Location,
		Interests:  string(interestsJSON),
		Music:      string(musicJSON),
		Food:       string(foodJSON),
		Activities: string(activitiesJSON),
		LookingFor: string(lookingForJSON),
		AvatarURL:  "", // Will be set to placeholder later
	}

	return db.Create(&profile).Error
}

func generateRandomUser(userNum int) struct {
	Email       string
	Password    string
	FirstName   string
	LastName    string
	Bio         string
	Location    string
	Interests   []string
	Music       []string
	Food        []string
	Activities  []string
	LookingFor  []string
} {
	rand.Seed(time.Now().UnixNano() + int64(userNum))

	// Generate random data
	firstName := generateRandomName("first")
	lastName := generateRandomName("last")
	location := locations[rand.Intn(len(locations))]
	
	// Generate interests from different categories
	interests := generateRandomInterests()
	music := generateRandomMusic()
	food := generateRandomFood()
	activities := generateRandomActivities()
	lookingFor := generateRandomLookingFor()

	// Generate bio based on interests
	bio := generateBioFromInterests(interests, firstName)

	return struct {
		Email       string
		Password    string
		FirstName   string
		LastName    string
		Bio         string
		Location    string
		Interests   []string
		Music       []string
		Food        []string
		Activities  []string
		LookingFor  []string
	}{
		Email:       fmt.Sprintf("user%d@example.com", userNum),
		Password:    "password123",
		FirstName:   firstName,
		LastName:    lastName,
		Bio:         bio,
		Location:    location,
		Interests:   interests,
		Music:       music,
		Food:        food,
		Activities:  activities,
		LookingFor:  lookingFor,
	}
}

func generateRandomName(nameType string) string {
	firstNames := []string{"Alex", "Sam", "Jordan", "Taylor", "Casey", "Morgan", "Riley", "Avery", "Quinn", "Blake", "Cameron", "Drew", "Emery", "Finley", "Hayden", "Jamie", "Kendall", "Logan", "Parker", "Reese", "Sage", "Skyler", "Spencer", "Sydney", "Tatum"}
	lastNames := []string{"Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson", "White", "Harris"}
	
	if nameType == "first" {
		return firstNames[rand.Intn(len(firstNames))]
	}
	return lastNames[rand.Intn(len(lastNames))]
}

func generateRandomInterests() []string {
	var interests []string
	categories := []string{"hobbies", "sports", "tech", "outdoor", "social"}
	
	// Pick 3-6 random interests from different categories
	numInterests := rand.Intn(4) + 3
	for i := 0; i < numInterests; i++ {
		category := categories[rand.Intn(len(categories))]
		interest := interestCategories[category][rand.Intn(len(interestCategories[category]))]
		
		// Avoid duplicates
		duplicate := false
		for _, existing := range interests {
			if existing == interest {
				duplicate = true
				break
			}
		}
		if !duplicate {
			interests = append(interests, interest)
		}
	}
	
	return interests
}

func generateRandomMusic() []string {
	var music []string
	numGenres := rand.Intn(3) + 2 // 2-4 genres
	for i := 0; i < numGenres; i++ {
		genre := musicGenres[rand.Intn(len(musicGenres))]
		duplicate := false
		for _, existing := range music {
			if existing == genre {
				duplicate = true
				break
			}
		}
		if !duplicate {
			music = append(music, genre)
		}
	}
	return music
}

func generateRandomFood() []string {
	var food []string
	numTypes := rand.Intn(3) + 2 // 2-4 types
	for i := 0; i < numTypes; i++ {
		foodType := foodTypes[rand.Intn(len(foodTypes))]
		duplicate := false
		for _, existing := range food {
			if existing == foodType {
				duplicate = true
				break
			}
		}
		if !duplicate {
			food = append(food, foodType)
		}
	}
	return food
}

func generateRandomActivities() []string {
	var activities []string
	numActivities := rand.Intn(4) + 2 // 2-5 activities
	for i := 0; i < numActivities; i++ {
		activity := activities[rand.Intn(len(activities))]
		duplicate := false
		for _, existing := range activities {
			if existing == activity {
				duplicate = true
				break
			}
		}
		if !duplicate {
			activities = append(activities, activity)
		}
	}
	return activities
}

func generateRandomLookingFor() []string {
	var lookingFor []string
	numTypes := rand.Intn(3) + 2 // 2-4 types
	for i := 0; i < numTypes; i++ {
		lookingType := lookingFor[rand.Intn(len(lookingFor))]
		duplicate := false
		for _, existing := range lookingFor {
			if existing == lookingType {
				duplicate = true
				break
			}
		}
		if !duplicate {
			lookingFor = append(lookingFor, lookingType)
		}
	}
	return lookingFor
}

func generateBioFromInterests(interests []string, firstName string) string {
	bioTemplates := []string{
		"Hi, I'm %s! I'm passionate about %s and %s. Looking to connect with like-minded people!",
		"Hello! I'm %s and I love %s, %s, and %s. Always up for new adventures and experiences.",
		"Hey there! I'm %s, a %s and %s enthusiast. Excited to meet new people and share experiences!",
		"Hi! I'm %s. I enjoy %s, %s, and %s. Looking forward to meaningful connections!",
		"Hello! I'm %s and I'm into %s and %s. Always looking to learn and grow with others!",
	}
	
	template := bioTemplates[rand.Intn(len(bioTemplates))]
	
	if len(interests) >= 2 {
		return fmt.Sprintf(template, firstName, interests[0], interests[1])
	} else if len(interests) >= 1 {
		return fmt.Sprintf("Hi, I'm %s! I'm passionate about %s. Looking to connect with like-minded people!", firstName, interests[0])
	}
	
	return fmt.Sprintf("Hi, I'm %s! Looking to connect with interesting people!", firstName)
}
