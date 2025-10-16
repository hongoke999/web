#!/bin/bash

source "./test_helpers.sh"

run_profile_tests() {
    print_section "Profile Tests"
    
    # Setup: create a test user and get token
    local test_email="profile_test_$(date +%s)@example.com"
    local register_data="{\"email\":\"$test_email\",\"password\":\"password123\"}"
    local register_response=$(make_request "POST" "/auth/register" "$register_data")
    local token=$(extract_field "$register_response" "token")
    local user_id=$(extract_field_number "$register_response" "id")
    
    # Test profile creation
    local profile_data='{
        "first_name": "Test",
        "last_name": "User", 
        "location": "Test City",
        "bio": "Test bio",
        "interests": "testing,automation",
        "music": "test music",
        "food": "test food",
        "activities": "test activities",
        "looking_for": "test looking"
    }'
    
    response=$(make_request "PUT" "/api/me/profile" "$profile_data" "$token")
    assert_contains "$response" "Profile created successfully" "Profile creation should work"
    
    # Test profile retrieval
    response=$(make_request "GET" "/api/me/profile" "" "$token")
    assert_contains "$response" "first_name" "Profile retrieval should work"
    assert_contains "$response" "Test User" "Profile should contain saved data"
    
    # Test public profile access
    response=$(make_request "GET" "/api/users/$user_id" "" "$token")
    assert_contains "$response" "first_name" "Public profile should be accessible"
    
    # Test bio data access
    response=$(make_request "GET" "/api/users/$user_id/bio" "" "$token")
    assert_contains "$response" "interests" "Bio data should be accessible"
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    run_profile_tests
    print_test_summary
fi