#!/bin/bash

source "./test_helpers.sh"

print_success() {
    echo -e "\033[0;32m✓ $1\033[0m"
}

run_connections_tests() {
    print_section "Connections System Tests"
    
    # Create fresh test users
    local email1="conn_test1_$(date +%s)@example.com"
    local email2="conn_test2_$(date +%s)@example.com"
    local password="password123"
    
    # Register users
    local user1_response=$(make_request "POST" "/auth/register" "{\"email\":\"$email1\",\"password\":\"$password\"}")
    local user2_response=$(make_request "POST" "/auth/register" "{\"email\":\"$email2\",\"password\":\"$password\"}")
    
    local token1=$(extract_field "$user1_response" "token")
    local token2=$(extract_field "$user2_response" "token")
    local user1_id=$(extract_field_number "$user1_response" "id")
    local user2_id=$(extract_field_number "$user2_response" "id")
    
    # Create basic profiles
    local profile_data='{
        "first_name": "Connection",
        "last_name": "Test",
        "location": "Test City",
        "bio": "Test user for connections",
        "interests": "testing",
        "music": "test",
        "food": "test",
        "activities": "test",
        "looking_for": "test"
    }'
    
    make_request "PUT" "/api/me/profile" "$profile_data" "$token1" > /dev/null
    make_request "PUT" "/api/me/profile" "$profile_data" "$token2" > /dev/null
    
    # Test 1: Send connection request
    local request_data="{\"target_user_id\":$user2_id}"
    local response=$(make_request "POST" "/api/connections/request" "$request_data" "$token1")
    assert_contains "$response" "Connection request sent" "Should send connection request"
    
    local connection_id=$(extract_field_number "$response" "id")
    
    # Test 2: Accept connection
    local accept_response=$(make_request "POST" "/api/connections/$connection_id/accept" "" "$token2")
    assert_contains "$accept_response" "Connection accepted" "Should accept connection"
    
    # Test 3: Duplicate request
    local duplicate_response=$(make_request "POST" "/api/connections/request" "$request_data" "$token1")
    assert_contains "$duplicate_response" "Connection already exists" "Should reject duplicate request"
    
    # Test 4: Self-connection (should be rejected)
    local self_response=$(make_request "POST" "/api/connections/request" "{\"target_user_id\":$user1_id}" "$token1")
    if echo "$self_response" | grep -q "\"error\":\"Cannot connect with yourself\""; then
        echo -e "✓ PASS: Should reject self-connection"
        ((PASSED++))
    else
        echo -e "✗ FAIL: Should reject self-connection"
        echo "Response: $self_response"
        ((FAILED++))
    fi
    
    # Test 5: Connection to non-existent user
    local invalid_response=$(make_request "POST" "/api/connections/request" "{\"target_user_id\":9999}" "$token1")
    assert_contains "$invalid_response" "Target user not found" "Should reject non-existent user"
    
    echo -e "\n\033[1;32mAll connection tests completed\033[0m"
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    # Reset database first
    make_request "POST" "/dev/reset-db" > /dev/null
    sleep 2
    
    run_connections_tests
    print_test_summary
fi