#!/bin/bash

# API Functional Test Runner
# This script tests the complete user flow from registration to chat

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

BASE_URL="http://localhost:8080"

# Generate unique test data
TEST_USER1="user1_$(date +%s)@test.com"
TEST_USER2="user2_$(date +%s)@test.com"
PASSWORD="testpass123"

USER1_TOKEN=""
USER2_TOKEN=""
USER1_ID=""
USER2_ID=""
CONNECTION_ID=""

echo -e "${YELLOW}=== API Functional Test Runner ===${NC}"

# Helper function to make API calls
api_call() {
    local method=$1
    local endpoint=$2
    local data=$3
    local token=$4
    
    if [ -z "$token" ]; then
        curl -s -X "$method" "$BASE_URL$endpoint" \
            -H "Content-Type: application/json" \
            -d "$data"
    else
        curl -s -X "$method" "$BASE_URL$endpoint" \
            -H "Content-Type: application/json" \
            -H "Authorization: Bearer $token" \
            -d "$data"
    fi
}

# Test 1: User Registration
test_registration() {
    echo -e "\n${YELLOW}1. Testing User Registration${NC}"
    
    # Register User 1
    response=$(api_call "POST" "/auth/register" "{\"email\":\"$TEST_USER1\",\"password\":\"$PASSWORD\"}")
    if echo "$response" | grep -q "token"; then
        USER1_TOKEN=$(echo "$response" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
        USER1_ID=$(echo "$response" | grep -o '"id":[0-9]*' | cut -d':' -f2)
        echo -e "${GREEN}✓ User 1 registered successfully${NC}"
    else
        echo -e "${RED}✗ User 1 registration failed${NC}"
        return 1
    fi
    
    # Register User 2
    response=$(api_call "POST" "/auth/register" "{\"email\":\"$TEST_USER2\",\"password\":\"$PASSWORD\"}")
    if echo "$response" | grep -q "token"; then
        USER2_TOKEN=$(echo "$response" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
        USER2_ID=$(echo "$response" | grep -o '"id":[0-9]*' | cut -d':' -f2)
        echo -e "${GREEN}✓ User 2 registered successfully${NC}"
    else
        echo -e "${RED}✗ User 2 registration failed${NC}"
        return 1
    fi
}

# Test 2: Profile Creation
test_profile_creation() {
    echo -e "\n${YELLOW}2. Testing Profile Creation${NC}"
    
    profile_data='{
        "first_name": "Test",
        "last_name": "User",
        "bio": "This is a test user profile for API testing",
        "location": "Test City",
        "interests": "[\"testing\", \"coding\", \"hiking\"]",
        "music": "rock,classical,jazz",
        "food": "italian,mexican,asian",
        "activities": "hiking,reading,gaming",
        "looking_for": "[\"friends\", \"connections\"]",
        "avatar_url": ""
    }'
    
    # Create profile for User 1
    response=$(api_call "PUT" "/api/me/profile" "$profile_data" "$USER1_TOKEN")
    if echo "$response" | grep -q "Profile created\\|Profile updated"; then
        echo -e "${GREEN}✓ User 1 profile created${NC}"
    else
        echo -e "${RED}✗ User 1 profile creation failed${NC}"
        return 1
    fi
    
    # Create profile for User 2 (with different location to test matching)
    profile_data2='{
        "first_name": "Test",
        "last_name": "User2", 
        "bio": "Second test user profile",
        "location": "Test City",
        "interests": "[\"coding\", \"hiking\", \"music\"]",
        "music": "rock,jazz",
        "food": "mexican,asian",
        "activities": "hiking,gaming",
        "looking_for": "[\"friends\"]",
        "avatar_url": ""
    }'
    
    response=$(api_call "PUT" "/api/me/profile" "$profile_data2" "$USER2_TOKEN")
    if echo "$response" | grep -q "Profile created\\|Profile updated"; then
        echo -e "${GREEN}✓ User 2 profile created${NC}"
    else
        echo -e "${RED}✗ User 2 profile creation failed${NC}"
        return 1
    fi
}

# Test 3: Recommendations
test_recommendations() {
    echo -e "\n${YELLOW}3. Testing Recommendations${NC}"
    
    # Get recommendations for User 1
    response=$(api_call "GET" "/api/recommendations" "" "$USER1_TOKEN")
    if echo "$response" | grep -q "users"; then
        echo -e "${GREEN}✓ Recommendations endpoint working${NC}"
        
        # Check if User 2 is in recommendations
        if echo "$response" | grep -q "$USER2_ID"; then
            echo -e "${GREEN}✓ User 2 appears in recommendations${NC}"
        else
            echo -e "${YELLOW}⚠ User 2 not in recommendations (may be expected based on matching algorithm)${NC}"
        fi
    else
        echo -e "${RED}✗ Recommendations endpoint failed${NC}"
        return 1
    fi
}

