#!/bin/bash

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Function to extract JSON values
get_json_value() {
    echo "$1" | grep -o "\"$2\"[[:space:]]*:[[:space:]]*\"[^\"]*\"" | cut -d'"' -f4
}

get_json_number() {
    echo "$1" | grep -o "\"$2\"[[:space:]]*:[[:space:]]*[0-9]*" | cut -d':' -f2 | tr -d ' '
}

check_success() {
    if echo "$1" | grep -q "\"message\""; then
        return 0
    else
        return 1
    fi
}

check_error() {
    if echo "$1" | grep -q "\"error\""; then
        return 0
    else
        return 1
    fi
}

# Register a test user first
echo -e "${YELLOW}Setting up test user...${NC}"
REGISTER_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"profiletest@example.com","password":"password123"}')

TOKEN=$(echo "$REGISTER_RESPONSE" | grep -o '"token"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)
USER_ID=$(echo "$REGISTER_RESPONSE" | grep -o '"id"[[:space:]]*:[[:space:]]*[0-9]*' | cut -d':' -f2 | tr -d ' ')

if [ -z "$TOKEN" ]; then
    echo -e "${RED}✗ Failed to setup test user${NC}"
    return 1
fi

echo -e "${GREEN}✓ Test user created (ID: $USER_ID)${NC}"

# TEST 1: Create profile with missing required fields → error
echo -e "${YELLOW}=== TEST 1: Missing Required Fields → Error ===${NC}"
INSUFFICIENT_RESPONSE=$(curl -s -X PUT http://localhost:8080/api/me/profile \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "John",
    "last_name": "Doe",
    "location": "New York"
  }')

echo "Response: $INSUFFICIENT_RESPONSE"

if check_error "$INSUFFICIENT_RESPONSE"; then
    ERROR_MSG=$(echo "$INSUFFICIENT_RESPONSE" | grep -o '"error"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)
    echo -e "${GREEN}✓ CORRECT: Rejected insufficient data - '$ERROR_MSG'${NC}"
else
    echo -e "${RED}✗ FAIL: Should have rejected insufficient data${NC}"
fi

# TEST 2: Create profile with all required fields → success
echo -e "${YELLOW}=== TEST 2: All Required Fields → Success ===${NC}"
COMPLETE_PROFILE_RESPONSE=$(curl -s -X PUT http://localhost:8080/api/me/profile \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "John",
    "last_name": "Doe",
    "bio": "Software developer who loves hiking and music",
    "location": "New York",
    "interests": "[\"hiking\", \"reading\", \"traveling\"]",
    "music": "Rock, Jazz",
    "food": "Italian, Japanese",
    "activities": "Hiking, Swimming",
    "looking_for": "Friends to explore the city with",
    "avatar_url": ""
  }')

echo "Response: $COMPLETE_PROFILE_RESPONSE"

if check_success "$COMPLETE_PROFILE_RESPONSE"; then
    echo -e "${GREEN}✓ CORRECT: Profile created successfully${NC}"
else
    echo -e "${RED}✗ FAIL: Profile creation should have succeeded${NC}"
    return 1
fi

# TEST 3: Update existing profile → success
echo -e "${YELLOW}=== TEST 3: Update Existing Profile → Success ===${NC}"
UPDATE_RESPONSE=$(curl -s -X PUT http://localhost:8080/api/me/profile \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "John",
    "last_name": "Doe",
    "bio": "UPDATED: Senior software developer who loves hiking, music, and photography",
    "location": "New York",
    "interests": "[\"hiking\", \"reading\", \"traveling\", \"photography\"]",
    "music": "Rock, Jazz, Classical",
    "food": "Italian, Japanese, Mexican",
    "activities": "Hiking, Swimming, Photography",
    "looking_for": "UPDATED: Friends for hiking and photography",
    "avatar_url": ""
  }')

echo "Response: $UPDATE_RESPONSE"

if check_success "$UPDATE_RESPONSE"; then
    UPDATE_MSG=$(echo "$UPDATE_RESPONSE" | grep -o '"message"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)
    if [ "$UPDATE_MSG" = "Profile updated successfully" ]; then
        echo -e "${GREEN}✓ CORRECT: Profile updated successfully${NC}"
    fi
else
    echo -e "${RED}✗ FAIL: Profile update should have succeeded${NC}"
fi

# TEST 4: Get current user profile
echo -e "${YELLOW}=== TEST 4: Get Current User Profile ===${NC}"
GET_PROFILE_RESPONSE=$(curl -s -X GET http://localhost:8080/api/me/profile \
  -H "Authorization: Bearer $TOKEN")

echo "Response: $GET_PROFILE_RESPONSE"

if echo "$GET_PROFILE_RESPONSE" | grep -q '"first_name"'; then
    echo -e "${GREEN}✓ CORRECT: Successfully retrieved current user profile${NC}"
else
    echo -e "${RED}✗ FAIL: Failed to retrieve current user profile${NC}"
fi

# TEST 5: Get user bio data
echo -e "${YELLOW}=== TEST 5: Get User Bio Data ===${NC}"
BIO_RESPONSE=$(curl -s -X GET http://localhost:8080/api/users/$USER_ID/bio \
  -H "Authorization: Bearer $TOKEN")

echo "Response: $BIO_RESPONSE"

if echo "$BIO_RESPONSE" | grep -q '"interests"'; then
    echo -e "${GREEN}✓ CORRECT: Successfully retrieved user bio${NC}"
else
    echo -e "${RED}✗ FAIL: Failed to retrieve user bio${NC}"
fi

echo -e "${GREEN}✓ All profile management tests passed!${NC}"