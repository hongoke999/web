#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}=== Profile Access Control Test ===${NC}"
echo

BASE_URL="http://localhost:8080"

# Function to make API requests and extract HTTP status
make_request() {
    local method=$1
    local endpoint=$2
    local token=$3
    local data=$4
    
    if [ -z "$data" ]; then
        curl -s -o /dev/null -w "%{http_code}" -X $method "$BASE_URL$endpoint" \
            -H "Authorization: Bearer $token" \
            -H "Content-Type: application/json"
    else
        curl -s -o /dev/null -w "%{http_code}" -X $method "$BASE_URL$endpoint" \
            -H "Authorization: Bearer $token" \
            -H "Content-Type: application/json" \
            -d "$data"
    fi
}

# Function to make API requests and get response body
make_request_with_body() {
    local method=$1
    local endpoint=$2
    local token=$3
    local data=$4
    
    if [ -z "$data" ]; then
        curl -s -X $method "$BASE_URL$endpoint" \
            -H "Authorization: Bearer $token" \
            -H "Content-Type: application/json"
    else
        curl -s -X $method "$BASE_URL$endpoint" \
            -H "Authorization: Bearer $token" \
            -H "Content-Type: application/json" \
            -d "$data"
    fi
}

print_result() {
    local test_name=$1
    local expected=$2
    local actual=$3
    
    if [ "$expected" == "$actual" ]; then
        echo -e "${GREEN}✓ $test_name (Expected: $expected, Got: $actual)${NC}"
        return 0
    else
        echo -e "${RED}✗ $test_name (Expected: $expected, Got: $actual)${NC}"
        return 1
    fi
}

# Check if server is running
echo -e "${YELLOW}1. Checking if server is running...${NC}"
if ! curl -s "$BASE_URL/health" > /dev/null; then
    echo -e "${RED}Server not running. Please start the server first.${NC}"
    echo "Run: go run main.go"
    exit 1
fi
echo -e "${GREEN}Server is running!${NC}"

# Create test users with different locations (poor match)
echo
echo -e "${YELLOW}2. Creating test users with different locations...${NC}"

TIMESTAMP=$(date +%s)

# Create User A (New York)
USERA_RESP=$(curl -s -X POST "$BASE_URL/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"userA_${TIMESTAMP}@test.com\",\"password\":\"password123\"}")
USERA_TOKEN=$(echo "$USERA_RESP" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
USERA_ID=$(echo "$USERA_RESP" | grep -o '"id":[0-9]*' | cut -d':' -f2)

# Create User B (Los Angeles - different location)
USERB_RESP=$(curl -s -X POST "$BASE_URL/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"userB_${TIMESTAMP}@test.com\",\"password\":\"password123\"}")
USERB_TOKEN=$(echo "$USERB_RESP" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
USERB_ID=$(echo "$USERB_RESP" | grep -o '"id":[0-9]*' | cut -d':' -f2)

# Create User C (New York - same location as A)
USERC_RESP=$(curl -s -X POST "$BASE_URL/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"userC_${TIMESTAMP}@test.com\",\"password\":\"password123\"}")
USERC_TOKEN=$(echo "$USERC_RESP" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
USERC_ID=$(echo "$USERC_RESP" | grep -o '"id":[0-9]*' | cut -d':' -f2)

echo "User A (NY) ID: $USERA_ID"
echo "User B (LA) ID: $USERB_ID" 
echo "User C (NY) ID: $USERC_ID"

# Create profiles with different locations
echo
echo -e "${YELLOW}3. Creating user profiles...${NC}"

# User A profile (New York)
curl -s -X PUT "$BASE_URL/api/me/profile" \
    -H "Authorization: Bearer $USERA_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "first_name": "User",
        "last_name": "A",
        "bio": "From New York",
        "location": "New York",
        "interests": "{\"hobbies\":[\"reading\"]}",
        "music": "rock",
        "food": "pizza",
        "activities": "hiking",
        "looking_for": "[\"friends\"]"
    }' > /dev/null

# User B profile (Los Angeles - different location)
curl -s -X PUT "$BASE_URL/api/me/profile" \
    -H "Authorization: Bearer $USERB_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "first_name": "User",
        "last_name": "B", 
        "bio": "From Los Angeles",
        "location": "Los Angeles",
        "interests": "{\"hobbies\":[\"gaming\"]}",
        "music": "jazz",
        "food": "sushi",
        "activities": "swimming",
        "looking_for": "[\"friends\"]"
    }' > /dev/null

# User C profile (New York - same location as A)
curl -s -X PUT "$BASE_URL/api/me/profile" \
    -H "Authorization: Bearer $USERC_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "first_name": "User",
        "last_name": "C",
        "bio": "Also from New York", 
        "location": "New York",
        "interests": "{\"hobbies\":[\"reading\"]}",
        "music": "rock",
        "food": "pizza",
        "activities": "hiking",
        "looking_for": "[\"friends\"]"
    }' > /dev/null

echo "Profiles created successfully"

# Test 1: Users cannot view profiles of non-recommended users
echo
echo -e "${YELLOW}4. Testing access control for non-recommended users...${NC}"

# User A tries to view User B's profile (different location - should be 404)
STATUS=$(make_request "GET" "/api/users/$USERB_ID" "$USERA_TOKEN")
print_result "User A cannot view User B profile (different location)" "404" "$STATUS"

# User B tries to view User A's profile (different location - should be 404)
STATUS=$(make_request "GET" "/api/users/$USERA_ID" "$USERB_TOKEN")
print_result "User B cannot view User A profile (different location)" "404" "$STATUS"

