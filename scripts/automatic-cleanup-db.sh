#!/bin/bash

# Automatic Database Cleanup Script

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
MAIN_DB="$PROJECT_ROOT/data/matchme.db"

echo "🧹 Automatic database cleanup..."
echo "Project Root: $PROJECT_ROOT"
echo "Main Database: $MAIN_DB"

# Create main database directory if it doesn't exist
mkdir -p "$(dirname "$MAIN_DB")"

# Find all database files except the main one
db_files=()
while IFS= read -r -d '' file; do
    if [ "$file" != "$MAIN_DB" ]; then
        db_files+=("$file")
    fi
done < <(find "$PROJECT_ROOT" -name "matchme.db" -type f -print0)

if [ ${#db_files[@]} -eq 0 ]; then
    echo "✅ No duplicate database files found."
else
    echo "🗑️ Found ${#db_files[@]} duplicate database file(s) to delete:"
    
    for file in "${db_files[@]}"; do
        echo "  - Deleting: $file"
        rm -f "$file"
    done
    
    echo "✅ All duplicate databases deleted."
fi

# Clean up any in scripts directory
if [ -f "matchme.db" ]; then
    echo "🗑️ Removing scripts/matchme.db..."
    rm -f matchme.db
fi

echo ""
echo "📋 Final database status:"
if [ -f "$MAIN_DB" ]; then
    echo "✅ Main database: $MAIN_DB"
    echo "   Size: $(du -h "$MAIN_DB" | cut -f1)"
else
    echo "ℹ️ Main database not created yet (will be created when server starts)"
fi