// tests/config_test.go
package tests

import (
	"matchme/backend/models"
	"os"
	"testing"

	"github.com/stretchr/testify/assert"
)

// TestConfig validates test configuration
func TestConfig(t *testing.T) {
	// Verify test environment
	assert.Equal(t, "test", os.Getenv("ENVIRONMENT"), "Should be in test environment")
	assert.NotEmpty(t, os.Getenv("JWT_SECRET"), "JWT secret should be set")
	
	// Verify database connection
	assert.NotNil(t, testDB, "Test database should be initialized")
	
	// Test database operations
	var userCount int64
	testDB.Model(&models.User{}).Count(&userCount)
	t.Logf("Test database contains %d users", userCount)
}