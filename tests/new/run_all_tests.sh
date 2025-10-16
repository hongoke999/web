#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
BASE_URL="http://localhost:8080"
TEST_PASSWORD="password123"

# Global variables to store tokens and IDs
TOKEN_1=""
TOKEN_2=""
USER_ID_1=""
USER_ID_2=""
CONNECTION_ID=""

# Counter for test results
PASSED=0
FAILED=0

# Helper functions
print_section() {
    echo -e "\n${BLUE}=== $1 ===${NC}"
}

print_test() {
    echo -e "${YELLOW}Testing: $1${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
    ((PASSED++))
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
    ((FAILED++))
}

make_request() {
    local method=$1
    local endpoint=$2
    local data=$3
    local token=$4
    
    local curl_cmd="curl -s -X $method '$BASE_URL$endpoint'"
    
    if [ ! -z "$data" ]; then
        curl_cmd="$curl_cmd -H 'Content-Type: application/json' -d '$data'"
    fi
    
    if [ ! -z "$token" ]; then
        curl_cmd="$curl_cmd -H 'Authorization: Bearer $token'"
    fi
    
    eval $curl_cmd
}

extract_field() {
    local json=$1
    local field=$2
    echo $json | grep -o "\"$field\":\"[^\"]*\"" | cut -d'"' -f4
}

extract_field_number() {
    local json=$1
    local field=$2
    echo $json | grep -o "\"$field\":[^,}]*" | cut -d':' -f2 | tr -d ' '
}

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
    exit 1
}

setup_test_environment() {
    print_section "Setting Up Test Environment"
    
    # Generate unique test emails for this run
    TIMESTAMP=$(date +%s)
    TEST_EMAIL_1="test1_${TIMESTAMP}@example.com"
    TEST_EMAIL_2="test2_${TIMESTAMP}@example.com"
    
    echo -e "${YELLOW}Test Users: $TEST_EMAIL_1, $TEST_EMAIL_2${NC}"
    
    # Try to reset database first
    local reset_response=$(make_request "POST" "/dev/reset-db")
    if echo "$reset_response" | grep -q "\"message\":\"Database reset successfully\""; then
        print_success "Database reset successfully"
    else
        echo -e "${YELLOW}Database reset not available, continuing with existing data${NC}"
    fi
    
    # Wait a moment for reset to complete
    sleep 2
}

# Test functions
test_health_check() {
    print_test "Health Check"
    local response=$(make_request "GET" "/health")
    if echo "$response" | grep -q "\"status\":\"ok\""; then
        print_success "Health check passed"
    else
        print_error "Health check failed: $response"
    fi
}

test_register() {
    print_test "User Registration"
    
    # Test successful registration
    local data1="{\"email\":\"$TEST_EMAIL_1\",\"password\":\"$TEST_PASSWORD\"}"
    local response1=$(make_request "POST" "/auth/register" "$data1")
    
    if echo "$response1" | grep -q "\"token\""; then
        TOKEN_1=$(echo "$response1" | grep -o "\"token\":\"[^\"]*\"" | cut -d'"' -f4)
        USER_ID_1=$(echo "$response1" | grep -o "\"id\":[^,]*" | cut -d':' -f2 | tr -d ' ')
        print_success "User 1 registered successfully (ID: $USER_ID_1)"
    else
        print_error "User 1 registration failed: $response1"
    fi
    
    # Register second user
    local data2="{\"email\":\"$TEST_EMAIL_2\",\"password\":\"$TEST_PASSWORD\"}"
    local response2=$(make_request "POST" "/auth/register" "$data2")
    
    if echo "$response2" | grep -q "\"token\""; then
        TOKEN_2=$(echo "$response2" | grep -o "\"token\":\"[^\"]*\"" | cut -d'"' -f4)
        USER_ID_2=$(echo "$response2" | grep -o "\"id\":[^,]*" | cut -d':' -f2 | tr -d ' ')
        print_success "User 2 registered successfully (ID: $USER_ID_2)"
    else
        print_error "User 2 registration failed: $response2"
    fi
    
    # Test duplicate registration
    local response3=$(make_request "POST" "/auth/register" "$data1")
    if echo "$response3" | grep -q "\"error\":\"User already exists\""; then
        print_success "Duplicate registration correctly rejected"
    else
        print_error "Duplicate registration not handled properly: $response3"
    fi
}

test_login() {
    print_test "User Login"
    
    # Test successful login
    local data="{\"email\":\"$TEST_EMAIL_1\",\"password\":\"$TEST_PASSWORD\"}"
    local response=$(make_request "POST" "/auth/login" "$data")
    
    if echo "$response" | grep -q "\"token\""; then
        print_success "Login successful"
    else
        print_error "Login failed: $response"
    fi
    
    # Test invalid credentials
    local invalid_data="{\"email\":\"$TEST_EMAIL_1\",\"password\":\"wrongpassword\"}"
    local invalid_response=$(make_request "POST" "/auth/login" "$invalid_data")
    
    if echo "$invalid_response" | grep -q "\"error\":\"Invalid credentials\""; then
        print_success "Invalid credentials correctly rejected"
    else
        print_error "Invalid credentials not handled properly: $invalid_response"
    fi
}

