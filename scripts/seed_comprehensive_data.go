package scripts

import (
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"time"

	"matchme/backend/models"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// Comprehensive test data with 100 users using Finnish locations
var testUsers = []struct {
	Email      string
	Password   string
	FirstName  string
	LastName   string
	Bio        string
	Location   string
	Interests  []string
	Music      []string
	Food       []string
	Activities []string
	LookingFor []string
}{
	// Tech Professionals (21 users)
	{"alex.chen@tech.com", "password123", "Alex", "Chen", "Software engineer passionate about AI and machine learning", "Helsinki", []string{"coding", "AI", "gaming", "hiking"}, []string{"electronic", "jazz", "classical"}, []string{"sushi", "ramen", "vegan"}, []string{"hackathons", "conferences", "rock climbing"}, []string{"tech professionals", "AI enthusiasts", "gamers"}},
	{"sarah.johnson@dev.com", "password123", "Sarah", "Johnson", "Full-stack developer who loves building web apps", "Espoo", []string{"web development", "photography", "yoga"}, []string{"indie", "pop", "acoustic"}, []string{"mediterranean", "thai", "healthy"}, []string{"yoga", "photography", "travel"}, []string{"developers", "creative types", "health enthusiasts"}},
	{"mike.rodriguez@startup.com", "password123", "Mike", "Rodriguez", "Startup founder looking for co-founders and mentors", "Tampere", []string{"entrepreneurship", "networking", "fitness"}, []string{"rock", "hip-hop", "electronic"}, []string{"mexican", "bbq", "craft beer"}, []string{"networking events", "gym", "startup meetups"}, []string{"entrepreneurs", "investors", "mentors"}},
	{"emma.wilson@design.com", "password123", "Emma", "Wilson", "UI/UX designer who loves creating beautiful experiences", "Helsinki", []string{"design", "art", "travel", "coffee"}, []string{"indie", "folk", "electronic"}, []string{"italian", "french", "coffee"}, []string{"art galleries", "museums", "travel"}, []string{"designers", "artists", "travelers"}},
	{"james.brown@music.com", "password123", "James", "Brown", "Music producer and DJ looking for collaborators", "Vantaa", []string{"music production", "DJing", "concerts"}, []string{"electronic", "hip-hop", "jazz"}, []string{"street food", "sushi", "cocktails"}, []string{"concerts", "clubs", "music festivals"}, []string{"musicians", "DJs", "music lovers"}},
	{"lisa.garcia@art.com", "password123", "Lisa", "Garcia", "Visual artist and art teacher", "Oulu", []string{"painting", "sculpture", "teaching"}, []string{"classical", "world music", "ambient"}, []string{"organic", "vegetarian", "local"}, []string{"art studios", "galleries", "nature walks"}, []string{"artists", "teachers", "nature lovers"}},
	{"david.kim@fitness.com", "password123", "David", "Kim", "Personal trainer and nutritionist", "Turku", []string{"fitness", "nutrition", "outdoor activities"}, []string{"workout music", "rock", "electronic"}, []string{"protein", "vegetables", "smoothies"}, []string{"gym", "hiking", "martial arts"}, []string{"fitness enthusiasts", "health conscious", "outdoor lovers"}},
	{"maria.silva@wellness.com", "password123", "Maria", "Silva", "Yoga instructor and meditation teacher", "Jyväskylä", []string{"yoga", "meditation", "mindfulness"}, []string{"ambient", "classical", "nature sounds"}, []string{"plant-based", "organic", "tea"}, []string{"yoga studios", "nature", "retreats"}, []string{"yogis", "meditators", "spiritual seekers"}},
	{"tom.anderson@running.com", "password123", "Tom", "Anderson", "Marathon runner and running coach", "Lahti", []string{"running", "marathons", "coaching"}, []string{"upbeat", "rock", "electronic"}, []string{"carbs", "protein", "hydration"}, []string{"running trails", "races", "gym"}, []string{"runners", "athletes", "coaches"}},
	{"chef.anna@culinary.com", "password123", "Anna", "Martinez", "Professional chef and food blogger", "Kuopio", []string{"cooking", "food photography", "travel"}, []string{"jazz", "latin", "world music"}, []string{"everything", "experimental", "local"}, []string{"cooking classes", "food tours", "restaurants"}, []string{"chefs", "food lovers", "travelers"}},
	{"baker.chris@bakery.com", "password123", "Chris", "Taylor", "Artisan baker and pastry chef", "Pori", []string{"baking", "pastry", "coffee"}, []string{"jazz", "classical", "indie"}, []string{"fresh bread", "pastries", "coffee"}, []string{"bakeries", "coffee shops", "markets"}, []string{"bakers", "coffee lovers", "food artisans"}},
	{"hiker.sam@outdoor.com", "password123", "Sam", "Wilson", "Outdoor enthusiast and hiking guide", "Lappeenranta", []string{"hiking", "camping", "photography"}, []string{"folk", "acoustic", "nature sounds"}, []string{"trail mix", "dehydrated", "local"}, []string{"mountains", "trails", "camping"}, []string{"hikers", "outdoor lovers", "adventurers"}},
	{"climber.jess@rock.com", "password123", "Jess", "Thompson", "Rock climber and adventure photographer", "Vaasa", []string{"rock climbing", "photography", "adventure"}, []string{"rock", "electronic", "indie"}, []string{"energy bars", "water", "local"}, []string{"climbing gyms", "outdoor walls", "adventure"}, []string{"climbers", "adventurers", "photographers"}},
	{"gamer.ryan@esports.com", "password123", "Ryan", "Lee", "Professional gamer and streamer", "Kotka", []string{"gaming", "streaming", "esports"}, []string{"electronic", "rock", "hip-hop"}, []string{"energy drinks", "pizza", "snacks"}, []string{"gaming tournaments", "streaming", "LAN parties"}, []string{"gamers", "streamers", "esports players"}},
	{"dev.amy@indie.com", "password123", "Amy", "Chen", "Indie game developer and pixel artist", "Joensuu", []string{"game development", "pixel art", "retro gaming"}, []string{"chiptune", "electronic", "indie"}, []string{"ramen", "boba", "asian"}, []string{"game jams", "art galleries", "retro gaming"}, []string{"game developers", "artists", "retro gamers"}},
	{"musician.jake@band.com", "password123", "Jake", "Rodriguez", "Guitarist and songwriter in a local band", "Hämeenlinna", []string{"music", "songwriting", "performing"}, []string{"rock", "blues", "folk"}, []string{"bbq", "whiskey", "local"}, []string{"concerts", "open mics", "recording studios"}, []string{"musicians", "songwriters", "music lovers"}},
	{"dj.sophia@nightlife.com", "password123", "Sophia", "Kumar", "DJ and nightlife promoter", "Porvoo", []string{"DJing", "nightlife", "music production"}, []string{"electronic", "house", "techno"}, []string{"cocktails", "tapas", "late night"}, []string{"clubs", "festivals", "parties"}, []string{"DJs", "party people", "music producers"}},
	{"prof.michael@university.com", "password123", "Michael", "Johnson", "Physics professor and researcher", "Mikkeli", []string{"physics", "research", "teaching"}, []string{"classical", "jazz", "ambient"}, []string{"coffee", "sandwiches", "wine"}, []string{"libraries", "conferences", "museums"}, []string{"academics", "researchers", "intellectuals"}},
	{"grad.student@phd.com", "password123", "Rachel", "Davis", "PhD student in psychology", "Seinäjoki", []string{"psychology", "research", "writing"}, []string{"indie", "folk", "classical"}, []string{"coffee", "healthy", "vegetarian"}, []string{"libraries", "coffee shops", "research"}, []string{"grad students", "researchers", "academics"}},
	{"banker.mark@finance.com", "password123", "Mark", "Williams", "Investment banker and financial advisor", "Rovaniemi", []string{"finance", "investing", "networking"}, []string{"jazz", "classical", "electronic"}, []string{"fine dining", "wine", "steak"}, []string{"networking events", "golf", "wine tastings"}, []string{"professionals", "investors", "entrepreneurs"}},
	{"consultant.lisa@strategy.com", "password123", "Lisa", "Anderson", "Management consultant and strategy expert", "Kokkola", []string{"strategy", "consulting", "travel"}, []string{"pop", "electronic", "jazz"}, []string{"business lunches", "international", "wine"}, []string{"business events", "travel", "networking"}, []string{"consultants", "executives", "professionals"}},
}

// Finnish locations from the prototype
var locations = []string{
	"Helsinki", "Espoo", "Tampere", "Vantaa", "Oulu", 
	"Turku", "Jyväskylä", "Lahti", "Kuopio", "Pori",
	"Lappeenranta", "Vaasa", "Kotka", "Joensuu", "Hämeenlinna",
	"Porvoo", "Mikkeli", "Seinäjoki", "Rovaniemi", "Kokkola",
	"Salo", "Rauma", "Naantali", "Savonlinna",
}

// Interest categories for random generation
var interestCategories = map[string][]string{
	"hobbies": {"reading", "writing", "photography", "painting", "drawing", "sculpture", "music", "singing", "dancing", "acting", "theater", "movies", "gaming", "board games", "puzzles", "gardening", "cooking", "baking", "crafts", "knitting", "sewing", "woodworking", "pottery", "jewelry making", "collecting", "antiques", "coins", "stamps", "comics", "books"},
	"sports":  {"running", "cycling", "swimming", "hiking", "climbing", "yoga", "pilates", "dancing", "martial arts", "boxing", "tennis", "golf", "basketball", "soccer", "football", "baseball", "volleyball", "badminton", "table tennis", "skiing", "snowboarding", "surfing", "skateboarding", "roller skating", "ice skating", "gymnastics", "weightlifting", "crossfit", "fitness", "aerobics"},
	"tech":    {"programming", "web development", "mobile development", "AI", "machine learning", "data science", "cybersecurity", "gaming", "streaming", "podcasting", "blogging", "vlogging", "social media", "digital marketing", "graphic design", "video editing", "photography", "drones", "robotics", "electronics", "3D printing", "VR", "AR", "blockchain", "cryptocurrency"},
	"outdoor": {"hiking", "camping", "backpacking", "rock climbing", "mountain biking", "kayaking", "canoeing", "fishing", "hunting", "bird watching", "nature photography", "gardening", "farming", "beekeeping", "outdoor cooking", "stargazing", "astronomy", "geocaching", "orienteering", "survival skills", "bushcraft", "wildlife", "conservation", "environmentalism"},
	"social":  {"networking", "volunteering", "community service", "mentoring", "teaching", "coaching", "public speaking", "debate", "politics", "activism", "charity work", "fundraising", "event planning", "party planning", "hosting", "entertaining", "social media", "online communities", "forums", "discussion groups"},
}

var musicGenres = []string{"rock", "pop", "jazz", "classical", "electronic", "hip-hop", "country", "folk", "blues", "reggae", "latin", "world music", "ambient", "indie", "alternative", "metal", "punk", "funk", "soul", "R&B", "gospel", "opera", "choral", "instrumental", "acoustic", "symphonic", "orchestral", "chamber music", "baroque", "romantic", "modern", "contemporary"}

var foodTypes = []string{"italian", "mexican", "chinese", "japanese", "thai", "indian", "french", "mediterranean", "greek", "spanish", "german", "russian", "korean", "vietnamese", "lebanese", "turkish", "moroccan", "ethiopian", "brazilian", "peruvian", "american", "bbq", "seafood", "vegetarian", "vegan", "organic", "local", "farm-to-table", "fusion", "street food", "fine dining", "casual dining", "fast food", "comfort food", "healthy", "raw food", "paleo", "keto", "gluten-free", "dairy-free"}

var activities = []string{"concerts", "festivals", "museums", "galleries", "theater", "comedy shows", "sports events", "gaming tournaments", "book clubs", "wine tastings", "cooking classes", "dance classes", "yoga classes", "fitness classes", "language exchange", "trivia nights", "escape rooms", "board game nights", "movie nights", "hiking groups", "running clubs", "cycling groups", "photography walks", "art workshops", "pottery classes", "music lessons", "volunteer work", "community events", "networking events", "conferences", "workshops", "seminars", "retreats", "travel groups", "adventure tours", "food tours", "city tours", "ghost tours", "pub crawls", "bar hopping", "club nights"}

var lookingFor = []string{"friendship", "romance", "networking", "mentorship", "collaboration", "adventure", "travel companions", "workout partners", "study groups", "hobby groups", "professional connections", "creative partnerships", "business partnerships", "dating", "serious relationship", "casual dating", "marriage", "family", "community", "support", "guidance", "inspiration", "motivation", "challenge", "growth", "learning", "teaching", "sharing", "exploring", "discovering"}

// Finnish first names
var finnishFirstNames = []string{
	"Jussi", "Mikko", "Pekka", "Juha", "Matti", "Kari", "Antti", "Timo", "Sami", "Jari",
	"Maria", "Anna", "Helena", "Johanna", "Kristiina", "Liisa", "Sari", "Minna", "Riitta", "Tuula",
	"Elias", "Oliver", "Leo", "Eemeli", "Eetu", "Veeti", "Onni", "Leevi", "Nooa", "Akseli",
	"Aino", "Emma", "Sofia", "Ella", "Aada", "Lilja", "Venla", "Pihla", "Helmi", "Ilona",
	"Joonas", "Lauri", "Markus", "Henri", "Janne", "Petri", "Ville", "Jukka", "Heikki", "Risto",
	"Laura", "Tiina", "Pauliina", "Katja", "Anne", "Marja", "Päivi", "Sirpa", "Tarja", "Leena",
}

// Finnish last names
var finnishLastNames = []string{
	"Korhonen", "Virtanen", "Mäkinen", "Nieminen", "Mäkelä", "Hämäläinen", "Laine", "Heikkinen", "Koskinen", "Järvinen",
	"Lehtonen", "Saarinen", "Salminen", "Heinonen", "Niemi", "Kinnunen", "Salonen", "Turunen", "Salo", "Laitinen",
	"Rantanen", "Tuominen", "Karjalainen", "Jokinen", "Mattila", "Savolainen", "Lahtinen", "Ahonen", "Ojala", "Lehtinen",
	"Väisänen", "Hiltunen", "Miettinen", "Leinonen", "Kallio", "Pitkänen", "Aaltonen", "Manninen", "Koivisto", "Hakala",
	"Lindholm", "Nurmi", "Kettunen", "Partanen", "Toivonen", "Mustonen", "Kallio", "Laaksonen", "Rautio", "Kuusisto",
	"Rissanen", "Koskela", "Peltola", "Hanninen", "Mikkonen", "Leskinen", "Moilanen", "Pulkkinen", "Seppälä", "Kemppainen",
}

// Track used emails to avoid duplicates
var usedEmails = make(map[string]bool)

// Initialize random seed once
func init() {
	rand.Seed(time.Now().UnixNano())
}

// SeedComprehensiveData seeds the database with 100 diverse users using Finnish locations
func SeedComprehensiveData(db *gorm.DB) error {
	log.Println("Starting comprehensive data seeding with Finnish locations...")

	// Clear existing data
	if err := clearExistingData(db); err != nil {
		return fmt.Errorf("failed to clear existing data: %v", err)
	}

	// Reset used emails
	usedEmails = make(map[string]bool)

	// Create ALL users in a single transaction to ensure they all get created
	tx := db.Begin()
	if tx.Error != nil {
		return fmt.Errorf("failed to begin transaction: %v", tx.Error)
	}

	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
			log.Printf("Transaction rolled back due to panic: %v", r)
		}
	}()

	createdCount := 0

	// Create predefined users
	for _, userData := range testUsers {
		if usedEmails[userData.Email] {
			log.Printf("Skipping duplicate predefined email: %s", userData.Email)
			continue
		}
		
		if err := createUserWithProfile(tx, userData); err != nil {
			log.Printf("Failed to create user %s: %v", userData.Email, err)
			// Continue with next user instead of failing completely
			continue
		}
		usedEmails[userData.Email] = true
		createdCount++
		log.Printf("Created predefined user: %s %s (%s)", userData.FirstName, userData.LastName, userData.Email)
	}

	// Generate additional random users to reach 100
	remainingUsers := 100 - len(testUsers)
	log.Printf("Created %d predefined users, generating %d additional users...", len(testUsers), remainingUsers)
	
	for i := 0; i < remainingUsers; i++ {
		userNum := i + len(testUsers) + 1
		userData := generateRandomUser(userNum)
		
		// Ensure email is unique
		for usedEmails[userData.Email] {
			userData.Email = generateUniqueEmail(userData.FirstName, userData.LastName, userNum)
		}
		
		if err := createUserWithProfile(tx, userData); err != nil {
			log.Printf("Failed to create random user %d: %v", userNum, err)
			// Continue with next user instead of failing completely
			continue
		}
		usedEmails[userData.Email] = true
		createdCount++
		if userNum%10 == 0 {
			log.Printf("Progress: created %d users so far...", createdCount)
		}
	}

	// Commit the transaction
	if err := tx.Commit().Error; err != nil {
		return fmt.Errorf("failed to commit transaction: %v", err)
	}

	log.Printf("Successfully seeded %d users with Finnish locations", createdCount)
	
	// Verify the count
	var userCount int64
	if err := db.Model(&models.User{}).Count(&userCount).Error; err != nil {
		log.Printf("Warning: could not verify user count: %v", err)
	} else {
		log.Printf("Verified: database contains %d users", userCount)
	}

	return nil
}

