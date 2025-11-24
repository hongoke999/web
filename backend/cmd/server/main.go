package main

import (
	"log"
	"net/http"
	"os"

	"matchme/backend/internal/database"
	"matchme/backend/internal/handlers"
	"matchme/backend/internal/middleware"
	"matchme/backend/internal/websocket"

	"github.com/gorilla/mux"
	"github.com/joho/godotenv"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using system environment variables")
	}

	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL environment variable is required")
	}

	db, err := database.Connect(dbURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer db.Close()

	if err := database.RunMigrations(db); err != nil {
		log.Fatalf("Failed to run migrations: %v", err)
	}

	// Pass the database to the hub for connection checking
	hub := websocket.NewHub(db)
	go hub.Run()

	h := handlers.New(db, hub)

	r := mux.NewRouter()

	r.Use(middleware.CORS)
	r.Use(middleware.CacheControl)

	// Public endpoints
	r.HandleFunc("/api/register", h.Register).Methods("POST", "OPTIONS")
	r.HandleFunc("/api/login", h.Login).Methods("POST", "OPTIONS")
	r.HandleFunc("/api/logout", h.Logout).Methods("POST", "OPTIONS")
	r.HandleFunc("/api/locations", h.GetCities).Methods("GET", "OPTIONS") // Get cities list

	auth := r.PathPrefix("/api").Subrouter()
	auth.Use(middleware.JWTAuth)

	// User profile endpoints
	auth.HandleFunc("/me", h.GetMe).Methods("GET", "OPTIONS")
	auth.HandleFunc("/me/profile", h.GetMyProfile).Methods("GET", "OPTIONS")
	auth.HandleFunc("/me/bio", h.GetMyBio).Methods("GET", "OPTIONS")
	auth.HandleFunc("/me/location", h.GetMyLocation).Methods("GET", "OPTIONS") // Get user's location
	auth.HandleFunc("/me/profile/complete", h.IsProfileComplete).Methods("GET", "OPTIONS") // NEW: Check profile completion
	auth.HandleFunc("/profile", h.UpdateProfile).Methods("PUT", "OPTIONS")
	auth.HandleFunc("/profile/location", h.UpdateLocation).Methods("PUT", "OPTIONS") // Existing coordinate-based
	auth.HandleFunc("/profile/location/list", h.SetLocationFromList).Methods("POST", "OPTIONS") // Set location from city list
	auth.HandleFunc("/profile/picture", h.UploadProfilePicture).Methods("POST", "OPTIONS")
	auth.HandleFunc("/profile/picture", h.DeleteProfilePicture).Methods("DELETE", "OPTIONS")

	// User endpoints
	auth.HandleFunc("/users/{id}", h.GetUser).Methods("GET", "OPTIONS")
	auth.HandleFunc("/users/{id}/profile", h.GetUserProfile).Methods("GET", "OPTIONS")
	auth.HandleFunc("/users/{id}/bio", h.GetUserBio).Methods("GET", "OPTIONS")
	auth.HandleFunc("/users/{id}/online", h.GetUserOnlineStatus).Methods("GET", "OPTIONS")

	// Recommendations
	auth.HandleFunc("/recommendations", h.GetRecommendations).Methods("GET", "OPTIONS")
	auth.HandleFunc("/recommendations/{id}/dismiss", h.DismissRecommendation).Methods("POST", "OPTIONS")

	// Connections
	auth.HandleFunc("/connections", h.GetConnections).Methods("GET", "OPTIONS")
	auth.HandleFunc("/connections/requests", h.GetConnectionRequests).Methods("GET", "OPTIONS")
	auth.HandleFunc("/connections/requests/sent", h.GetSentConnectionRequests).Methods("GET", "OPTIONS") // NEW: Get sent requests
	auth.HandleFunc("/connections/request/{id}", h.SendConnectionRequest).Methods("POST", "OPTIONS")
	auth.HandleFunc("/connections/request/{id}/cancel", h.CancelConnectionRequest).Methods("DELETE", "OPTIONS") // NEW: Cancel sent request
	auth.HandleFunc("/connections/accept/{id}", h.AcceptConnectionRequest).Methods("POST", "OPTIONS")
	auth.HandleFunc("/connections/reject/{id}", h.RejectConnectionRequest).Methods("POST", "OPTIONS")
	auth.HandleFunc("/connections/disconnect/{id}", h.Disconnect).Methods("DELETE", "OPTIONS")

	// Chats
	auth.HandleFunc("/chats", h.GetChats).Methods("GET", "OPTIONS")
    auth.HandleFunc("/chats/{id}/messages", h.GetChatMessages).Methods("GET", "OPTIONS")
    auth.HandleFunc("/chats/{id}/messages", h.SendChatMessage).Methods("POST", "OPTIONS")
    auth.HandleFunc("/chats/{id}/messages/read", h.MarkMessagesAsRead).Methods("PUT", "OPTIONS")

	r.HandleFunc("/api/ws", func(w http.ResponseWriter, r *http.Request) {
		websocket.ServeWs(hub, db, w, r)
	})

	r.PathPrefix("/uploads/").Handler(http.StripPrefix("/uploads/", http.FileServer(http.Dir("./uploads"))))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server starting on 0.0.0.0:%s", port)
	if err := http.ListenAndServe("0.0.0.0:"+port, r); err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}