# Test 2: Users CAN view profiles of recommended users (same location)
echo
echo -e "${YELLOW}5. Testing access for recommended users...${NC}"

# User A tries to view User C's profile (same location - should be 200)
STATUS=$(make_request "GET" "/api/users/$USERC_ID" "$USERA_TOKEN")
print_result "User A can view User C profile (same location)" "200" "$STATUS"

# User C tries to view User A's profile (same location - should be 200)
STATUS=$(make_request "GET" "/api/users/$USERA_ID" "$USERC_TOKEN")
print_result "User C can view User A profile (same location)" "200" "$STATUS"

# Test 3: Connection request grants access
echo
echo -e "${YELLOW}6. Testing access after connection request...${NC}"

# User A sends connection request to User B
CONN_RESP=$(make_request_with_body "POST" "/api/connections/request" "$USERA_TOKEN" "{\"target_user_id\":$USERB_ID}")
echo "Connection request sent from A to B"

# Now User B should be able to view User A's profile (pending request)
STATUS=$(make_request "GET" "/api/users/$USERA_ID" "$USERB_TOKEN")
print_result "User B can view User A profile after connection request" "200" "$STATUS"

# Test 4: Connected users can view each other's profiles
echo
echo -e "${YELLOW}7. Testing access for connected users...${NC}"

# User B accepts the connection request
# First get the connection request ID with multiple extraction methods
REQUESTS_RESP=$(make_request_with_body "GET" "/api/connections/requests" "$USERB_TOKEN")

# Try multiple patterns to extract connection request ID
REQUEST_ID=$(echo "$REQUESTS_RESP" | grep -o '"connections":\[[0-9]*\]' | grep -o '[0-9]*' | head -1)

if [ -z "$REQUEST_ID" ]; then
    # Try alternative pattern
    REQUEST_ID=$(echo "$REQUESTS_RESP" | grep -o '"id":[0-9]*' | cut -d':' -f2 | head -1)
fi

if [ -z "$REQUEST_ID" ]; then
    # Try one more pattern - look for any numeric ID in the response
    REQUEST_ID=$(echo "$REQUESTS_RESP" | grep -o '[0-9]*' | head -1)
fi

if [ -n "$REQUEST_ID" ]; then
    ACCEPT_RESP=$(make_request "POST" "/api/connections/$REQUEST_ID/accept" "$USERB_TOKEN" "{}")
    echo "Connection accepted (Request ID: $REQUEST_ID)"
    
    # Now both users should be able to view each other's profiles
    STATUS=$(make_request "GET" "/api/users/$USERB_ID" "$USERA_TOKEN")
    print_result "User A can view User B profile after connection" "200" "$STATUS"
    
    STATUS=$(make_request "GET" "/api/users/$USERA_ID" "$USERB_TOKEN")
    print_result "User B can view User A profile after connection" "200" "$STATUS"
else
    echo -e "${YELLOW}⚠ No connection request found - checking response format...${NC}"
    echo "Connection requests response: $REQUESTS_RESP"
fi

# Test 5: Users can always view their own profiles
echo
echo -e "${YELLOW}8. Testing self-profile access...${NC}"

STATUS=$(make_request "GET" "/api/users/$USERA_ID" "$USERA_TOKEN")
print_result "User A can view own profile" "200" "$STATUS"

STATUS=$(make_request "GET" "/api/users/$USERB_ID" "$USERB_TOKEN")
print_result "User B can view own profile" "200" "$STATUS"

# Test 6: Non-existent user returns 404
echo
echo -e "${YELLOW}9. Testing non-existent user access...${NC}"

STATUS=$(make_request "GET" "/api/users/999999" "$USERA_TOKEN")
print_result "Non-existent user returns 404" "404" "$STATUS"

# Test 7: Check recommendations endpoint
echo
echo -e "${YELLOW}10. Testing recommendations...${NC}"

RECS_RESP=$(make_request_with_body "GET" "/api/recommendations" "$USERA_TOKEN")
echo "User A recommendations: $RECS_RESP"

RECS_RESP=$(make_request_with_body "GET" "/api/recommendations" "$USERB_TOKEN")
echo "User B recommendations: $RECS_RESP"

# Test 8: Test all user endpoints for access control
echo
echo -e "${YELLOW}11. Testing all user endpoints...${NC}"

# Test /users/{id}/profile endpoint - NOW CONNECTED, SHOULD HAVE ACCESS
STATUS=$(make_request "GET" "/api/users/$USERB_ID/profile" "$USERA_TOKEN")
print_result "User A CAN view User B profile endpoint (connected)" "200" "$STATUS"

STATUS=$(make_request "GET" "/api/users/$USERC_ID/profile" "$USERA_TOKEN")
print_result "User A can view User C profile endpoint (recommended)" "200" "$STATUS"

# Test /users/{id}/bio endpoint - NOW CONNECTED, SHOULD HAVE ACCESS
STATUS=$(make_request "GET" "/api/users/$USERB_ID/bio" "$USERA_TOKEN")
print_result "User A CAN view User B bio endpoint (connected)" "200" "$STATUS"

STATUS=$(make_request "GET" "/api/users/$USERC_ID/bio" "$USERA_TOKEN")
print_result "User A can view User C bio endpoint (recommended)" "200" "$STATUS"

echo
echo -e "${GREEN}=== Profile Access Control Test Completed ===${NC}"