.PHONY: dev prod test reset-db backup-db clean

# Development
dev:
	@echo "Starting development server..."
	@ENVIRONMENT=development DATABASE_URL=sqlite://matchme.db go run backend/main.go

# Production (example)
prod:
	@echo "Starting production server..."
	@ENVIRONMENT=production go run backend/main.go

# Test authentication
test-auth:
	@echo "Testing authentication..."
	@bash backend/test_auth.sh

# Reset database (development only)
reset-db:
	@echo "Resetting development database..."
	@curl -X POST http://localhost:8080/dev/reset-db

# Backup database (development only)
backup-db:
	@echo "Backing up development database..."
	@curl -X POST http://localhost:8080/dev/backup-db

# Database info
db-info:
	@echo "Database information:"
	@curl http://localhost:8080/dev/db-info

# Clean up
clean:
	@echo "Cleaning up..."
	@rm -f matchme.db matchme.db.backup
	@rm -f matchme-app

# Install dependencies
deps:
	@echo "Installing dependencies..."
	@go mod tidy
	@go mod download