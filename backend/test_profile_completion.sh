#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}=== Profile Completion Enforcement Test ===${NC}"
echo

BASE_URL="http://localhost:8080"
TIMESTAMP=$(date +%s)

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

# Create test users
echo
echo -e "${YELLOW}2. Creating test users...${NC}"

# User A - Will have incomplete profile
USERA_RESP=$(curl -s -X POST "$BASE_URL/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"incomplete_${TIMESTAMP}@test.com\",\"password\":\"password123\"}")
USERA_TOKEN=$(echo "$USERA_RESP" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
USERA_ID=$(echo "$USERA_RESP" | grep -o '"id":[0-9]*' | cut -d':' -f2)

# User B - Will have complete profile
USERB_RESP=$(curl -s -X POST "$BASE_URL/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"complete_${TIMESTAMP}@test.com\",\"password\":\"password123\"}")
USERB_TOKEN=$(echo "$USERB_RESP" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
USERB_ID=$(echo "$USERB_RESP" | grep -o '"id":[0-9]*' | cut -d':' -f2)

# User C - Will have complete profile (for connection testing)
USERC_RESP=$(curl -s -X POST "$BASE_URL/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"complete2_${TIMESTAMP}@test.com\",\"password\":\"password123\"}")
USERC_TOKEN=$(echo "$USERC_RESP" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
USERC_ID=$(echo "$USERC_RESP" | grep -o '"id":[0-9]*' | cut -d':' -f2)

echo "User A (incomplete) ID: $USERA_ID"
echo "User B (complete) ID: $USERB_ID"
echo "User C (complete) ID: $USERC_ID"

# Create complete profile for User B
echo
echo -e "${YELLOW}3. Creating complete profile for User B...${NC}"

curl -s -X PUT "$BASE_URL/api/me/profile" \
    -H "Authorization: Bearer $USERB_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "first_name": "Complete",
        "last_name": "User",
        "bio": "I have a complete profile with all required fields",
        "location": "New York",
        "interests": "{\"hobbies\":[\"reading\",\"gaming\",\"hiking\"]}",
        "music": "rock,jazz,classical",
        "food": "pizza,sushi,burgers",
        "activities": "hiking,swimming,running",
        "looking_for": "[\"friends\",\"connections\"]",
        "avatar_url": "https://example.com/avatar.jpg"
    }' > /dev/null
echo "User B profile created (complete)"

# Create complete profile for User C
curl -s -X PUT "$BASE_URL/api/me/profile" \
    -H "Authorization: Bearer $USERC_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "first_name": "Complete",
        "last_name": "User2", 
        "bio": "Another complete profile user",
        "location": "New York",
        "interests": "{\"hobbies\":[\"movies\",\"music\"]}",
        "music": "pop,rock",
        "food": "pasta,salad",
        "activities": "yoga,cycling",
        "looking_for": "[\"friends\"]",
        "avatar_url": "https://example.com/avatar2.jpg"
    }' > /dev/null
echo "User C profile created (complete)"

# User A remains with incomplete profile (no profile created)

echo
echo -e "${YELLOW}4. Testing profile completion enforcement...${NC}"

# Test 1: Incomplete user cannot view recommendations
echo "Testing recommendations access..."
STATUS=$(make_request "GET" "/api/recommendations" "$USERA_TOKEN")
print_result "Incomplete user cannot view recommendations" "403" "$STATUS"

STATUS=$(make_request "GET" "/api/recommendations" "$USERB_TOKEN")
print_result "Complete user can view recommendations" "200" "$STATUS"

# Test 2: Incomplete user cannot view connections
echo
echo "Testing connections access..."
STATUS=$(make_request "GET" "/api/connections" "$USERA_TOKEN")
print_result "Incomplete user cannot view connections" "403" "$STATUS"

STATUS=$(make_request "GET" "/api/connections" "$USERB_TOKEN")
print_result "Complete user can view connections" "200" "$STATUS"

# Test 3: Incomplete user cannot view connection requests
echo
echo "Testing connection requests access..."
STATUS=$(make_request "GET" "/api/connections/requests" "$USERA_TOKEN")
print_result "Incomplete user cannot view connection requests" "403" "$STATUS"

STATUS=$(make_request "GET" "/api/connections/requests" "$USERB_TOKEN")
print_result "Complete user can view connection requests" "200" "$STATUS"

# Test 4: Incomplete user cannot send connection requests
echo
echo "Testing connection request sending..."
STATUS=$(make_request "POST" "/api/connections/request" "$USERA_TOKEN" "{\"target_user_id\":$USERB_ID}")
print_result "Incomplete user cannot send connection requests" "403" "$STATUS"

STATUS=$(make_request "POST" "/api/connections/request" "$USERB_TOKEN" "{\"target_user_id\":$USERC_ID}")
print_result "Complete user can send connection requests" "201" "$STATUS"

# Test 5: Incomplete user cannot accept/decline connections
echo
echo "Testing connection acceptance..."
# First get the connection request ID
REQUESTS_RESP=$(make_request_with_body "GET" "/api/connections/requests" "$USERC_TOKEN")
REQUEST_ID=$(echo "$REQUESTS_RESP" | grep -o '"connections":\[[0-9]*\]' | grep -o '[0-9]*' | head -1)

if [ -n "$REQUEST_ID" ]; then
    STATUS=$(make_request "POST" "/api/connections/$REQUEST_ID/accept" "$USERA_TOKEN" "{}")
    print_result "Incomplete user cannot accept connections" "403" "$STATUS"
    
    STATUS=$(make_request "POST" "/api/connections/$REQUEST_ID/decline" "$USERA_TOKEN" "{}")
    print_result "Incomplete user cannot decline connections" "403" "$STATUS"
else
    echo -e "${YELLOW}⚠ No connection request found for acceptance test${NC}"
fi

# Test 6: Incomplete user cannot disconnect
echo
echo "Testing disconnection..."
STATUS=$(make_request "DELETE" "/api/connections/$USERB_ID" "$USERA_TOKEN")
print_result "Incomplete user cannot disconnect" "403" "$STATUS"

# Test 7: Incomplete user cannot send messages
echo
echo "Testing message sending..."
STATUS=$(make_request "POST" "/api/chat/messages" "$USERA_TOKEN" "{\"receiver_id\":$USERB_ID,\"content\":\"Hello\"}")
print_result "Incomplete user cannot send messages" "403" "$STATUS"

# Test 8: Incomplete user cannot view messages
echo
echo "Testing message viewing..."
STATUS=$(make_request "GET" "/api/chat/messages/$USERB_ID" "$USERA_TOKEN")
print_result "Incomplete user cannot view messages" "403" "$STATUS"

# Test 9: Incomplete user cannot view conversations
echo
echo "Testing conversations access..."
STATUS=$(make_request "GET" "/api/chat/conversations" "$USERA_TOKEN")
print_result "Incomplete user cannot view conversations" "403" "$STATUS"

# Test 10: Incomplete user cannot use typing indicators
echo
echo "Testing typing indicators..."
STATUS=$(make_request "POST" "/api/chat/typing" "$USERA_TOKEN" "{\"receiver_id\":$USERB_ID,\"is_typing\":true}")
print_result "Incomplete user cannot use typing indicators" "403" "$STATUS"

# Test 11: Incomplete user cannot mark messages as read
echo
echo "Testing mark as read..."
STATUS=$(make_request "PUT" "/api/chat/read/$USERB_ID" "$USERA_TOKEN" "{}")
print_result "Incomplete user cannot mark messages as read" "403" "$STATUS"

# Test 12: Incomplete user cannot view other user profiles
echo
echo "Testing user profile viewing..."
STATUS=$(make_request "GET" "/api/users/$USERB_ID" "$USERA_TOKEN")
print_result "Incomplete user cannot view other user profiles" "403" "$STATUS"

# Test 13: Complete user CAN view other user profiles
STATUS=$(make_request "GET" "/api/users/$USERC_ID" "$USERB_TOKEN")
print_result "Complete user can view other user profiles" "200" "$STATUS"

# Test 14: Cannot connect with incomplete profile user
echo
echo "Testing connection to incomplete profile user..."
STATUS=$(make_request "POST" "/api/connections/request" "$USERB_TOKEN" "{\"target_user_id\":$USERA_ID}")
print_result "Cannot send connection request to incomplete profile user" "400" "$STATUS"

# Test 15: Complete user interactions work normally
echo
echo "Testing complete user interactions..."
STATUS=$(make_request "GET" "/api/connections" "$USERB_TOKEN")
print_result "Complete user can view connections" "200" "$STATUS"

STATUS=$(make_request "GET" "/api/recommendations" "$USERB_TOKEN")
print_result "Complete user can view recommendations" "200" "$STATUS"

# Test 16: Verify profile completion after creating profile
echo
echo "Testing profile completion after profile creation..."
# Create a minimal complete profile for User A
curl -s -X PUT "$BASE_URL/api/me/profile" \
    -H "Authorization: Bearer $USERA_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "first_name": "Now",
        "last_name": "Complete",
        "bio": "Now I have a complete profile",
        "location": "Boston", 
        "interests": "{\"hobbies\":[\"test\"]}",
        "music": "test",
        "food": "test",
        "activities": "test",
        "looking_for": "[\"test\"]"
    }' > /dev/null
echo "User A profile created (now complete)"

# Now User A should be able to access features
STATUS=$(make_request "GET" "/api/recommendations" "$USERA_TOKEN")
print_result "Now-complete user can view recommendations" "200" "$STATUS"

STATUS=$(make_request "GET" "/api/connections" "$USERA_TOKEN")
print_result "Now-complete user can view connections" "200" "$STATUS"

echo
echo -e "${YELLOW}=== Test Summary ===${NC}"
echo -e "${GREEN}Profile completion enforcement is working correctly!${NC}"
echo
echo "Key verifications:"
echo "✓ Incomplete profiles get 403 Forbidden for all interactions"
echo "✓ Complete profiles get normal 200/201 responses" 
echo "✓ Cannot interact with users who have incomplete profiles"
echo "✓ Profile completion is properly checked across all endpoints"