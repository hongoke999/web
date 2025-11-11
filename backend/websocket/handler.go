package websocket

import (
	"log"
	"matchme/backend/utils"
	"net/http"
	"strings"
	"sync"
	"time"
	"net"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		// Allow specific origins for development
		origin := r.Header.Get("Origin")
		allowedOrigins := []string{
			"http://localhost:5173",
			"http://127.0.0.1:5173",
			"http://localhost:3000",
			"http://localhost:8080",
		}
		
		for _, allowed := range allowedOrigins {
			if origin == allowed {
				return true
			}
		}
		log.Printf("WebSocket: Origin not allowed: %s", origin)
		return false
	},
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
}

// Rate limiting structures
type rateLimiter struct {
	mu          sync.RWMutex
	connections map[string][]time.Time
	limits      map[string]time.Duration
}

var (
	globalRateLimiter = &rateLimiter{
		connections: make(map[string][]time.Time),
		limits: map[string]time.Duration{
			"connection": time.Minute,        // Max 10 connections per minute per IP
			"message":    time.Second * 10,   // Max 50 messages per 10 seconds per user
		},
	}
)

// HandleWebSocket handles incoming websocket connections with enhanced security
func HandleWebSocket(c *gin.Context) {
	// Rate limiting by IP
	clientIP := getClientIP(c.Request)
	if !globalRateLimiter.allowConnection(clientIP) {
		log.Printf("WebSocket: Rate limit exceeded for IP: %s", clientIP)
		c.JSON(http.StatusTooManyRequests, gin.H{
			"error": "Too many connection attempts. Please try again later.",
		})
		return
	}

	// Get token from query parameter or header
	tokenString := c.Query("token")
	if tokenString == "" {
		// Try to get from Authorization header
		authHeader := c.GetHeader("Authorization")
		if authHeader != "" && strings.HasPrefix(authHeader, "Bearer ") {
			tokenString = authHeader[7:]
		}
	}

	if tokenString == "" {
		log.Printf("WebSocket: No token provided from IP: %s", clientIP)
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "Authentication token required",
		})
		return
	}

	// Validate JWT token with enhanced security
	claims, err := utils.ValidateJWT(tokenString)
	if err != nil {
		log.Printf("WebSocket: Invalid token from IP: %s - Error: %v", clientIP, err)
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "Invalid or expired authentication token",
		})
		return
	}

	// Check if user already has an active connection
	if IsUserOnline(claims.UserID) {
		log.Printf("WebSocket: User %d already has active connection from IP: %s", claims.UserID, clientIP)
		c.JSON(http.StatusConflict, gin.H{
			"error": "User already has an active connection",
		})
		return
	}

	// Upgrade HTTP connection to WebSocket
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Printf("WebSocket: Upgrade failed for user %d from IP: %s - Error: %v", 
			claims.UserID, clientIP, err)
		// Don't send JSON response after upgrade attempt
		return
	}

	log.Printf("WebSocket: User %d connected successfully from IP: %s", claims.UserID, clientIP)

	// Create new client with enhanced security
	client := &Client{
		hub:       hub,
		conn:      conn,
		userID:    claims.UserID,
		ipAddress: clientIP,
		send:      make(chan WebSocketEvent, 256), // Buffered channel
		mu:        sync.RWMutex{},
		connected: true,
		lastPing:  time.Now(),
	}

	// Register client with hub
	client.hub.register <- client

	// Start goroutines for reading and writing
	go client.writePump()
	go client.readPump()
	go client.healthCheck()

	// Record successful connection
	globalRateLimiter.recordConnection(clientIP)
}

// BroadcastMessage sends a new message to both sender and receiver with rate limiting
func BroadcastMessage(senderID, receiverID uint, message interface{}) error {
	if hub == nil {
		log.Println("WebSocket: Hub not initialized")
		return ErrHubNotInitialized
	}

	// Rate limiting check for sender
	if !globalRateLimiter.allowMessage(senderID) {
		log.Printf("WebSocket: Message rate limit exceeded for user %d", senderID)
		return ErrRateLimitExceeded
	}

	event := WebSocketEvent{
		Type:      "new_message",
		Timestamp: time.Now(),
		Data: gin.H{
			"sender_id":   senderID,
			"receiver_id": receiverID,
			"message":     message,
			"timestamp":   time.Now().Format(time.RFC3339),
		},
	}

	// Send to both sender and receiver
	hub.BroadcastToUser(senderID, event)
	hub.BroadcastToUser(receiverID, event)

	// Record message for rate limiting
	globalRateLimiter.recordMessage(senderID)

	log.Printf("WebSocket: Broadcast message from %d to %d", senderID, receiverID)
	return nil
}

