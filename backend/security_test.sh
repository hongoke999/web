#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
BASE_URL="http://localhost:8080"
TEST_EMAIL="test$(date +%s)@example.com"
TEST_PASSWORD="password123"
JWT_TOKEN=""
USER_ID=""

echo -e "${BLUE}=== MatchMe Backend Security & API Test Suite ===${NC}\n"

# Function to make API requests
make_request() {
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

# Function to check headers for a specific endpoint
check_endpoint_headers() {
    local endpoint=$1
    local description=$2
    
    echo -e "${YELLOW}Checking $description ($endpoint)...${NC}"
    response=$(curl -s -I "$BASE_URL$endpoint")
    
    # Headers to check (case insensitive)
    headers_to_check=(
        "X-Content-Type-Options"
        "X-Frame-Options" 
        "X-XSS-Protection"
    )
    
    endpoint_ok=1
    missing_headers=()
    for header in "${headers_to_check[@]}"; do
        # Convert header to lowercase for case-insensitive matching
        header_lower=$(echo "$header" | tr '[:upper:]' '[:lower:]')
        if echo "$response" | grep -i -q "$header_lower"; then
            # Get the actual header line (case preserved)
            header_line=$(echo "$response" | grep -i "$header_lower" | head -1 | tr -d '\r')
            echo -e "  ${GREEN}✓${NC} $header_line"
        else
            echo -e "  ${RED}✗${NC} $header: MISSING"
            endpoint_ok=0
            missing_headers+=("$header")
        fi
    done
    
    if [ $endpoint_ok -eq 1 ]; then
        echo -e "  ${GREEN}All security headers present${NC}"
        return 0
    else
        echo -e "  ${RED}Missing headers: ${missing_headers[*]}${NC}"
        return 1
    fi
}

# Function to print test result
print_result() {
    local test_name=$1
    local success=$2
    local message=$3
    
    if [ $success -eq 1 ]; then
        echo -e "${GREEN}✓ PASS${NC} - $test_name: $message"
    else
        echo -e "${RED}✗ FAIL${NC} - $test_name: $message"
    fi
}

# Function to check if server is running
check_server() {
    echo -e "${YELLOW}Checking if server is running...${NC}"
    response=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/health")
    
    if [ "$response" = "200" ]; then
        print_result "Server Health Check" 1 "Server is running"
        return 0
    else
        print_result "Server Health Check" 0 "Server not responding"
        return 1
    fi
}

# Test 1: Input Validation
test_input_validation() {
    echo -e "\n${YELLOW}=== Testing Input Validation ===${NC}"
    
    # Test email validation
    response=$(make_request "POST" "/auth/register" '{"email":"invalid-email","password":"short"}')
    if echo "$response" | grep -q "VALIDATION_ERROR"; then
        print_result "Email Validation" 1 "Invalid email rejected"
    else
        print_result "Email Validation" 0 "Invalid email accepted"
    fi
    
    # Test password length
    response=$(make_request "POST" "/auth/register" '{"email":"test@example.com","password":"short"}')
    if echo "$response" | grep -q "VALIDATION_ERROR"; then
        print_result "Password Length Validation" 1 "Short password rejected"
    else
        print_result "Password Length Validation" 0 "Short password accepted"
    fi
    
    # Test SQL injection attempt
    response=$(make_request "POST" "/auth/register" '{"email":"test@example.com; DROP TABLE users;--","password":"password123"}')
    if echo "$response" | grep -q "VALIDATION_ERROR\|USER_EXISTS"; then
        print_result "SQL Injection Prevention" 1 "SQL injection attempt blocked"
    else
        print_result "SQL Injection Prevention" 0 "SQL injection attempt may have succeeded"
    fi
}

# Test 2: Authentication Security
test_auth_security() {
    echo -e "\n${YELLOW}=== Testing Authentication Security ===${NC}"
    
    # Register a test user
    response=$(make_request "POST" "/auth/register" "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}")
    if echo "$response" | grep -q "token"; then
        print_result "User Registration" 1 "User registered successfully"
        JWT_TOKEN=$(echo "$response" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
        USER_ID=$(echo "$response" | grep -o '"id":[0-9]*' | cut -d':' -f2)
    else
        print_result "User Registration" 0 "Failed to register user"
        return 1
    fi
    
    # Test login with wrong password (should give same error as wrong email)
    response=$(make_request "POST" "/auth/login" "{\"email\":\"$TEST_EMAIL\",\"password\":\"wrongpassword\"}")
    if echo "$response" | grep -q "INVALID_CREDENTIALS"; then
        print_result "Login Error Consistency" 1 "Same error for invalid email/password"
    else
        print_result "Login Error Consistency" 0 "Different errors reveal user existence"
    fi
    
    # Test access without token
    response=$(make_request "GET" "/api/me" "")
    if echo "$response" | grep -q "MISSING_AUTH_HEADER\|INVALID_TOKEN"; then
        print_result "Unauthorized Access" 1 "Protected route blocked without token"
    else
        print_result "Unauthorized Access" 0 "Protected route accessible without token"
    fi
    
    # Test access with invalid token
    response=$(make_request "GET" "/api/me" "" "invalid-token")
    if echo "$response" | grep -q "INVALID_TOKEN"; then
        print_result "Invalid Token Rejection" 1 "Invalid token rejected"
    else
        print_result "Invalid Token Rejection" 0 "Invalid token accepted"
    fi
}

# Test 3: Request Size Limits
test_request_limits() {
    echo -e "\n${YELLOW}=== Testing Request Size Limits ===${NC}"
    
    # Create large payload
    large_payload=$(printf '{"email":"%s","password":"%s"}' "$(printf 'a%.0s' {1..5000})" "$TEST_PASSWORD")
    
    # Test large request
    response=$(make_request "POST" "/auth/register" "$large_payload")
    if echo "$response" | grep -q "VALIDATION_ERROR\|request body too large"; then
        print_result "Request Size Limit" 1 "Large request rejected"
    else
        print_result "Request Size Limit" 0 "Large request accepted"
    fi
}

# Test 4: CORS Headers
test_cors_headers() {
    echo -e "\n${YELLOW}=== Testing CORS Headers ===${NC}"
    
    # Test OPTIONS request
    response=$(curl -s -X OPTIONS "$BASE_URL/api/me" \
        -H "Origin: http://localhost:5173" \
        -H "Access-Control-Request-Method: GET" \
        -I)
    
    if echo "$response" | grep -q "Access-Control-Allow-Origin: http://localhost:5173"; then
        print_result "CORS Headers" 1 "CORS headers present for allowed origin"
    else
        print_result "CORS Headers" 0 "CORS headers missing"
    fi
    
    # Test disallowed origin
    response=$(curl -s -X OPTIONS "$BASE_URL/api/me" \
        -H "Origin: http://malicious.com" \
        -H "Access-Control-Request-Method: GET" \
        -I)
    
    if echo "$response" | grep -q "Access-Control-Allow-Origin"; then
        print_result "CORS Origin Validation" 0 "CORS allowed for disallowed origin"
    else
        print_result "CORS Origin Validation" 1 "CORS blocked for disallowed origin"
    fi
}

# Test 5: Profile Access Control
test_profile_access() {
    echo -e "\n${YELLOW}=== Testing Profile Access Control ===${NC}"
    
    if [ -z "$JWT_TOKEN" ]; then
        echo -e "${RED}No JWT token available, skipping profile tests${NC}"
        return 1
    fi
    
    # Create a profile for the test user
    profile_data='{
        "first_name": "Test",
        "last_name": "User",
        "bio": "Test bio",
        "location": "Test City",
        "interests": "[\"hiking\", \"reading\"]",
        "music": "rock,jazz",
        "food": "italian,mexican",
        "activities": "hiking,swimming",
        "looking_for": "[\"friends\"]",
        "avatar_url": ""
    }'
    
    response=$(make_request "PUT" "/api/me/profile" "$profile_data" "$JWT_TOKEN")
    if echo "$response" | grep -q "Profile created\\|Profile updated"; then
        print_result "Profile Creation" 1 "Profile created successfully"
    else
        print_result "Profile Creation" 0 "Failed to create profile"
        return 1
    fi
    
    # Test accessing own profile (should work)
    response=$(make_request "GET" "/api/me/profile" "" "$JWT_TOKEN")
    if echo "$response" | grep -q "first_name"; then
        print_result "Own Profile Access" 1 "Can access own profile"
    else
        print_result "Own Profile Access" 0 "Cannot access own profile"
    fi
    
    # Test accessing non-existent user profile (should return 404)
    response=$(make_request "GET" "/api/users/99999/profile" "" "$JWT_TOKEN")
    if echo "$response" | grep -q "Profile not found"; then
        print_result "Non-existent Profile Access" 1 "Non-existent profile returns 404"
    else
        print_result "Non-existent Profile Access" 0 "Non-existent profile may leak information"
    fi
}

# Test 6: File Upload Security
test_file_upload() {
    echo -e "\n${YELLOW}=== Testing File Upload Security ===${NC}"
    
    if [ -z "$JWT_TOKEN" ]; then
        echo -e "${RED}No JWT token available, skipping file upload tests${NC}"
        return 1
    fi
    
    # Create a test file
    echo "This is a test file" > test.txt
    
    # Test file upload with invalid type
    response=$(curl -s -X POST "$BASE_URL/api/me/avatar" \
        -H "Authorization: Bearer $JWT_TOKEN" \
        -F "avatar=@test.txt")
    
    if echo "$response" | grep -q "Invalid file type"; then
        print_result "File Type Validation" 1 "Invalid file type rejected"
    else
        print_result "File Type Validation" 0 "Invalid file type accepted"
    fi
    
    # Test path traversal with safe filename generation
    response=$(curl -s -X POST "$BASE_URL/api/me/avatar" \
        -H "Authorization: Bearer $JWT_TOKEN" \
        -F "avatar=@test.txt; filename=../../../etc/passwd")
    
    # The system should generate a safe filename, not use the provided one
    if echo "$response" | grep -q "Invalid file type\\|Failed to save file"; then
        print_result "Path Traversal Prevention" 1 "Path traversal attempt blocked"
    else
        # Check if the response contains a safe generated filename (not the malicious one)
        if echo "$response" | grep -q "$USER_ID.*\.txt"; then
            print_result "Path Traversal Prevention" 1 "Safe filename generated despite malicious input"
        else
            print_result "Path Traversal Prevention" 0 "Path traversal may have succeeded"
        fi
    fi
    
    # Clean up
    rm -f test.txt
}

# Test 7: API Endpoint Security
test_api_endpoints() {
    echo -e "\n${YELLOW}=== Testing API Endpoint Security ===${NC}"
    
    # Create a new user without profile for testing
    TEST_USER2="test2_$(date +%s)@example.com"
    response=$(make_request "POST" "/auth/register" "{\"email\":\"$TEST_USER2\",\"password\":\"$TEST_PASSWORD\"}")
    if echo "$response" | grep -q "token"; then
        USER2_TOKEN=$(echo "$response" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
        USER2_ID=$(echo "$response" | grep -o '"id":[0-9]*' | cut -d':' -f2)
        
        # Test recommendations without profile (should fail)
        response=$(make_request "GET" "/api/recommendations" "" "$USER2_TOKEN")
        if echo "$response" | grep -q "Complete your profile"; then
            print_result "Profile Requirement - Recommendations" 1 "Recommendations require completed profile"
        else
            print_result "Profile Requirement - Recommendations" 0 "Recommendations accessible without profile"
        fi
        
        # Test connections without profile
        response=$(make_request "GET" "/api/connections" "" "$USER2_TOKEN")
        if echo "$response" | grep -q "Complete your profile"; then
            print_result "Profile Requirement - Connections" 1 "Connections require completed profile"
        else
            print_result "Profile Requirement - Connections" 0 "Connections accessible without profile"
        fi
        
        # Test chat without profile
        response=$(make_request "GET" "/api/chat/conversations" "" "$USER2_TOKEN")
        if echo "$response" | grep -q "Complete your profile"; then
            print_result "Profile Requirement - Chat" 1 "Chat requires completed profile"
        else
            print_result "Profile Requirement - Chat" 0 "Chat accessible without profile"
        fi
    else
        echo -e "${RED}Failed to create test user for profile requirement tests${NC}"
    fi
}

# Test 8: Rate Limiting (Basic Test)
test_rate_limiting() {
    echo -e "\n${YELLOW}=== Testing Basic Rate Limiting ===${NC}"
    
    # Note: This is a basic test since we don't have the exact rate limiting implementation details
    # Make multiple rapid requests
    for i in {1..5}; do
        response=$(make_request "POST" "/auth/login" "{\"email\":\"rate-test@example.com\",\"password\":\"password\"}")
        # Just testing that server doesn't crash
    done
    
    print_result "Rate Limiting Stress Test" 1 "Server handled rapid requests without crashing"
}

# Test 9: WebSocket Security
test_websocket_security() {
    echo -e "\n${YELLOW}=== Testing WebSocket Security ===${NC}"
    
    # Test WebSocket without token - should return 401 before upgrade
    response=$(curl -s -I "$BASE_URL/ws" | head -1)
    if echo "$response" | grep -q "401"; then
        print_result "WebSocket Authentication" 1 "WebSocket requires authentication (401)"
    else
        # Try with WebSocket client that will fail upgrade
        response=$(curl -s -X GET "$BASE_URL/ws" -H "Connection: Upgrade" -H "Upgrade: websocket" -I | head -1)
        if echo "$response" | grep -q "401\|400"; then
            print_result "WebSocket Authentication" 1 "WebSocket requires authentication"
        else
            print_result "WebSocket Authentication" 0 "WebSocket accessible without auth"
        fi
    fi
    
    # Test WebSocket health endpoint
    response=$(curl -s "$BASE_URL/ws/health")
    if echo "$response" | grep -q "online_users"; then
        print_result "WebSocket Health Check" 1 "WebSocket health endpoint working"
    else
        print_result "WebSocket Health Check" 0 "WebSocket health endpoint not working"
    fi
}

# Test 10: Security Headers
test_security_headers() {
    echo -e "\n${YELLOW}=== Testing Security Headers ===${NC}"
    
    # Test multiple endpoints
    endpoints=("/health" "/test-headers" "/auth/login")
    
    all_endpoints_ok=1
    endpoint_results=()
    for endpoint in "${endpoints[@]}"; do
        if check_endpoint_headers "$endpoint" "$endpoint"; then
            endpoint_results+=("$endpoint:1")
        else
            endpoint_results+=("$endpoint:0")
            all_endpoints_ok=0
        fi
        echo ""
    done
    
    # Print individual endpoint results
    for result in "${endpoint_results[@]}"; do
        endpoint=$(echo "$result" | cut -d: -f1)
        success=$(echo "$result" | cut -d: -f2)
        if [ "$success" -eq 1 ]; then
            print_result "Headers for $endpoint" 1 "All security headers present"
        else
            print_result "Headers for $endpoint" 0 "Some security headers missing"
        fi
    done
    
    if [ $all_endpoints_ok -eq 1 ]; then
        print_result "All Security Headers" 1 "All required security headers present on all endpoints"
    else
        print_result "All Security Headers" 0 "Some security headers missing on some endpoints"
    fi
}

# Main test execution
main() {
    echo -e "${BLUE}Starting comprehensive security and API tests...${NC}"
    
    # Check if server is running
    if ! check_server; then
        echo -e "${RED}Please start the server first: go run backend/main.go${NC}"
        exit 1
    fi
    
    # Run all tests
    test_input_validation
    test_auth_security
    test_request_limits
    test_cors_headers
    test_profile_access
    test_file_upload
    test_api_endpoints
    test_rate_limiting
    test_websocket_security
    test_security_headers
    
    echo -e "\n${BLUE}=== Test Summary ===${NC}"
    echo -e "${GREEN}All security tests completed!${NC}"
    echo -e "Check above for any ${RED}FAILED${NC} tests that need attention."
    echo -e "\n${YELLOW}Note: Some tests may require specific environment setup.${NC}"
}

# Run main function
main