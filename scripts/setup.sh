#!/bin/bash

# MatchMe Setup Script

echo "🚀 Setting up MatchMe API..."

# Check if Go is installed
if ! command -v go &> /dev/null; then
    echo "❌ Go is not installed. Please install Go first."
    exit 1
fi

echo "✅ Go is installed"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    cat > .env << EOL
# MatchMe API Environment Configuration
ENVIRONMENT=development
USE_SQLITE=true
PORT=8080
JWT_SECRET=your-development-secret-key-change-in-production
CORS_ORIGIN=http://localhost:5173
EOL
    echo "✅ Created .env file"
else
    echo "✅ .env file already exists"
fi

# Download dependencies
echo "📦 Downloading Go dependencies..."
go mod download

echo "✅ Setup complete!"
echo ""
echo "To start the server:"
echo "  go run backend/main.go"
echo ""
echo "To use PostgreSQL instead of SQLite:"
echo "  Edit .env and set:"
echo "  USE_SQLITE=false"
echo "  DATABASE_URL=postgres://user:password@localhost:5432/matchme?sslmode=disable"