test_protected_route() {
    print_test "Protected Route Access"
    
    # Test with valid token
    local response=$(make_request "GET" "/api/protected" "" "$TOKEN_1")
    if echo "$response" | grep -q "\"message\":\"Access granted to protected route\""; then
        print_success "Protected route accessed with valid token"
    else
        print_error "Protected route access failed with valid token: $response"
    fi
    
    # Test without token
    local no_token_response=$(make_request "GET" "/api/protected")
    if echo "$no_token_response" | grep -q "\"error\":\"Authorization header required\""; then
        print_success "Protected route correctly rejected without token"
    else
        print_error "Protected route should require token: $no_token_response"
    fi
}

test_profile_management() {
    print_test "Profile Management"
    
    # Create profile for user 1
    local profile_data="{
        \"first_name\": \"John\",
        \"last_name\": \"Doe\",
        \"location\": \"New York\",
        \"bio\": \"Software developer from NY\",
        \"interests\": \"coding,reading,travel\",
        \"music\": \"rock,jazz\",
        \"food\": \"pizza,sushi\",
        \"activities\": \"hiking,gaming\",
        \"looking_for\": \"friends,networking\"
    }"
    
    local create_response=$(make_request "PUT" "/api/me/profile" "$profile_data" "$TOKEN_1")
    if echo "$create_response" | grep -q "\"message\":\"Profile created successfully\""; then
        print_success "Profile created successfully"
    else
        print_error "Profile creation failed: $create_response"
    fi
    
    # Get current profile
    local get_response=$(make_request "GET" "/api/me/profile" "" "$TOKEN_1")
    if echo "$get_response" | grep -q "\"first_name\":\"John\""; then
        print_success "Profile retrieved successfully"
    else
        print_error "Profile retrieval failed: $get_response"
    fi
    
    # Create profile for user 2 (DIFFERENT location to avoid recommendations conflict)
    local profile_data2="{
        \"first_name\": \"Jane\",
        \"last_name\": \"Smith\", 
        \"location\": \"Los Angeles\",
        \"bio\": \"Designer from LA\",
        \"interests\": \"design,art,photography\",
        \"music\": \"electronic,pop\",
        \"food\": \"vegan,asian\",
        \"activities\": \"yoga,painting\",
        \"looking_for\": \"friends,collaboration\"
    }"
    
    local create_response2=$(make_request "PUT" "/api/me/profile" "$profile_data2" "$TOKEN_2")
    if echo "$create_response2" | grep -q "\"message\":\"Profile created successfully\""; then
        print_success "User 2 profile created successfully"
    else
        print_error "User 2 profile creation failed: $create_response2"
    fi
}

test_public_profiles() {
    print_test "Public Profile Access"
    
    # Get public profile
    local public_response=$(make_request "GET" "/api/users/$USER_ID_1" "" "$TOKEN_2")
    if echo "$public_response" | grep -q "\"first_name\":\"John\""; then
        print_success "Public profile accessed successfully"
    else
        print_error "Public profile access failed: $public_response"
    fi
    
    # Get bio data
    local bio_response=$(make_request "GET" "/api/users/$USER_ID_1/bio" "" "$TOKEN_2")
    if echo "$bio_response" | grep -q "\"interests\""; then
        print_success "Bio data accessed successfully"
    else
        print_error "Bio data access failed: $bio_response"
    fi
}

test_connections() {
    print_test "Connection System"
    
    # Send connection request from user 1 to user 2
    local request_data="{\"target_user_id\":$USER_ID_2}"
    local request_response=$(make_request "POST" "/api/connections/request" "$request_data" "$TOKEN_1")
    
    if echo "$request_response" | grep -q "\"message\":\"Connection request sent\""; then
        print_success "Connection request sent successfully"
        CONNECTION_ID=$(echo "$request_response" | grep -o "\"id\":[^,]*" | cut -d':' -f2 | tr -d ' ')
    else
        print_error "Connection request failed: $request_response"
        return
    fi
    
    # Accept connection request (user 2 accepts request from user 1)
    local accept_response=$(make_request "POST" "/api/connections/$CONNECTION_ID/accept" "" "$TOKEN_2")
    if echo "$accept_response" | grep -q "\"message\":\"Connection accepted\""; then
        print_success "Connection accepted successfully"
    else
        print_error "Connection acceptance failed: $accept_response"
    fi
    
    # Test duplicate connection request
    local duplicate_response=$(make_request "POST" "/api/connections/request" "$request_data" "$TOKEN_1")
    if echo "$duplicate_response" | grep -q "\"error\":\"Connection already exists\""; then
        print_success "Duplicate connection correctly rejected"
    else
        print_error "Duplicate connection not handled: $duplicate_response"
    fi
    
    # Test self-connection (should be rejected)
    local self_data="{\"target_user_id\":$USER_ID_1}"
    local self_response=$(make_request "POST" "/api/connections/request" "$self_data" "$TOKEN_1")
    if echo "$self_response" | grep -q "\"error\":\"Cannot connect with yourself\""; then
        print_success "Self-connection correctly rejected"
    else
        print_error "Self-connection should be rejected: $self_response"
    fi
}