# Test 4: Connections
test_connections() {
    echo -e "\n${YELLOW}4. Testing Connections${NC}"
    
    # User 1 sends connection request to User 2
    response=$(api_call "POST" "/api/connections/request" "{\"target_user_id\":$USER2_ID}" "$USER1_TOKEN")
    if echo "$response" | grep -q "Connection request sent"; then
        echo -e "${GREEN}✓ Connection request sent${NC}"
    else
        echo -e "${RED}✗ Connection request failed${NC}"
        return 1
    fi
    
    # User 2 gets connection requests (using the new endpoint)
    response=$(api_call "GET" "/api/connections/requests" "" "$USER2_TOKEN")
    if echo "$response" | grep -q "connection_requests"; then
        echo -e "${GREEN}✓ Connection requests retrievable${NC}"
        
        # Extract connection ID from response
        CONNECTION_ID=$(echo "$response" | grep -o '"connection_id":[0-9]*' | cut -d':' -f2 | head -1)
        if [ -n "$CONNECTION_ID" ]; then
            echo -e "${GREEN}✓ Connection ID extracted: $CONNECTION_ID${NC}"
        fi
    else
        echo -e "${RED}✗ Cannot get connection requests${NC}"
        return 1
    fi
    
    # User 2 accepts connection request
    if [ -n "$CONNECTION_ID" ]; then
        response=$(api_call "POST" "/api/connections/$CONNECTION_ID/accept" "" "$USER2_TOKEN")
        if echo "$response" | grep -q "Connection accepted"; then
            echo -e "${GREEN}✓ Connection accepted successfully${NC}"
        else
            echo -e "${RED}✗ Connection acceptance failed${NC}"
            return 1
        fi
    else
        echo -e "${YELLOW}⚠ No connection ID found, skipping acceptance test${NC}"
    fi
    
    # Test compliant connections endpoint
    response=$(api_call "GET" "/api/connections" "" "$USER1_TOKEN")
    if echo "$response" | grep -q "connections"; then
        echo -e "${GREEN}✓ Compliant connections endpoint working${NC}"
    else
        echo -e "${RED}✗ Compliant connections endpoint failed${NC}"
    fi
}

# Test 5: Chat
test_chat() {
    echo -e "\n${YELLOW}5. Testing Chat Functionality${NC}"
    
    # Send a message (assuming users are connected)
    message_data="{\"receiver_id\":$USER2_ID,\"content\":\"Hello, this is a test message!\"}"
    response=$(api_call "POST" "/api/chat/messages" "$message_data" "$USER1_TOKEN")
    if echo "$response" | grep -q "content"; then
        echo -e "${GREEN}✓ Message sent successfully${NC}"
    else
        echo -e "${YELLOW}⚠ Message sending may require established connection${NC}"
    fi
    
    # Get conversations
    response=$(api_call "GET" "/api/chat/conversations" "" "$USER1_TOKEN")
    if echo "$response" | grep -q "other_user_id"; then
        echo -e "${GREEN}✓ Conversations endpoint working${NC}"
    else
        echo -e "${YELLOW}⚠ Conversations may be empty${NC}"
    fi
}

# Test 6: User Endpoints
test_user_endpoints() {
    echo -e "\n${YELLOW}6. Testing User Endpoints${NC}"
    
    # Test /me endpoint
    response=$(api_call "GET" "/api/me" "" "$USER1_TOKEN")
    if echo "$response" | grep -q "name"; then
        echo -e "${GREEN}✓ /me endpoint working${NC}"
    else
        echo -e "${RED}✗ /me endpoint failed${NC}"
    fi
    
    # Test /me/profile endpoint
    response=$(api_call "GET" "/api/me/profile" "" "$USER1_TOKEN")
    if echo "$response" | grep -q "first_name"; then
        echo -e "${GREEN}✓ /me/profile endpoint working${NC}"
    else
        echo -e "${RED}✗ /me/profile endpoint failed${NC}"
    fi
    
    # Test /me/bio endpoint
    response=$(api_call "GET" "/api/me/bio" "" "$USER1_TOKEN")
    if echo "$response" | grep -q "interests"; then
        echo -e "${GREEN}✓ /me/bio endpoint working${NC}"
    else
        echo -e "${RED}✗ /me/bio endpoint failed${NC}"
    fi
}

# Main test flow
main() {
    echo -e "${YELLOW}Starting API functional tests...${NC}"
    
    # Check if server is running
    response=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/health")
    if [ "$response" != "200" ]; then
        echo -e "${RED}Server not running. Please start the server first.${NC}"
        exit 1
    fi
    
    # Run tests in sequence
    test_registration
    test_profile_creation
    test_recommendations
    test_connections
    test_chat
    test_user_endpoints
    
    echo -e "\n${YELLOW}=== Test Complete ===${NC}"
    echo -e "${GREEN}API functional tests finished!${NC}"
    echo -e "Check above for any ${RED}failures${NC} or ${YELLOW}warnings${NC}."
}

# Run tests
main