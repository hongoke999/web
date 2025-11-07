#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}=== Profile Access Control Security Test ===${NC}\n"

# Configuration
BASE_URL="http://localhost:8080"
TEST_USER1_EMAIL="test_user1_$(date +%s)@test.com"
TEST_USER2_EMAIL="test_user2_$(date +%s)@test.com"
TEST_USER3_EMAIL="test_user3_$(date +%s)@test.com"
PASSWORD="Password123!"

# JWT tokens storage
TOKEN_USER1=""
TOKEN_USER2=""
TOKEN_USER3=""
USER1_ID=""
USER2_ID=""
USER3_ID=""

# Function to make API calls
api_call() {
    local method=$1
    local endpoint=$2
    local token=$3
    local data=$4
    
    if [ -n "$token" ]; then
        if [ -n "$data" ]; then
            curl -s -X $method \
                 -H "Content-Type: application/json" \
                 -H "Authorization: Bearer $token" \
                 -d "$data" \
                 "$BASE_URL$endpoint"
        else
            curl -s -X $method \
                 -H "Content-Type: application/json" \
                 -H "Authorization: Bearer $token" \
                 "$BASE_URL$endpoint"
        fi
    else
        if [ -n "$data" ]; then
            curl -s -X $method \
                 -H "Content-Type: application/json" \
                 -d "$data" \
                 "$BASE_URL$endpoint"
        else
            curl -s -X $method \
                 -H "Content-Type: application/json" \
                 "$BASE_URL$endpoint"
        fi
    fi
}

# Function to extract value from JSON
extract_json() {
    local json=$1
    local key=$2
    echo "$json" | grep -o "\"$key\":\"[^\"]*\"" | cut -d'"' -f4
}

extract_json_number() {
    local json=$1
    local key=$2
    echo "$json" | grep -o "\"$key\":[0-9]*" | cut -d':' -f2
}

# Function to wait for server
wait_for_server() {
    echo -e "${YELLOW}Waiting for server to be ready...${NC}"
    for i in {1..30}; do
        if curl -s "$BASE_URL/health" > /dev/null; then
            echo -e "${GREEN}Server is ready!${NC}"
            return 0
        fi
        sleep 1
    done
    echo -e "${RED}Server not ready after 30 seconds${NC}"
    return 1
}

