#!/bin/bash

source "./test_helpers.sh"

run_auth_tests() {
    print_section "Authentication Tests"
    
    local test_email="auth_test_$(date +%s)@example.com"
    local test_password="password123"
    
    # Test registration
    local register_data="{\"email\":\"$test_email\",\"password\":\"$test_password\"}"
    response=$(make_request "POST" "/auth/register" "$register_data")
    assert_contains "$response" "token" "Registration should return token"
    
    # Test duplicate registration
    response=$(make_request "POST" "/auth/register" "$register_data")
    assert_contains "$response" "User already exists" "Duplicate registration should be rejected"
    
    # Test login
    response=$(make_request "POST" "/auth/login" "$register_data")
    assert_contains "$response" "token" "Login should return token"
    
    # Test invalid login
    local invalid_data="{\"email\":\"$test_email\",\"password\":\"wrong\"}"
    response=$(make_request "POST" "/auth/login" "$invalid_data")
    assert_contains "$response" "Invalid credentials" "Invalid login should be rejected"
    
    # Test logout
    response=$(make_request "POST" "/auth/logout")
    assert_contains "$response" "Logged out successfully" "Logout should work"
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    run_auth_tests
    print_test_summary
fi