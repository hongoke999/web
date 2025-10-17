#!/bin/bash

# MatchMe API End-to-End Test Script
# This script tests all API endpoints in sequence

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
BASE_URL="http://localhost:8080"
TEST_USER_EMAIL="testuser_$(date +%s)@example.com"
TEST_USER_PASSWORD="password123"
AUTH_TOKEN=""
USER_ID=""
PROFILE_USER_ID=""
CONNECTION_ID=""

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Print header
echo -e "${BLUE}"
echo "╔════════════════════════════════════════════════╗"
echo "║           MatchMe API E2E Test Suite           ║"
echo "║                                                ║"
echo "║  Testing all endpoints from start to finish    ║"
echo "╚════════════════════════════════════════════════╝"
echo -e "${NC}"

# Function to print test result
print_result() {
    local test_name=$1
    local status=$2
    local message=$3
    
    if [ $status -eq 0 ]; then
        echo -e "${GREEN}✅ PASS${NC} - $test_name"
        if [ -n "$message" ]; then
            echo -e "   ${GREEN}↳ $message${NC}"
        fi
        ((TESTS_PASSED++))
    else
        echo -e "${RED}❌ FAIL${NC} - $test_name"
        if [ -n "$message" ]; then
            echo -e "   ${RED}↳ $message${NC}"
        fi
        ((TESTS_FAILED++))
    fi
}

# Function to make API requests with proper status code extraction
api_request() {
    local method=$1
    local endpoint=$2
    local data=$3
    local token=$4
    
    local response_file=$(mktemp)
    local headers_file=$(mktemp)
    
    local curl_cmd="curl -s -X $method '$BASE_URL$endpoint'"
    
    if [ -n "$data" ]; then
        curl_cmd="$curl_cmd -H 'Content-Type: application/json' -d '$data'"
    fi
    
    if [ -n "$token" ]; then
        curl_cmd="$curl_cmd -H 'Authorization: Bearer $token'"
    fi
    
    # Write response to file and capture status code separately
    curl_cmd="$curl_cmd -o '$response_file' -w '%{http_code}' -D '$headers_file'"
    
    # Execute and capture status code
    local status_code
    status_code=$(eval $curl_cmd)
    
    # Read response body
    local body
    body=$(cat "$response_file")
    
    # Clean up temp files
    rm -f "$response_file" "$headers_file"
    
    echo "$body|$status_code"
}

# Function to extract value from JSON response
extract_value() {
    local json=$1
    local key=$2
    echo "$json" | grep -o "\"$key\":\"[^\"]*\"" | cut -d'"' -f4
}

# Function to extract numeric value from JSON response
extract_number() {
    local json=$1
    local key=$2
    echo "$json" | grep -o "\"$key\":[0-9]*" | cut -d':' -f2
}

# Wait for server to be ready
wait_for_server() {
    echo -e "${YELLOW}⏳ Waiting for server to be ready...${NC}"
    local max_attempts=30
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        local response=$(api_request "GET" "/health" "")
        local status_code=$(echo "$response" | sed 's/.*|//')
        
        if [ "$status_code" = "200" ]; then
            echo -e "${GREEN}✅ Server is ready!${NC}"
            return 0
        fi
        
        echo -e "${YELLOW}   Attempt $attempt/$max_attempts...${NC}"
        sleep 2
        ((attempt++))
    done
    
    echo -e "${RED}❌ Server failed to start within 60 seconds${NC}"
    exit 1
}

# Start the server in background
start_server() {
    echo -e "${YELLOW}🚀 Starting MatchMe server...${NC}"
    
    # Get the project root directory (where the script is located)
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
    
    # Set the project root for the database
    export MATCHME_ROOT="$PROJECT_ROOT"
    
    # Start server from project root
    cd "$PROJECT_ROOT"
    go run backend/main.go &
    SERVER_PID=$!
    cd - > /dev/null
    
    # Wait a moment for server to start
    sleep 3
    wait_for_server
}

# Stop the server
stop_server() {
    if [ -n "$SERVER_PID" ]; then
        echo -e "${YELLOW}🛑 Stopping server (PID: $SERVER_PID)...${NC}"
        kill $SERVER_PID 2>/dev/null
        sleep 2
    fi
}

# Cleanup function
cleanup() {
    stop_server
    echo -e "\n${BLUE}📊 Test Summary:${NC}"
    echo -e "  ${GREEN}Passed: $TESTS_PASSED${NC}"
    echo -e "  ${RED}Failed: $TESTS_FAILED${NC}"
    
    if [ $TESTS_FAILED -eq 0 ]; then
        echo -e "\n${GREEN}🎉 All tests passed!${NC}"
        exit 0
    else
        echo -e "\n${RED}💥 Some tests failed!${NC}"
        exit 1
    fi
}

