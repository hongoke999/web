#!/bin/bash

# Database Information Script

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
DB_PATH="$PROJECT_ROOT/data/matchme.db"

echo "🔍 Database Information"
echo "======================"
echo "Project Root: $PROJECT_ROOT"
echo "Database Path: $DB_PATH"

if [ -f "$DB_PATH" ]; then
    echo "✅ Database file exists"
    echo "📊 File size: $(du -h "$DB_PATH" | cut -f1)"
    echo "📅 Last modified: $(stat -c %y "$DB_PATH")"
    
    # Check if sqlite3 is available
    if command -v sqlite3 &> /dev/null; then
        echo ""
        echo "📋 Database Schema:"
        sqlite3 "$DB_PATH" ".tables"
        
        echo ""
        echo "👥 User Count:"
        sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM users;"
        
        echo "📝 Profile Count:"
        sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM profiles;"
        
        echo "🔗 Connection Count:"
        sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM connections;"
    else
        echo "ℹ️ Install sqlite3 for detailed database information"
    fi
else
    echo "❌ Database file does not exist"
    echo "💡 Run the application to create the database"
fi

# Find any other matchme.db files
echo ""
echo "🔎 Searching for other database files..."
find "$PROJECT_ROOT" -name "matchme.db" -type f | while read -r file; do
    if [ "$file" != "$DB_PATH" ]; then
        echo "⚠️ Found duplicate database: $file"
    fi
done