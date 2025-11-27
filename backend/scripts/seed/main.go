package main

import (
        "database/sql"
        "fmt"
        "log"
        "math/rand"
        "os"
        "strings"
        "time"
        "github.com/joho/godotenv"
        "github.com/lib/pq"
        "golang.org/x/crypto/bcrypt"
)

var (
        // Finnish city coordinates for realistic location data
        cityCoordinates = []struct {
                name      string
                latitude  float64
                longitude float64
        }{
                {"Helsinki", 60.1699, 24.9384},
                {"Espoo", 60.2055, 24.6559},
                {"Tampere", 61.4978, 23.7610},
                {"Vantaa", 60.2934, 25.0378},
                {"Oulu", 65.0121, 25.4651},
                {"Turku", 60.4518, 22.2666},
                {"Jyväskylä", 62.2426, 25.7473},
                {"Lahti", 60.9827, 25.6612},
                {"Kuopio", 62.8924, 27.6770},
                {"Pori", 61.4851, 21.7974},
                {"Kouvola", 60.8681, 26.7042},
                {"Joensuu", 62.6010, 29.7636},
                {"Lappeenranta", 61.0586, 28.1887},
                {"Hämeenlinna", 61.0027, 24.4647},
                {"Vaasa", 63.0960, 21.6158},
                {"Seinäjoki", 62.7907, 22.8403},
                {"Rovaniemi", 66.5039, 25.7294},
                {"Mikkeli", 61.6886, 27.2723},
                {"Kotka", 60.4664, 26.9458},
                {"Salo", 60.3831, 23.1338},
        }

        interests = []string{
                "Reading", "Writing", "Photography", "Painting", "Drawing",
                "Gaming", "Coding", "Hiking", "Running", "Cycling",
                "Swimming", "Yoga", "Meditation", "Cooking", "Baking",
                "Gardening", "Travel", "Movies", "Theatre", "Dancing",
        }

        hobbies = []string{
                "Board Games", "Video Games", "Card Games", "Chess", "Puzzles",
                "DIY Projects", "Woodworking", "Knitting", "Sewing", "Crafts",
                "Volunteering", "Collecting", "Astronomy", "Bird Watching", "Fishing",
                "Rock Climbing", "Skiing", "Surfing", "Skateboarding", "Martial Arts",
        }

        musicGenres = []string{
                "Rock", "Pop", "Jazz", "Classical", "Hip Hop",
                "Electronic", "Country", "R&B", "Blues", "Reggae",
                "Folk", "Metal", "Punk", "Indie", "Alternative",
                "Soul", "Funk", "Disco", "House", "Techno",
        }

        foodTypes = []string{
                "Italian", "Chinese", "Japanese", "Mexican", "Indian",
                "Thai", "French", "Greek", "Spanish", "Korean",
                "Vietnamese", "Mediterranean", "Middle Eastern", "American", "Brazilian",
                "Caribbean", "Ethiopian", "German", "British", "Fusion",
        }

        lookingFor = []string{
                "Friendship", "Romance", "Networking", "Mentorship", "Collaboration",
                "Activity Partner", "Study Buddy", "Travel Companion", "Business Partner", "Creative Partner",
        }

        firstNames = []string{
                "Emma", "Liam", "Olivia", "Noah", "Ava", "Ethan", "Sophia", "Mason", "Isabella", "William",
                "Mia", "James", "Charlotte", "Benjamin", "Amelia", "Lucas", "Harper", "Henry", "Evelyn", "Alexander",
                "Abigail", "Sebastian", "Emily", "Jack", "Elizabeth", "Michael", "Sofia", "Daniel", "Avery", "Matthew",
        }

        lastNames = []string{
                "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez",
                "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin",
                "Lee", "Perez", "Thompson", "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson",
        }

        aboutMeTemplates = []string{
                "Passionate about life and always looking for new adventures!",
                "Coffee enthusiast and bookworm seeking meaningful connections.",
                "Tech professional by day, creative artist by night.",
                "Outdoor adventurer who loves hiking and exploring nature.",
                "Foodie always on the hunt for the next great restaurant.",
                "Music lover and concert goer looking for like-minded friends.",
                "Fitness enthusiast committed to a healthy lifestyle.",
                "Traveler with a goal to visit all continents.",
                "Animal lover and volunteer at local shelters.",
                "Aspiring entrepreneur with big dreams and bigger ambitions.",
        }
)

