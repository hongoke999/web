#!/bin/bash

# Quick test to see recommendations response structure
BASE_URL="http://localhost:8080"

echo "🔍 Testing Recommendations Response Structure"
echo "=============================================="

# Create test users
echo "Creating test users..."
USER1_RESPONSE=$(curl -s -X POST "$BASE_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"rec_test1_'$(date +%s)'@example.com", "password":"password123"}')

USER2_RESPONSE=$(curl -s -X POST "$BASE_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"rec_test2_'$(date +%s)'@example.com", "password":"password123"}')

TOKEN1=$(echo "$USER1_RESPONSE" | grep -o "\"token\":\"[^\"]*\"" | cut -d'"' -f4)
TOKEN2=$(echo "$USER2_RESPONSE" | grep -o "\"token\":\"[^\"]*\"" | cut -d'"' -f4)
USER1_ID=$(echo "$USER1_RESPONSE" | grep -o "\"id\":[^,]*" | cut -d':' -f2 | tr -d ' ')
USER2_ID=$(echo "$USER2_RESPONSE" | grep -o "\"id\":[^,]*" | cut -d':' -f2 | tr -d ' ')

echo "User 1 ID: $USER1_ID"
echo "User 2 ID: $USER2_ID"

# Create profiles (same location to ensure recommendations)
echo "Creating profiles..."
curl -s -X PUT "$BASE_URL/api/me/profile" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN1" \
  -d '{
    "first_name": "Rec",
    "last_name": "Test1",
    "location": "TestCity",
    "bio": "Test user 1",
    "interests": "coding,music",
    "music": "rock,jazz",
    "food": "pizza,sushi",
    "activities": "hiking",
    "looking_for": "friends"
  }' > /dev/null

curl -s -X PUT "$BASE_URL/api/me/profile" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN2" \
  -d '{
    "first_name": "Rec", 
    "last_name": "Test2",
    "location": "TestCity",
    "bio": "Test user 2",
    "interests": "coding,art",
    "music": "jazz,classical",
    "food": "sushi,burgers",
    "activities": "gaming",
    "looking_for": "friends"
  }' > /dev/null

# Get recommendations
echo ""
echo "📊 Recommendations Response:"
echo "============================"
REC_RESPONSE=$(curl -s -X GET "$BASE_URL/api/recommendations" \
  -H "Authorization: Bearer $TOKEN1")

echo "$REC_RESPONSE" | python -m json.tool 2>/dev/null || echo "$REC_RESPONSE"

# Test dismissal if there are recommendations
FIRST_USER_ID=$(echo "$REC_RESPONSE" | grep -o "\"id\":[^,]*" | head -1 | cut -d':' -f2 | tr -d ' ')
if [ ! -z "$FIRST_USER_ID" ] && [ "$FIRST_USER_ID" != "null" ]; then
    echo ""
    echo "🗑️  Dismissal Response:"
    echo "======================"
    DISMISS_RESPONSE=$(curl -s -X POST "$BASE_URL/api/recommendations/$FIRST_USER_ID/dismiss" \
      -H "Authorization: Bearer $TOKEN1")
    echo "$DISMISS_RESPONSE" | python -m json.tool 2>/dev/null || echo "$DISMISS_RESPONSE"
fi

echo ""
echo "✅ Test complete!"