test_recommendations() {
    print_test "Recommendations System"
    
    # Get recommendations for user 2
    local rec_response=$(make_request "GET" "/api/recommendations" "" "$TOKEN_2")
    if echo "$rec_response" | grep -q "\"users\""; then
        print_success "Recommendations retrieved successfully"
        
        # Check if we got user objects with proper data
        if echo "$rec_response" | grep -q "\"first_name\""; then
            print_success "Recommendations contain user profile data"
        else
            print_error "Recommendations missing user profile data: $rec_response"
        fi
        
        # Extract first user ID from the new response format for dismissal test
        local first_user_id=$(echo "$rec_response" | grep -o "\"id\":[^,]*" | head -1 | cut -d':' -f2 | tr -d ' ')
        
        if [ ! -z "$first_user_id" ] && [ "$first_user_id" != "null" ]; then
            local dismiss_response=$(make_request "POST" "/api/recommendations/$first_user_id/dismiss" "" "$TOKEN_2")
            if echo "$dismiss_response" | grep -q "\"message\":\"Recommendation dismissed\""; then
                print_success "Recommendation dismissed successfully"
            else
                print_error "Recommendation dismissal failed: $dismiss_response"
            fi
        else
            print_success "No recommendations to dismiss (possibly due to different locations)"
        fi
    else
        print_error "Recommendations retrieval failed: $rec_response"
    fi
}

test_avatar_upload() {
    print_test "Avatar Upload"
    
    # Create a test image file (1x1 pixel PNG)
    mkdir -p test_assets
    echo "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" | base64 -d > test_assets/test_avatar.png
    
    # Test avatar upload
    local upload_response=$(curl -s -X POST "$BASE_URL/api/me/avatar" \
        -H "Authorization: Bearer $TOKEN_1" \
        -F "avatar=@test_assets/test_avatar.png")
    
    if echo "$upload_response" | grep -q "\"url\""; then
        print_success "Avatar uploaded successfully"
        local avatar_url=$(echo "$upload_response" | grep -o "\"url\":\"[^\"]*\"" | cut -d'"' -f4)
        
        # Test serving the avatar
        local serve_response=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL$avatar_url")
        if [ "$serve_response" -eq 200 ]; then
            print_success "Avatar served successfully"
        else
            print_error "Avatar serving failed with status: $serve_response"
        fi
    else
        print_error "Avatar upload failed: $upload_response"
    fi
    
    # Cleanup test assets
    rm -rf test_assets
}

test_development_endpoints() {
    print_test "Development Endpoints"
    
    # Test database info
    local db_info=$(make_request "GET" "/dev/db-info")
    if echo "$db_info" | grep -q "\"database_type\""; then
        print_success "Database info retrieved"
    else
        print_error "Database info failed: $db_info"
    fi
}

# Main test execution
main() {
    echo -e "${BLUE}🚀 Starting MatchMe Backend Automated Tests${NC}"
    echo -e "${YELLOW}Base URL: $BASE_URL${NC}"
    
    # Wait for server to be ready
    wait_for_server
    
    # Setup test environment
    setup_test_environment
    
    # Run tests in sequence - CONNECTIONS BEFORE RECOMMENDATIONS
    print_section "1. Health Check"
    test_health_check
    
    print_section "2. Authentication"
    test_register
    test_login
    
    print_section "3. Authorization"
    test_protected_route
    
    print_section "4. Profile Management"
    test_profile_management
    
    print_section "5. Public Profiles"
    test_public_profiles
    
    # ⚠️ IMPORTANT: Connections BEFORE Recommendations
    print_section "6. Connections"
    test_connections
    
    print_section "7. Recommendations"
    test_recommendations
    
    print_section "8. File Upload"
    test_avatar_upload
    
    print_section "9. Development Endpoints"
    test_development_endpoints
    
    # Print summary
    echo -e "\n${BLUE}=== TEST SUMMARY ===${NC}"
    echo -e "${GREEN}Passed: $PASSED${NC}"
    echo -e "${RED}Failed: $FAILED${NC}"
    
    if [ $FAILED -eq 0 ]; then
        echo -e "\n${GREEN}🎉 All tests passed!${NC}"
        exit 0
    else
        echo -e "\n${RED}❌ Some tests failed${NC}"
        exit 1
    fi
}

# Handle script interruption
cleanup() {
    echo -e "\n${YELLOW}Cleaning up...${NC}"
    rm -rf test_assets
    echo -e "${GREEN}Cleanup completed${NC}"
}

trap cleanup EXIT INT TERM

# Run main function
main