# Set trap for cleanup
trap cleanup EXIT

# Start the server
start_server

echo -e "\n${BLUE}=== Starting API Tests ===${NC}\n"

# Test 1: Health Check
echo -e "${YELLOW}1. Testing Health Endpoint...${NC}"
response=$(api_request "GET" "/health" "")
status_code=$(echo "$response" | sed 's/.*|//')
body=$(echo "$response" | sed 's/|.*//')

if [ "$status_code" = "200" ]; then
    print_result "Health Check" 0 "Server is healthy"
else
    print_result "Health Check" 1 "Expected 200, got $status_code"
fi

# Test 2: User Registration
echo -e "\n${YELLOW}2. Testing User Registration...${NC}"
register_data="{\"email\":\"$TEST_USER_EMAIL\",\"password\":\"$TEST_USER_PASSWORD\"}"
response=$(api_request "POST" "/auth/register" "$register_data")
status_code=$(echo "$response" | sed 's/.*|//')
body=$(echo "$response" | sed 's/|.*//')

if [ "$status_code" = "201" ]; then
    AUTH_TOKEN=$(echo "$body" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    USER_ID=$(echo "$body" | grep -o '"id":[0-9]*' | cut -d':' -f2)
    print_result "User Registration" 0 "User created with ID: $USER_ID"
else
    print_result "User Registration" 1 "Expected 201, got $status_code - Response: $body"
fi

# Test 3: User Login
echo -e "\n${YELLOW}3. Testing User Login...${NC}"
login_data="{\"email\":\"$TEST_USER_EMAIL\",\"password\":\"$TEST_USER_PASSWORD\"}"
response=$(api_request "POST" "/auth/login" "$login_data")
status_code=$(echo "$response" | sed 's/.*|//')
body=$(echo "$response" | sed 's/|.*//')

if [ "$status_code" = "200" ]; then
    LOGIN_TOKEN=$(echo "$body" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    print_result "User Login" 0 "Login successful"
else
    print_result "User Login" 1 "Expected 200, got $status_code"
fi

# Test 4: Protected Route (without auth)
echo -e "\n${YELLOW}4. Testing Protected Route Without Auth...${NC}"
response=$(api_request "GET" "/api/protected" "")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "401" ]; then
    print_result "Protected Route Without Auth" 0 "Correctly blocked unauthorized access"
else
    print_result "Protected Route Without Auth" 1 "Expected 401, got $status_code"
fi

# Test 5: Protected Route (with auth)
echo -e "\n${YELLOW}5. Testing Protected Route With Auth...${NC}"
response=$(api_request "GET" "/api/protected" "" "$AUTH_TOKEN")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Protected Route With Auth" 0 "Successfully accessed protected route"
else
    print_result "Protected Route With Auth" 1 "Expected 200, got $status_code"
fi

# Test 6: Create User Profile - FIXED VERSION
echo -e "\n${YELLOW}6. Testing Profile Creation...${NC}"
profile_data='{
    "first_name": "Test",
    "last_name": "User",
    "bio": "This is a test bio with enough content",
    "location": "Test City",
    "interests": "{\"hobbies\":[\"reading\",\"hiking\",\"coding\"],\"music_genres\":[\"rock\",\"jazz\"]}",
    "music": "Rock, Jazz, Classical",
    "food": "Italian, Mexican, Japanese",
    "activities": "Hiking, Reading, Coding, Yoga",
    "looking_for": "[\"friendship\",\"coding_partner\"]"
}'
response=$(api_request "PUT" "/api/me/profile" "$profile_data" "$AUTH_TOKEN")
status_code=$(echo "$response" | sed 's/.*|//')
body=$(echo "$response" | sed 's/|.*//')

# Debug output to see what we're getting
echo -e "${YELLOW}   Debug: Status code = $status_code${NC}"
if [ -n "$body" ]; then
    echo -e "${YELLOW}   Debug: Response body (first 100 chars) = ${body:0:100}...${NC}"
fi

if [ "$status_code" = "201" ] || [ "$status_code" = "200" ]; then
    print_result "Profile Creation" 0 "Profile created/updated successfully (Status: $status_code)"
else
    print_result "Profile Creation" 1 "Expected 201/200, got $status_code - Body: $body"
fi

# Continue with the rest of the tests...