// BroadcastTyping sends typing indicator to the receiver with rate limiting
func BroadcastTyping(senderID, receiverID uint, isTyping bool) error {
	if hub == nil {
		log.Println("WebSocket: Hub not initialized")
		return ErrHubNotInitialized
	}

	// Rate limiting check for typing indicators
	if !globalRateLimiter.allowMessage(senderID) {
		log.Printf("WebSocket: Typing rate limit exceeded for user %d", senderID)
		return ErrRateLimitExceeded
	}

	event := WebSocketEvent{
		Type:      "typing",
		Timestamp: time.Now(),
		Data: gin.H{
			"sender_id":   senderID,
			"receiver_id": receiverID,
			"is_typing":   isTyping,
			"timestamp":   time.Now().Format(time.RFC3339),
		},
	}

	hub.BroadcastToUser(receiverID, event)

	// Record typing for rate limiting
	globalRateLimiter.recordMessage(senderID)

	log.Printf("WebSocket: Broadcast typing indicator from %d to %d: %v", senderID, receiverID, isTyping)
	return nil
}

// BroadcastMessageRead sends read receipt to the sender
func BroadcastMessageRead(readerID, senderID uint, messageIDs []uint) {
	if hub == nil {
		return
	}

	event := WebSocketEvent{
		Type:      "message_read",
		Timestamp: time.Now(),
		Data: gin.H{
			"reader_id":   readerID,
			"sender_id":   senderID,
			"message_ids": messageIDs,
			"timestamp":   time.Now().Format(time.RFC3339),
		},
	}

	hub.BroadcastToUser(senderID, event)
}

// BroadcastUserStatus broadcasts user online/offline status to all connected users
func BroadcastUserStatus(userID uint, isOnline bool) {
	if hub == nil {
		return
	}

	eventType := "user_offline"
	if isOnline {
		eventType = "user_online"
	}

	event := WebSocketEvent{
		Type:      eventType,
		Timestamp: time.Now(),
		Data: gin.H{
			"user_id":   userID,
			"timestamp": time.Now().Format(time.RFC3339),
		},
	}

	hub.BroadcastToAllExcept(userID, event)
}

// GetConnectedUsersCount returns the number of currently connected users
func GetConnectedUsersCount() int {
	if hub == nil {
		return 0
	}

	hub.mutex.RLock()
	defer hub.mutex.RUnlock()
	return len(hub.clients)
}

// Helper functions
func getClientIP(r *http.Request) string {
	// Check for forwarded IP first (behind proxy)
	forwarded := r.Header.Get("X-Forwarded-For")
	if forwarded != "" {
		ips := strings.Split(forwarded, ",")
		if len(ips) > 0 {
			return strings.TrimSpace(ips[0])
		}
	}

	// Check for real IP header
	realIP := r.Header.Get("X-Real-IP")
	if realIP != "" {
		return realIP
	}

	// Fall back to remote address
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// Rate limiting methods
func (rl *rateLimiter) allowConnection(ip string) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	now := time.Now()
	window := rl.limits["connection"]

	// Clean old entries
	rl.cleanOldEntries(ip, now, window)

	connections := rl.connections[ip]
	
	// Allow max 10 connections per minute per IP
	if len(connections) >= 10 {
		return false
	}

	return true
}

func (rl *rateLimiter) allowMessage(userID uint) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	userKey := getUserKey(userID)
	now := time.Now()
	window := rl.limits["message"]

	// Clean old entries
	rl.cleanOldEntries(userKey, now, window)

	messages := rl.connections[userKey]
	
	// Allow max 50 messages per 10 seconds per user
	if len(messages) >= 50 {
		return false
	}

	return true
}

func (rl *rateLimiter) recordConnection(ip string) {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	rl.connections[ip] = append(rl.connections[ip], time.Now())
}

func (rl *rateLimiter) recordMessage(userID uint) {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	userKey := getUserKey(userID)
	rl.connections[userKey] = append(rl.connections[userKey], time.Now())
}

func (rl *rateLimiter) cleanOldEntries(key string, now time.Time, window time.Duration) {
	connections := rl.connections[key]
	var validConnections []time.Time

	for _, connTime := range connections {
		if now.Sub(connTime) <= window {
			validConnections = append(validConnections, connTime)
		}
	}

	rl.connections[key] = validConnections
}

func getUserKey(userID uint) string {
	return string(rune(userID))
}

// Custom errors
var (
	ErrHubNotInitialized = &WebSocketError{Message: "WebSocket hub not initialized", Code: "HUB_NOT_INIT"}
	ErrRateLimitExceeded = &WebSocketError{Message: "Rate limit exceeded", Code: "RATE_LIMIT"}
	ErrConnectionClosed  = &WebSocketError{Message: "Connection closed", Code: "CONN_CLOSED"}
)

type WebSocketError struct {
	Message string
	Code    string
}

func (e *WebSocketError) Error() string {
	return e.Message
}