func randomSelect(items []string, min, max int) []string {
        count := rand.Intn(max-min+1) + min
        selected := make([]string, 0, count)
        indices := rand.Perm(len(items))

        for i := 0; i < count && i < len(items); i++ {
                selected = append(selected, items[indices[i]])
        }

        return selected
}

func generateUser(db *sql.DB, index int) error {
        email := fmt.Sprintf("user%d@example.com", index)
        password := "password123"

        hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
        if err != nil {
                return err
        }

        var userID string
        err = db.QueryRow(
                "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id",
                email, string(hashedPassword),
        ).Scan(&userID)

        if err != nil {
                return err
        }

        // Select a random city and add some random offset for variety
        city := cityCoordinates[rand.Intn(len(cityCoordinates))]
        latitude := city.latitude + (rand.Float64()-0.5)*0.2  // ±0.1 degree variation (~11km)
        longitude := city.longitude + (rand.Float64()-0.5)*0.2 // ±0.1 degree variation

        firstName := firstNames[rand.Intn(len(firstNames))]
        lastName := lastNames[rand.Intn(len(lastNames))]
        username := fmt.Sprintf("%s%s%d", strings.ToLower(firstName), strings.ToLower(lastName), rand.Intn(100))
        aboutMe := aboutMeTemplates[rand.Intn(len(aboutMeTemplates))]
        
        // Random radius between 10-100km
        maxRadiusKm := rand.Intn(91) + 10

        userInterests := randomSelect(interests, 3, 7)
        userHobbies := randomSelect(hobbies, 2, 5)
        userMusic := randomSelect(musicGenres, 2, 5)
        userFood := randomSelect(foodTypes, 2, 5)
        userLookingFor := randomSelect(lookingFor, 1, 3)

        _, err = db.Exec(`
                INSERT INTO profiles (user_id, username, first_name, last_name, about_me, interests, hobbies, music_genres, food_types, latitude, longitude, max_radius_km, looking_for, is_complete)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, true)
        `, userID, username, firstName, lastName, aboutMe, pq.Array(userInterests), pq.Array(userHobbies), pq.Array(userMusic), pq.Array(userFood), latitude, longitude, maxRadiusKm, pq.Array(userLookingFor))

        return err
}

func main() {
        if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using system environment variables")
	}

        dbURL := os.Getenv("DATABASE_URL")
        if dbURL == "" {
                log.Fatal("DATABASE_URL environment variable is required")
        }

        // Add binary_parameters=yes to prevent prepared statement caching issues
        if !strings.Contains(dbURL, "binary_parameters=") {
                if strings.Contains(dbURL, "?") {
                        dbURL += "&binary_parameters=yes"
                } else {
                        dbURL += "?binary_parameters=yes"
                }
        }

        db, err := sql.Open("postgres", dbURL)
        if err != nil {
                log.Fatalf("Failed to connect to database: %v", err)
        }
        defer db.Close()

        rand.Seed(time.Now().UnixNano())

        numUsers := 150
        if len(os.Args) > 1 {
                fmt.Sscanf(os.Args[1], "%d", &numUsers)
        }

        log.Printf("Generating %d users with GPS coordinates...", numUsers)

        for i := 1; i <= numUsers; i++ {
                if err := generateUser(db, i); err != nil {
                        log.Printf("Error generating user %d: %v", i, err)
                        continue
                }

                if i%10 == 0 {
                        log.Printf("Generated %d users...", i)
                }
        }

        log.Printf("Successfully generated %d users with proximity-based locations!", numUsers)
        log.Println("All users have password: password123")
        log.Println("Note: All seeded users use the placeholder avatar (👤) since no profile pictures are uploaded")
}