# Test 7: Get Current User Profile
echo -e "\n${YELLOW}7. Testing Get Current User Profile...${NC}"
response=$(api_request "GET" "/api/me/profile" "" "$AUTH_TOKEN")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Get Current Profile" 0 "Successfully retrieved profile"
else
    print_result "Get Current Profile" 1 "Expected 200, got $status_code"
fi

# Test 8: Get Current User Basic Info
echo -e "\n${YELLOW}8. Testing Get Current User Basic Info...${NC}"
response=$(api_request "GET" "/api/me" "" "$AUTH_TOKEN")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Get Current User Basic Info" 0 "Successfully retrieved basic info"
else
    print_result "Get Current User Basic Info" 1 "Expected 200, got $status_code"
fi

# Test 9: Get Current User Bio
echo -e "\n${YELLOW}9. Testing Get Current User Bio...${NC}"
response=$(api_request "GET" "/api/me/bio" "" "$AUTH_TOKEN")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Get Current User Bio" 0 "Successfully retrieved bio data"
else
    print_result "Get Current User Bio" 1 "Expected 200, got $status_code"
fi

# Test 10: Get Recommendations (should work after profile creation)
echo -e "\n${YELLOW}10. Testing Get Recommendations...${NC}"
response=$(api_request "GET" "/api/recommendations" "" "$AUTH_TOKEN")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Get Recommendations" 0 "Successfully retrieved recommendations"
elif [ "$status_code" = "403" ]; then
    print_result "Get Recommendations" 0 "Profile not complete (expected for new user)"
else
    print_result "Get Recommendations" 1 "Unexpected status: $status_code"
fi

# Test 11: Database Info (dev endpoint)
echo -e "\n${YELLOW}11. Testing Database Info...${NC}"
response=$(api_request "GET" "/dev/db-info" "")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Database Info" 0 "Successfully retrieved DB info"
else
    print_result "Database Info" 1 "Expected 200, got $status_code"
fi

# Test 12: Seed Test Data
echo -e "\n${YELLOW}12. Testing Seed Test Data...${NC}"
response=$(api_request "POST" "/dev/seed-data" "")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Seed Test Data" 0 "Test data seeded successfully"
else
    print_result "Seed Test Data" 1 "Expected 200, got $status_code"
fi

# Test 13: Get Connections (empty initially)
echo -e "\n${YELLOW}13. Testing Get Connections...${NC}"
response=$(api_request "GET" "/api/connections" "" "$AUTH_TOKEN")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Get Connections" 0 "Successfully retrieved connections (empty)"
else
    print_result "Get Connections" 1 "Expected 200, got $status_code"
fi

# Test 14: Get Pending Connections
echo -e "\n${YELLOW}14. Testing Get Pending Connections...${NC}"
response=$(api_request "GET" "/api/connections/pending/incoming" "" "$AUTH_TOKEN")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Get Pending Incoming Connections" 0 "Successfully retrieved pending connections"
else
    print_result "Get Pending Incoming Connections" 1 "Expected 200, got $status_code"
fi

# Test 15: User Logout
echo -e "\n${YELLOW}15. Testing User Logout...${NC}"
response=$(api_request "POST" "/auth/logout" "" "$AUTH_TOKEN")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "User Logout" 0 "Logout successful"
else
    print_result "User Logout" 1 "Expected 200, got $status_code"
fi

# Test 16: Test Matching Algorithm
echo -e "\n${YELLOW}16. Testing Matching Algorithm...${NC}"
test_data='{
    "user1_profile": {
        "user_id": 1,
        "first_name": "Alice",
        "last_name": "Test",
        "bio": "Test bio 1",
        "location": "New York",
        "interests": "{\"hobbies\":[\"reading\",\"hiking\"]}",
        "music": "Rock, Jazz",
        "food": "Italian, Mexican",
        "activities": "Hiking, Reading",
        "looking_for": "[\"friendship\"]"
    },
    "user2_profile": {
        "user_id": 2,
        "first_name": "Bob",
        "last_name": "Test",
        "bio": "Test bio 2",
        "location": "New York",
        "interests": "{\"hobbies\":[\"gaming\",\"music\"]}",
        "music": "Electronic, Pop",
        "food": "Japanese, Mexican",
        "activities": "Gaming, Concerts",
        "looking_for": "[\"friendship\"]"
    }
}'
response=$(api_request "POST" "/dev/test-matching" "$test_data")
status_code=$(echo "$response" | sed 's/.*|//')

if [ "$status_code" = "200" ]; then
    print_result "Matching Algorithm Test" 0 "Matching algorithm executed successfully"
else
    print_result "Matching Algorithm Test" 1 "Expected 200, got $status_code"
fi

echo -e "\n${BLUE}=== All Tests Completed ===${NC}"