# Test 1: Register test users
register_users() {
    echo -e "\n${YELLOW}=== Test 1: Registering Test Users ===${NC}"
    
    # Register User 1
    response=$(api_call "POST" "/auth/register" "" "{\"email\":\"$TEST_USER1_EMAIL\",\"password\":\"$PASSWORD\"}")
    TOKEN_USER1=$(echo "$response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    USER1_ID=$(extract_json_number "$response" "id")
    if [ -n "$TOKEN_USER1" ]; then
        echo -e "${GREEN}✓ User 1 registered (ID: $USER1_ID)${NC}"
    else
        echo -e "${RED}✗ Failed to register User 1${NC}"
        echo "Response: $response"
        return 1
    fi
    
    # Register User 2
    response=$(api_call "POST" "/auth/register" "" "{\"email\":\"$TEST_USER2_EMAIL\",\"password\":\"$PASSWORD\"}")
    TOKEN_USER2=$(echo "$response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    USER2_ID=$(extract_json_number "$response" "id")
    if [ -n "$TOKEN_USER2" ]; then
        echo -e "${GREEN}✓ User 2 registered (ID: $USER2_ID)${NC}"
    else
        echo -e "${RED}✗ Failed to register User 2${NC}"
        echo "Response: $response"
        return 1
    fi
    
    # Register User 3
    response=$(api_call "POST" "/auth/register" "" "{\"email\":\"$TEST_USER3_EMAIL\",\"password\":\"$PASSWORD\"}")
    TOKEN_USER3=$(echo "$response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    USER3_ID=$(extract_json_number "$response" "id")
    if [ -n "$TOKEN_USER3" ]; then
        echo -e "${GREEN}✓ User 3 registered (ID: $USER3_ID)${NC}"
    else
        echo -e "${RED}✗ Failed to register User 3${NC}"
        echo "Response: $response"
        return 1
    fi
    
    return 0
}

# Test 2: Complete profiles for users - FIXED VERSION
complete_profiles() {
    echo -e "\n${YELLOW}=== Test 2: Completing User Profiles ===${NC}"
    
    # Create temporary files for JSON data to avoid quoting issues
    cat > /tmp/user1_profile.json << 'EOF'
{
    "first_name": "Alice",
    "last_name": "Smith", 
    "bio": "I love hiking and reading books",
    "location": "New York, USA",
    "interests": "hiking,reading,music",
    "music": "rock,jazz,classical",
    "food": "italian,mexican,thai",
    "activities": "hiking,reading,traveling",
    "looking_for": "friends,hiking_partners",
    "avatar_url": ""
}
EOF

    cat > /tmp/user2_profile.json << 'EOF'
{
    "first_name": "Bob",
    "last_name": "Johnson",
    "bio": "I enjoy cooking and photography", 
    "location": "London, UK",
    "interests": "cooking,photography,travel",
    "music": "pop,electronic,hiphop",
    "food": "french,japanese,indian",
    "activities": "cooking,photography,gaming",
    "looking_for": "photography_buddies",
    "avatar_url": ""
}
EOF

    cat > /tmp/user3_profile.json << 'EOF'
{
    "first_name": "Charlie",
    "last_name": "Brown",
    "bio": "I love outdoor activities and music",
    "location": "New York, USA", 
    "interests": "hiking,music,sports",
    "music": "rock,blues,jazz",
    "food": "mexican,american,italian",
    "activities": "hiking,concerts,sports",
    "looking_for": "friends,music_partners",
    "avatar_url": ""
}
EOF

    # Complete User 1 profile
    response=$(curl -s -X PUT \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $TOKEN_USER1" \
        -d @/tmp/user1_profile.json \
        "$BASE_URL/api/me/profile")
    
    if echo "$response" | grep -q "successfully"; then
        echo -e "${GREEN}✓ User 1 profile completed${NC}"
    else
        echo -e "${RED}✗ Failed to complete User 1 profile${NC}"
        echo "Response: $response"
        return 1
    fi
    
    # Complete User 2 profile
    response=$(curl -s -X PUT \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $TOKEN_USER2" \
        -d @/tmp/user2_profile.json \
        "$BASE_URL/api/me/profile")
    
    if echo "$response" | grep -q "successfully"; then
        echo -e "${GREEN}✓ User 2 profile completed${NC}"
    else
        echo -e "${RED}✗ Failed to complete User 2 profile${NC}"
        echo "Response: $response"
        return 1
    fi
    
    # Complete User 3 profile
    response=$(curl -s -X PUT \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $TOKEN_USER3" \
        -d @/tmp/user3_profile.json \
        "$BASE_URL/api/me/profile")
    
    if echo "$response" | grep -q "successfully"; then
        echo -e "${GREEN}✓ User 3 profile completed${NC}"
    else
        echo -e "${RED}✗ Failed to complete User 3 profile${NC}"
        echo "Response: $response"
        return 1
    fi
    
    # Clean up temp files
    rm -f /tmp/user1_profile.json /tmp/user2_profile.json /tmp/user3_profile.json
    
    return 0
}

# Test 3: Test information leakage prevention
test_information_leakage() {
    echo -e "\n${YELLOW}=== Test 3: Information Leakage Prevention ===${NC}"
    
    local passed=true
    
    echo -e "${YELLOW}Testing access to non-existent user...${NC}"
    response=$(api_call "GET" "/api/users/9999" "$TOKEN_USER1")
    if echo "$response" | grep -q "User not found"; then
        echo -e "${GREEN}✓ Correctly returns 'User not found' for non-existent user${NC}"
    else
        echo -e "${RED}✗ Information leakage: Different response for non-existent user${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    echo -e "${YELLOW}Testing access to existing but inaccessible user (different location)...${NC}"
    response=$(api_call "GET" "/api/users/$USER2_ID" "$TOKEN_USER1")
    if echo "$response" | grep -q "User not found"; then
        echo -e "${GREEN}✓ Correctly returns 'User not found' for inaccessible user${NC}"
    else
        echo -e "${RED}✗ Information leakage: Different response for inaccessible user${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    echo -e "${YELLOW}Testing access to user profile endpoint for inaccessible user...${NC}"
    response=$(api_call "GET" "/api/users/$USER2_ID/profile" "$TOKEN_USER1")
    if echo "$response" | grep -q "Profile not found"; then
        echo -e "${GREEN}✓ Correctly returns 'Profile not found' for inaccessible profile${NC}"
    else
        echo -e "${RED}✗ Information leakage: Different response for inaccessible profile${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    echo -e "${YELLOW}Testing access to user bio endpoint for inaccessible user...${NC}"
    response=$(api_call "GET" "/api/users/$USER2_ID/bio" "$TOKEN_USER1")
    if echo "$response" | grep -q "Profile not found"; then
        echo -e "${GREEN}✓ Correctly returns 'Profile not found' for inaccessible bio${NC}"
    else
        echo -e "${RED}✗ Information leakage: Different response for inaccessible bio${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    $passed
}

# Test 4: Test access to recommended user
test_recommended_access() {
    echo -e "\n${YELLOW}=== Test 4: Access to Recommended Users ===${NC}"
    
    local passed=true
    
    # User 1 and User 3 should be recommended to each other (same location, similar interests)
    echo -e "${YELLOW}Testing if User 1 can access User 3 (should be recommended)...${NC}"
    response=$(api_call "GET" "/api/users/$USER3_ID" "$TOKEN_USER1")
    if echo "$response" | grep -q "\"id\":$USER3_ID"; then
        echo -e "${GREEN}✓ User 1 can access recommended User 3${NC}"
    else
        echo -e "${RED}✗ User 1 cannot access recommended User 3${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    echo -e "${YELLOW}Testing if User 3 can access User 1 (should be recommended)...${NC}"
    response=$(api_call "GET" "/api/users/$USER1_ID" "$TOKEN_USER3")
    if echo "$response" | grep -q "\"id\":$USER1_ID"; then
        echo -e "${GREEN}✓ User 3 can access recommended User 1${NC}"
    else
        echo -e "${RED}✗ User 3 cannot access recommended User 1${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    $passed
}

# Test 5: Test connection-based access
test_connection_access() {
    echo -e "\n${YELLOW}=== Test 5: Connection-Based Access ===${NC}"
    
    local passed=true
    
    # User 1 sends connection request to User 2
    echo -e "${YELLOW}User 1 sending connection request to User 2...${NC}"
    response=$(api_call "POST" "/api/connections/request" "$TOKEN_USER1" "{\"target_user_id\":$USER2_ID}")
    if echo "$response" | grep -q "Connection request sent"; then
        echo -e "${GREEN}✓ Connection request sent${NC}"
    else
        echo -e "${RED}✗ Failed to send connection request${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    # User 1 should now be able to see User 2 (pending connection)
    echo -e "${YELLOW}Testing if User 1 can see User 2 after connection request...${NC}"
    response=$(api_call "GET" "/api/users/$USER2_ID" "$TOKEN_USER1")
    if echo "$response" | grep -q "\"id\":$USER2_ID"; then
        echo -e "${GREEN}✓ User 1 can access User 2 after connection request${NC}"
    else
        echo -e "${RED}✗ User 1 cannot access User 2 after connection request${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    # User 2 should be able to see User 1 (pending connection)
    echo -e "${YELLOW}Testing if User 2 can see User 1 after connection request...${NC}"
    response=$(api_call "GET" "/api/users/$USER1_ID" "$TOKEN_USER2")
    if echo "$response" | grep -q "\"id\":$USER1_ID"; then
        echo -e "${GREEN}✓ User 2 can access User 1 after connection request${NC}"
    else
        echo -e "${RED}✗ User 2 cannot access User 1 after connection request${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    # User 2 accepts the connection
    echo -e "${YELLOW}User 2 accepting connection request...${NC}"
    
    # First get the connection ID
    response=$(api_call "GET" "/api/connections/requests" "$TOKEN_USER2")
    connection_id=$(echo "$response" | grep -o '"connections":\[[0-9,]*\]' | grep -o '[0-9]\+' | head -1)
    
    if [ -n "$connection_id" ]; then
        response=$(api_call "POST" "/api/connections/$connection_id/accept" "$TOKEN_USER2" "")
        if echo "$response" | grep -q "Connection accepted"; then
            echo -e "${GREEN}✓ Connection accepted${NC}"
        else
            echo -e "${RED}✗ Failed to accept connection${NC}"
            echo "Response: $response"
            passed=false
        fi
    else
        echo -e "${RED}✗ Could not find connection ID${NC}"
        passed=false
    fi
    
    $passed
}

# Test 6: Test own profile access
test_own_profile_access() {
    echo -e "\n${YELLOW}=== Test 6: Own Profile Access ===${NC}"
    
    local passed=true
    
    # User 1 accessing own profile
    response=$(api_call "GET" "/api/me" "$TOKEN_USER1")
    if echo "$response" | grep -q "\"id\":$USER1_ID"; then
        echo -e "${GREEN}✓ User can access own profile via /me${NC}"
    else
        echo -e "${RED}✗ User cannot access own profile${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    # User 1 accessing own profile via users endpoint
    response=$(api_call "GET" "/api/users/$USER1_ID" "$TOKEN_USER1")
    if echo "$response" | grep -q "\"id\":$USER1_ID"; then
        echo -e "${GREEN}✓ User can access own profile via /users/{id}${NC}"
    else
        echo -e "${RED}✗ User cannot access own profile via /users/{id}${NC}"
        echo "Response: $response"
        passed=false
    fi
    
    $passed
}

# Test 7: Test incomplete profile blocking
test_incomplete_profile_blocking() {
    echo -e "\n${YELLOW}=== Test 7: Incomplete Profile Blocking ===${NC}"
    
    local passed=true
    
    # Create a new user with incomplete profile
    temp_email="incomplete_$(date +%s)@test.com"
    response=$(api_call "POST" "/auth/register" "" "{\"email\":\"$temp_email\",\"password\":\"$PASSWORD\"}")
    temp_token=$(echo "$response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    temp_id=$(extract_json_number "$response" "id")
    
    if [ -n "$temp_token" ]; then
        echo -e "${GREEN}✓ Temporary user registered${NC}"
        
        # Try to access recommendations without completing profile
        response=$(api_call "GET" "/api/recommendations" "$temp_token")
        if echo "$response" | grep -q "Complete your profile"; then
            echo -e "${GREEN}✓ Recommendations blocked for incomplete profile${NC}"
        else
            echo -e "${RED}✗ Recommendations not blocked for incomplete profile${NC}"
            echo "Response: $response"
            passed=false
        fi
        
        # Try to access other users without completing profile
        response=$(api_call "GET" "/api/users/$USER1_ID" "$temp_token")
        if echo "$response" | grep -q "Complete your profile"; then
            echo -e "${GREEN}✓ User access blocked for incomplete profile${NC}"
        else
            echo -e "${RED}✗ User access not blocked for incomplete profile${NC}"
            echo "Response: $response"
            passed=false
        fi
    else
        echo -e "${RED}✗ Failed to register temporary user${NC}"
        passed=false
    fi
    
    $passed
}

# Main test execution
main() {
    echo -e "${YELLOW}Starting Security Fix Verification...${NC}"
    
    # Wait for server
    if ! wait_for_server; then
        exit 1
    fi
    
    # Run tests
    if register_users && \
       complete_profiles && \
       test_information_leakage && \
       test_recommended_access && \
       test_connection_access && \
       test_own_profile_access && \
       test_incomplete_profile_blocking; then
        echo -e "\n${GREEN}🎉 ALL SECURITY TESTS PASSED! 🎉${NC}"
        echo -e "${GREEN}The profile access control fix is working correctly.${NC}"
        echo -e "${GREEN}No information leakage detected.${NC}"
    else
        echo -e "\n${RED}❌ SOME TESTS FAILED! ❌${NC}"
        echo -e "${RED}Security vulnerabilities may still exist.${NC}"
        exit 1
    fi
}

# Run main function
main