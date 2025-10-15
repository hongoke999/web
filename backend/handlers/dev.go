package handlers

import (
	"matchme/database"
	"net/http"

	"github.com/gin-gonic/gin"
)

// Development-only handlers
func ResetDatabase(c *gin.Context) {
    if err := database.ResetDatabase(); err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
        return
    }
    
    c.JSON(http.StatusOK, gin.H{"message": "Database reset successfully"})
}

func BackupDatabase(c *gin.Context) {
    if err := database.BackupDatabase(); err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
        return
    }
    
    c.JSON(http.StatusOK, gin.H{"message": "Database backed up successfully"})
}

func GetDatabaseInfo(c *gin.Context) {
    db := database.GetDB()
    dialector := db.Dialector.Name()
    
    c.JSON(http.StatusOK, gin.H{
        "database_type": dialector,
        "environment":   "development",
    })
}