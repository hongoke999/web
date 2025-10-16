#!/bin/bash

source "./test_helpers.sh"

run_health_check_tests() {
    print_section "Health Check Tests"
    
    # Test basic health endpoint
    response=$(make_request "GET" "/health")
    assert_contains "$response" "status" "Health check should return status"
    assert_contains "$response" "environment" "Health check should return environment"
    assert_contains "$response" "database" "Health check should return database status"
    
    # Test response format
    assert_status_code "/health" "200"
}

# Run if called directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    run_health_check_tests
    print_test_summary
fi