// SeedIfEmpty seeds the database only if it has fewer than minUsers
func SeedIfEmpty(db *gorm.DB, minUsers int) error {
	var userCount int64
	if err := db.Model(&models.User{}).Count(&userCount).Error; err != nil {
		// Try raw query as fallback
		var count int
		if err := db.Raw("SELECT COUNT(*) FROM users").Scan(&count).Error; err != nil {
			return fmt.Errorf("failed to check user count: %v", err)
		}
		userCount = int64(count)
	}

	if userCount >= int64(minUsers) {
		log.Printf("Database has %d users (>= %d), skipping seeding", userCount, minUsers)
		return nil
	}

	log.Printf("Database has only %d users (< %d), starting comprehensive seeding...", userCount, minUsers)
	return SeedComprehensiveData(db)
}

func clearExistingData(db *gorm.DB) error {
	log.Println("Clearing existing data...")
	// Delete in reverse order of dependencies using raw SQL to avoid prepared statement issues
	if err := db.Exec("DELETE FROM chats").Error; err != nil {
		log.Printf("Warning: Could not delete from chats: %v", err)
	}
	if err := db.Exec("DELETE FROM messages").Error; err != nil {
		log.Printf("Warning: Could not delete from messages: %v", err)
	}
	if err := db.Exec("DELETE FROM connections").Error; err != nil {
		log.Printf("Warning: Could not delete from connections: %v", err)
	}
	if err := db.Exec("DELETE FROM profiles").Error; err != nil {
		log.Printf("Warning: Could not delete from profiles: %v", err)
	}
	if err := db.Exec("DELETE FROM users").Error; err != nil {
		log.Printf("Warning: Could not delete from users: %v", err)
	}
	log.Println("Existing data cleared successfully")
	return nil
}

