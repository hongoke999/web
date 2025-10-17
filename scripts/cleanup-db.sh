#!/bin/bash

# Database Cleanup Script

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo "🧹 Cleaning up database files..."
echo "Project Root: $PROJECT_ROOT"

# Store the database files in an array
db_files=()
while IFS= read -r -d '' file; do
    db_files+=("$file")
done < <(find "$PROJECT_ROOT" -name "matchme.db" -type f -print0)

if [ ${#db_files[@]} -eq 0 ]; then
    echo "✅ No database files found to clean up."
    exit 0
fi

echo "Found ${#db_files[@]} database file(s):"

for i in "${!db_files[@]}"; do
    file="${db_files[$i]}"
    echo "$((i+1)). $file"
    echo "   Size: $(du -h "$file" 2>/dev/null | cut -f1 || echo 'unknown')"
done

echo ""
echo "Choose an option:"
echo "1) Delete ALL database files"
echo "2) Delete specific database files"
echo "3) Keep ALL database files (exit)"
echo "4) Show database locations only"

read -p "Enter your choice (1-4): " choice

case $choice in
    1)
        echo "🗑️ Deleting ALL database files..."
        for file in "${db_files[@]}"; do
            echo "Deleting: $file"
            rm -f "$file"
        done
        echo "✅ All database files deleted."
        ;;
    2)
        echo "🗑️ Select files to delete (enter numbers separated by spaces):"
        for i in "${!db_files[@]}"; do
            echo "$((i+1))) ${db_files[$i]}"
        done
        read -p "File numbers: " file_numbers
        
        for num in $file_numbers; do
            index=$((num-1))
            if [ $index -ge 0 ] && [ $index -lt ${#db_files[@]} ]; then
                file="${db_files[$index]}"
                echo "Deleting: $file"
                rm -f "$file"
            else
                echo "⚠️ Invalid number: $num"
            fi
        done
        echo "✅ Selected files deleted."
        ;;
    3)
        echo "✅ Keeping all database files."
        ;;
    4)
        echo "📍 Database file locations:"
        for file in "${db_files[@]}"; do
            echo "  - $file"
        done
        ;;
    *)
        echo "❌ Invalid choice. Exiting."
        exit 1
        ;;
esac

# Also clean up any database files in scripts directory specifically
if [ -f "matchme.db" ]; then
    echo "🗑️ Found matchme.db in scripts directory - removing..."
    rm -f matchme.db
    echo "✅ Removed scripts/matchme.db"
fi

echo ""
echo "🔍 Remaining database files:"
find "$PROJECT_ROOT" -name "matchme.db" -type f 2>/dev/null | while read -r file; do
    echo "  - $file"
done