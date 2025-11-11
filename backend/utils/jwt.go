package utils

import (
	"matchme/backend/config"
	"time"

	"github.com/golang-jwt/jwt/v4"
)

type Claims struct {
    UserID uint   `json:"user_id"`
    Email  string `json:"email"`
    jwt.RegisteredClaims
}

func GenerateJWT(userID uint, email string) (string, error) {
    cfg := config.Load()
    
    expirationTime := time.Now().Add(24 * time.Hour)
    claims := &Claims{
        UserID: userID,
        Email:  email,
        RegisteredClaims: jwt.RegisteredClaims{
            ExpiresAt: jwt.NewNumericDate(expirationTime),
            IssuedAt:  jwt.NewNumericDate(time.Now()),
            Issuer:    "matchme-app",
            Subject:   "user-auth",
        },
    }

    token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
    return token.SignedString([]byte(cfg.JWTSecret))
}

func ValidateJWT(tokenString string) (*Claims, error) {
    cfg := config.Load()
    
    claims := &Claims{}
    token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
        // Validate signing method
        if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
            return nil, jwt.ErrSignatureInvalid
        }
        return []byte(cfg.JWTSecret), nil
    })

    if err != nil {
        return nil, err
    }

    if !token.Valid {
        return nil, jwt.ErrSignatureInvalid
    }

    // Additional validation for security
    if claims.Issuer != "matchme-app" {
        return nil, jwt.ErrSignatureInvalid
    }

    // Check if token is expired
    if claims.ExpiresAt != nil && claims.ExpiresAt.Before(time.Now()) {
        return nil, jwt.ErrTokenExpired
    }

    return claims, nil
}

// ValidateJWTForWebSocket performs additional validation for WebSocket connections
func ValidateJWTForWebSocket(tokenString string) (*Claims, error) {
    claims, err := ValidateJWT(tokenString)
    if err != nil {
        return nil, err
    }

    return claims, nil
}