func createUserWithProfile(db *gorm.DB, userData struct {
	Email      string
	Password   string
	FirstName  string
	LastName   string
	Bio        string
	Location   string
	Interests  []string
	Music      []string
	Food       []string
	Activities []string
	LookingFor []string
}) error {
	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(userData.Password), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("failed to hash password: %v", err)
	}

	// Create user
	user := models.User{
		Email:        userData.Email,
		PasswordHash: string(hashedPassword),
	}

	if err := db.Create(&user).Error; err != nil {
		return fmt.Errorf("failed to create user: %v", err)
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

	if err := db.Create(&profile).Error; err != nil {
		// If profile creation fails, delete the user to maintain consistency
		db.Delete(&user)
		return fmt.Errorf("failed to create profile: %v", err)
	}

	return nil
}

func generateRandomUser(userNum int) struct {
	Email      string
	Password   string
	FirstName  string
	LastName   string
	Bio        string
	Location   string
	Interests  []string
	Music      []string
	Food       []string
	Activities []string
	LookingFor []string
} {
	// Generate random Finnish name and location
	firstName := safeRandomChoice(finnishFirstNames)
	lastName := safeRandomChoice(finnishLastNames)
	location := safeRandomChoice(locations)

	// Generate interests from different categories
	interests := generateRandomInterests()
	music := generateRandomMusic()
	food := generateRandomFood()
	activities := generateRandomActivities()
	lookingFor := generateRandomLookingFor()

	// Generate bio based on interests
	bio := generateBioFromInterests(interests, firstName)

	// Generate initial email
	email := generateUniqueEmail(firstName, lastName, userNum)

	return struct {
		Email      string
		Password   string
		FirstName  string
		LastName   string
		Bio        string
		Location   string
		Interests  []string
		Music      []string
		Food       []string
		Activities []string
		LookingFor []string
	}{
		Email:      email,
		Password:   "password123",
		FirstName:  firstName,
		LastName:   lastName,
		Bio:        bio,
		Location:   location,
		Interests:  interests,
		Music:      music,
		Food:       food,
		Activities: activities,
		LookingFor: lookingFor,
	}
}

