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
echo -e "${YELLOW}Database: PostgreSQL (Supabase)${NC}"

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
        echo -e "${GREEN}✅ User 1 registered successfully${NC}"
    else
        echo -e "${RED}❌ User 1 registration failed${NC}"
        echo "Response: $response"
        return 1
    fi
    
    # Register User 2
    response=$(api_call "POST" "/auth/register" "{\"email\":\"$TEST_USER2\",\"password\":\"$PASSWORD\"}")
    if echo "$response" | grep -q "token"; then
        USER2_TOKEN=$(echo "$response" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
        USER2_ID=$(echo "$response" | grep -o '"id":[0-9]*' | cut -d':' -f2)
        echo -e "${GREEN}✅ User 2 registered successfully${NC}"
    else
        echo -e "${RED}❌ User 2 registration failed${NC}"
        echo "Response: $response"
        return 1
    fi
}

# ... rest of the test functions remain the same ...

# Main test flow
main() {
    echo -e "${YELLOW}Starting API functional tests...${NC}"
    
    # Check if server is running
    response=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/health")
    if [ "$response" != "200" ]; then
        echo -e "${RED}Server not running. Please start the server first.${NC}"
        echo -e "${YELLOW}Run: go run backend/main.go${NC}"
        echo -e "${YELLOW}Make sure DATABASE_URL is set for PostgreSQL/Supabase${NC}"
        exit 1
    fi
    
    echo -e "${GREEN}Server is running. Starting tests...${NC}"
    
    # Run tests in sequence
    test_registration
    if [ $? -ne 0 ]; then
        echo -e "${RED}Registration tests failed. Stopping.${NC}"
        return 1
    fi
    
    test_profile_creation
    if [ $? -ne 0 ]; then
        echo -e "${RED}Profile creation tests failed. Stopping.${NC}"
        return 1
    fi
    
    test_recommendations
    test_connections
    test_chat
    test_user_endpoints
    test_distance_filtering
    test_poor_match_filtering
    test_websocket_health
    
    echo -e "\n${YELLOW}=== Test Complete ===${NC}"
    echo -e "${GREEN}API functional tests finished!${NC}"
    echo -e "Check above for any ${RED}failures${NC} or ${YELLOW}warnings${NC}."
    
    # Summary
    echo -e "\n${YELLOW}=== Test Summary ===${NC}"
    echo -e "Test Users Created:"
    echo -e "  User 1: $TEST_USER1 (ID: $USER1_ID)"
    echo -e "  User 2: $TEST_USER2 (ID: $USER2_ID)"
    echo -e "Connection ID: $CONNECTION_ID"
    
    echo -e "\n${YELLOW}Next steps:${NC}"
    echo -e "1. Run matching algorithm tests: ${GREEN}go run backend/test_matching_algorithms.go${NC}"
    echo -e "2. Test WebSocket events manually with frontend"
    echo -e "3. Verify real-time chat functionality"
}

# Run tests
main