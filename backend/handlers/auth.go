package handlers

import (
	"matchme/backend/models"
	"matchme/backend/utils"
	"matchme/database"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type RegisterRequest struct {
    Email    string `json:"email" binding:"required,email,max=255"`
    Password string `json:"password" binding:"required,min=6,max=128"`
}

type LoginRequest struct {
    Email    string `json:"email" binding:"required,email,max=255"`
    Password string `json:"password" binding:"required,max=128"`
}

type AuthResponse struct {
    Token string      `json:"token"`
    User  models.User `json:"user"`
}

func Register(c *gin.Context) {
    var req RegisterRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        c.JSON(http.StatusBadRequest, gin.H{
            "error": "Invalid input data",
            "code":  "VALIDATION_ERROR",
        })
        return
    }

    // Sanitize email
    req.Email = strings.ToLower(strings.TrimSpace(req.Email))
    req.Password = strings.TrimSpace(req.Password)

    // Check if user already exists
    var existingUser models.User
    switch err := database.DB.Where("email = ?", req.Email).First(&existingUser).Error; {
    case err == nil:
        c.JSON(http.StatusBadRequest, gin.H{
            "error": "User already exists",
            "code":  "USER_EXISTS",
        })
        return
    case err != gorm.ErrRecordNotFound:
        c.JSON(http.StatusInternalServerError, gin.H{
            "error": "Database error",
            "code":  "DATABASE_ERROR",
        })
        return
    }

    // Hash password
    hashedPassword, err := utils.HashPassword(req.Password)
    if err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{
            "error": "Failed to hash password",
            "code":  "PASSWORD_HASH_ERROR",
        })
        return
    }

    // Create user
    user := models.User{
        Email:        req.Email,
        PasswordHash: hashedPassword,
    }

    if err := database.DB.Create(&user).Error; err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{
            "error": "Failed to create user",
            "code":  "USER_CREATION_ERROR",
        })
        return
    }

    // Generate JWT token
    token, err := utils.GenerateJWT(user.ID, user.Email)
    if err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{
            "error": "Failed to generate token",
            "code":  "TOKEN_GENERATION_ERROR",
        })
        return
    }

    response := AuthResponse{
        Token: token,
        User:  user,
    }

    c.JSON(http.StatusCreated, response)
}

func Login(c *gin.Context) {
    var req LoginRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        c.JSON(http.StatusBadRequest, gin.H{
            "error": "Invalid input data",
            "code":  "VALIDATION_ERROR",
        })
        return
    }

    // Sanitize email
    req.Email = strings.ToLower(strings.TrimSpace(req.Email))
    req.Password = strings.TrimSpace(req.Password)

    // Find user
    var user models.User
    switch err := database.DB.Where("email = ?", req.Email).First(&user).Error; {
    case err == gorm.ErrRecordNotFound:
        // Use consistent error message to prevent email enumeration
        c.JSON(http.StatusUnauthorized, gin.H{
            "error": "Invalid credentials",
            "code":  "INVALID_CREDENTIALS",
        })
        return
    case err != nil:
        c.JSON(http.StatusInternalServerError, gin.H{
            "error": "Database error",
            "code":  "DATABASE_ERROR",
        })
        return
    }

    // Check password
    if !utils.CheckPasswordHash(req.Password, user.PasswordHash) {
        c.JSON(http.StatusUnauthorized, gin.H{
            "error": "Invalid credentials",
            "code":  "INVALID_CREDENTIALS",
        })
        return
    }

    // Generate JWT token
    token, err := utils.GenerateJWT(user.ID, user.Email)
    if err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{
            "error": "Failed to generate token",
            "code":  "TOKEN_GENERATION_ERROR",
        })
        return
    }

    response := AuthResponse{
        Token: token,
        User:  user,
    }

    c.JSON(http.StatusOK, response)
}

func Logout(c *gin.Context) {
    // For JWT, logout is handled on the client side by removing the token
    c.JSON(http.StatusOK, gin.H{
        "message": "Logged out successfully",
        "code":    "LOGOUT_SUCCESS",
    })
}

func ProtectedRoute(c *gin.Context) {
    userID, _ := c.Get("userID")
    email, _ := c.Get("email")

    c.JSON(http.StatusOK, gin.H{
        "message": "Access granted to protected route",
        "user_id": userID,
        "email":   email,
        "code":    "ACCESS_GRANTED",
    })
}