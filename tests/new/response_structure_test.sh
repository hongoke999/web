#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

BASE_URL="http://localhost:8080"

print_section() {
    echo -e "\n${BLUE}=== $1 ===${NC}"
}

print_json() {
    echo -e "${YELLOW}Response:${NC}"
    echo "$1" | python -m json.tool 2>/dev/null || echo "$1"
    echo "----------------------------------------"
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

wait_for_server() {
    echo -e "${YELLOW}Waiting for server to be ready...${NC}"
    for i in {1..10}; do
        if curl -s "$BASE_URL/health" > /dev/null; then
            echo -e "${GREEN}Server is ready!${NC}"
            return 0
        fi
        sleep 1
    done
    echo -e "${RED}Server not ready${NC}"
    exit 1
}

test_health_endpoint() {
    print_section "1. Health Endpoint"
    echo "Endpoint: GET /health"
    response=$(make_request "GET" "/health")
    print_json "$response"
}

test_auth_endpoints() {
    print_section "2. Authentication Endpoints"
    
    # Create test user
    local test_email="struct_test_$(date +%s)@example.com"
    local test_password="password123"
    
    echo "Endpoint: POST /auth/register"
    local register_data="{\"email\":\"$test_email\",\"password\":\"$test_password\"}"
    response=$(make_request "POST" "/auth/register" "$register_data")
    print_json "$response"
    
    # Extract token for protected endpoints
    local token=$(echo "$response" | grep -o "\"token\":\"[^\"]*\"" | cut -d'"' -f4)
    
    echo "Endpoint: POST /auth/login"
    local login_data="{\"email\":\"$test_email\",\"password\":\"$test_password\"}"
    response=$(make_request "POST" "/auth/login" "$login_data")
    print_json "$response"
    
    echo "Endpoint: POST /auth/logout"
    response=$(make_request "POST" "/auth/logout")
    print_json "$response"
    
    echo "$token"
}

test_protected_endpoints() {
    print_section "3. Protected Route"
    local token=$1
    
    echo "Endpoint: GET /api/protected"
    response=$(make_request "GET" "/api/protected" "" "$token")
    print_json "$response"
}

test_profile_endpoints() {
    print_section "4. Profile Endpoints"
    local token=$1
    local user_id=$2
    
    echo "Endpoint: PUT /api/me/profile"
    local profile_data='{
        "first_name": "Structure",
        "last_name": "Test",
        "location": "Test City",
        "bio": "Testing response structures",
        "interests": "testing,debugging",
        "music": "test music",
        "food": "test food",
        "activities": "test activities",
        "looking_for": "test looking"
    }'
    response=$(make_request "PUT" "/api/me/profile" "$profile_data" "$token")
    print_json "$response"
    
    echo "Endpoint: GET /api/me/profile"
    response=$(make_request "GET" "/api/me/profile" "" "$token")
    print_json "$response"
    
    echo "Endpoint: GET /api/users/$user_id"
    response=$(make_request "GET" "/api/users/$user_id" "" "$token")
    print_json "$response"
    
    echo "Endpoint: GET /api/users/$user_id/bio"
    response=$(make_request "GET" "/api/users/$user_id/bio" "" "$token")
    print_json "$response"
}

test_recommendations_endpoint() {
    print_section "5. Recommendations Endpoint"
    local token=$1
    
    echo "Endpoint: GET /api/recommendations"
    response=$(make_request "GET" "/api/recommendations" "" "$token")
    print_json "$response"
    
    # If there are recommendations, show dismissal
    local first_user_id=$(echo "$response" | grep -o "\"id\":[^,]*" | head -1 | cut -d':' -f2 | tr -d ' ')
    if [ ! -z "$first_user_id" ] && [ "$first_user_id" != "null" ]; then
        echo "Endpoint: POST /api/recommendations/$first_user_id/dismiss"
        response=$(make_request "POST" "/api/recommendations/$first_user_id/dismiss" "" "$token")
        print_json "$response"
    fi
}

test_connections_endpoints() {
    print_section "6. Connections Endpoints"
    local token1=$1
    local token2=$2
    local user_id2=$3
    
    echo "Endpoint: POST /api/connections/request"
    local request_data="{\"target_user_id\":$user_id2}"
    response=$(make_request "POST" "/api/connections/request" "$request_data" "$token1")
    print_json "$response"
    
    local connection_id=$(echo "$response" | grep -o "\"id\":[^,]*" | cut -d':' -f2 | tr -d ' ')
    
    if [ ! -z "$connection_id" ]; then
        echo "Endpoint: POST /api/connections/$connection_id/accept"
        response=$(make_request "POST" "/api/connections/$connection_id/accept" "" "$token2")
        print_json "$response"
    fi
}

test_upload_endpoint() {
    print_section "7. Upload Endpoint"
    local token=$1
    
    # Create a test image file
    mkdir -p test_assets
    echo "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" | base64 -d > test_assets/test_avatar.png
    
    echo "Endpoint: POST /api/me/avatar"
    response=$(curl -s -X POST "$BASE_URL/api/me/avatar" \
        -H "Authorization: Bearer $token" \
        -F "avatar=@test_assets/test_avatar.png")
    print_json "$response"
    
    # Cleanup
    rm -rf test_assets
}

test_development_endpoints() {
    print_section "8. Development Endpoints"
    
    echo "Endpoint: GET /dev/db-info"
    response=$(make_request "GET" "/dev/db-info")
    print_json "$response"
    
    echo "Endpoint: POST /dev/reset-db"
    response=$(make_request "POST" "/dev/reset-db")
    print_json "$response"
}

main() {
    echo -e "${GREEN}🚀 Response Structure Test - View API Response Formats${NC}"
    echo -e "${YELLOW}Base URL: $BASE_URL${NC}"
    
    wait_for_server
    
    # Reset database first
    echo -e "${YELLOW}Resetting database...${NC}"
    make_request "POST" "/dev/reset-db" > /dev/null
    sleep 2
    
    # Test endpoints
    test_health_endpoint
    
    # Create test users for authenticated endpoints
    local user1_email="user1_$(date +%s)@example.com"
    local user2_email="user2_$(date +%s)@example.com"
    local password="password123"
    
    # Register users
    local user1_response=$(make_request "POST" "/auth/register" "{\"email\":\"$user1_email\",\"password\":\"$password\"}")
    local user2_response=$(make_request "POST" "/auth/register" "{\"email\":\"$user2_email\",\"password\":\"$password\"}")
    
    local token1=$(echo "$user1_response" | grep -o "\"token\":\"[^\"]*\"" | cut -d'"' -f4)
    local token2=$(echo "$user2_response" | grep -o "\"token\":\"[^\"]*\"" | cut -d'"' -f4)
    local user1_id=$(echo "$user1_response" | grep -o "\"id\":[^,]*" | cut -d':' -f2 | tr -d ' ')
    local user2_id=$(echo "$user2_response" | grep -o "\"id\":[^,]*" | cut -d':' -f2 | tr -d ' ')
    
    echo -e "${GREEN}Created test users: User1 ID: $user1_id, User2 ID: $user2_id${NC}"
    
    test_protected_endpoints "$token1"
    test_profile_endpoints "$token1" "$user1_id"
    test_recommendations_endpoint "$token1"
    test_connections_endpoints "$token1" "$token2" "$user2_id"
    test_upload_endpoint "$token1"
    test_development_endpoints
    
    echo -e "\n${GREEN}✅ All response structures displayed!${NC}"
    echo -e "${YELLOW}Check the outputs above to see the exact JSON structure of each endpoint.${NC}"
}

# Run main function
main