// safeRandomChoice safely selects a random element from a slice
func safeRandomChoice(slice []string) string {
	if len(slice) == 0 {
		return "Unknown"
	}
	return slice[rand.Intn(len(slice))]
}

func generateUniqueEmail(firstName, lastName string, userNum int) string {
	// Try different email formats until we find a unique one
	formats := []string{
		fmt.Sprintf("%s.%s%d@matchme.com", firstName, lastName, userNum),
		fmt.Sprintf("%s%s%d@matchme.com", firstName, lastName, userNum),
		fmt.Sprintf("%s_%s%d@matchme.com", firstName, lastName, userNum),
		fmt.Sprintf("%s%d@matchme.com", firstName, userNum),
		fmt.Sprintf("%s.%s.%d@matchme.com", firstName, lastName, userNum),
		fmt.Sprintf("user%d@matchme.com", userNum),
	}

	for _, email := range formats {
		if !usedEmails[email] {
			return email
		}
	}

	// If all formats are taken, use a timestamp-based email
	return fmt.Sprintf("user%d_%d@matchme.com", userNum, time.Now().UnixNano())
}

func generateRandomInterests() []string {
	var interests []string
	categories := []string{"hobbies", "sports", "tech", "outdoor", "social"}

	// Pick 3-6 random interests from different categories
	numInterests := rand.Intn(4) + 3
	for i := 0; i < numInterests; i++ {
		category := safeRandomChoice(categories)
		interestList := interestCategories[category]
		if len(interestList) == 0 {
			continue
		}
		interest := safeRandomChoice(interestList)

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

	// Ensure we have at least some interests
	if len(interests) == 0 {
		interests = []string{"reading", "music", "travel"}
	}

	return interests
}

func generateRandomMusic() []string {
	var music []string
	numGenres := rand.Intn(3) + 2 // 2-4 genres
	for i := 0; i < numGenres; i++ {
		genre := safeRandomChoice(musicGenres)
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
	
	// Ensure we have at least some music genres
	if len(music) == 0 {
		music = []string{"rock", "pop"}
	}
	
	return music
}

func generateRandomFood() []string {
	var food []string
	numTypes := rand.Intn(3) + 2 // 2-4 types
	for i := 0; i < numTypes; i++ {
		foodType := safeRandomChoice(foodTypes)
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
	
	// Ensure we have at least some food types
	if len(food) == 0 {
		food = []string{"italian", "mexican"}
	}
	
	return food
}

func generateRandomActivities() []string {
	var activitiesList []string
	numActivities := rand.Intn(4) + 2 // 2-5 activities
	for i := 0; i < numActivities; i++ {
		activity := safeRandomChoice(activities)
		duplicate := false
		for _, existing := range activitiesList {
			if existing == activity {
				duplicate = true
				break
			}
		}
		if !duplicate {
			activitiesList = append(activitiesList, activity)
		}
	}
	
	// Ensure we have at least some activities
	if len(activitiesList) == 0 {
		activitiesList = []string{"concerts", "hiking"}
	}
	
	return activitiesList
}

func generateRandomLookingFor() []string {
	var lookingForList []string
	numTypes := rand.Intn(3) + 2 // 2-4 types
	for i := 0; i < numTypes; i++ {
		lookingType := safeRandomChoice(lookingFor)
		duplicate := false
		for _, existing := range lookingForList {
			if existing == lookingType {
				duplicate = true
				break
			}
		}
		if !duplicate {
			lookingForList = append(lookingForList, lookingType)
		}
	}
	
	// Ensure we have at least some lookingFor types
	if len(lookingForList) == 0 {
		lookingForList = []string{"friendship", "networking"}
	}
	
	return lookingForList
}

func generateBioFromInterests(interests []string, firstName string) string {
	bioTemplates := []string{
		"Hi, I'm %s! I'm passionate about %s and %s. Looking to connect with like-minded people!",
		"Hello! I'm %s and I love %s, %s, and %s. Always up for new adventures and experiences.",
		"Hey there! I'm %s, a %s and %s enthusiast. Excited to meet new people and share experiences!",
		"Hi! I'm %s. I enjoy %s, %s, and %s. Looking forward to meaningful connections!",
		"Hello! I'm %s and I'm into %s and %s. Always looking to learn and grow with others!",
	}

	template := safeRandomChoice(bioTemplates)

	if len(interests) >= 2 {
		return fmt.Sprintf(template, firstName, interests[0], interests[1])
	} else if len(interests) >= 1 {
		return fmt.Sprintf("Hi, I'm %s! I'm passionate about %s. Looking to connect with like-minded people!", firstName, interests[0])
	}

	return fmt.Sprintf("Hi, I'm %s! Looking to connect with interesting people!", firstName)
}