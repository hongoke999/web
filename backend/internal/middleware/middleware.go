package middleware

import (
        "context"
        "matchme/backend/internal/auth"
        "net/http"
        "strings"
)

type contextKey string

const UserIDKey contextKey = "user_id"

func CORS(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
                w.Header().Set("Access-Control-Allow-Origin", "*")
                w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
                w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

                if r.Method == "OPTIONS" {
                        w.WriteHeader(http.StatusOK)
                        return
                }

                next.ServeHTTP(w, r)
        })
}

func CacheControl(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
                w.Header().Set("Cache-Control", "no-cache, no-store, must-revalidate")
                w.Header().Set("Pragma", "no-cache")
                w.Header().Set("Expires", "0")
                next.ServeHTTP(w, r)
        })
}

func JWTAuth(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
                authHeader := r.Header.Get("Authorization")
                if authHeader == "" {
                        http.Error(w, "Authorization header required", http.StatusUnauthorized)
                        return
                }

                parts := strings.Split(authHeader, " ")
                if len(parts) != 2 || parts[0] != "Bearer" {
                        http.Error(w, "Invalid authorization header format", http.StatusUnauthorized)
                        return
                }

                claims, err := auth.ValidateToken(parts[1])
                if err != nil {
                        http.Error(w, "Invalid token", http.StatusUnauthorized)
                        return
                }

                ctx := context.WithValue(r.Context(), UserIDKey, claims.UserID)
                next.ServeHTTP(w, r.WithContext(ctx))
        })
}

func GetUserID(r *http.Request) string {
        userID, _ := r.Context().Value(UserIDKey).(string)
        return userID
}
