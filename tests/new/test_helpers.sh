#!/bin/bash

# Test helper functions
BASE_URL="http://localhost:8080"
PASSED=0
FAILED=0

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

assert_contains() {
    local response="$1"
    local expected="$2"
    local message="$3"
    
    if echo "$response" | grep -q "$expected"; then
        echo -e "✓ PASS: $message"
        ((PASSED++))
    else
        echo -e "✗ FAIL: $message"
        echo "Response: $response"
        ((FAILED++))
    fi
}

assert_not_contains() {
    local response="$1"
    local unexpected="$2"
    local message="$3"
    
    if ! echo "$response" | grep -q "$unexpected"; then
        echo -e "✓ PASS: $message"
        ((PASSED++))
    else
        echo -e "✗ FAIL: $message"
        echo "Response: $response"
        ((FAILED++))
    fi
}

assert_status_code() {
    local endpoint="$1"
    local expected="$2"
    
    local status_code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL$endpoint")
    
    if [ "$status_code" -eq "$expected" ]; then
        echo -e "✓ PASS: $endpoint returned $expected"
        ((PASSED++))
    else
        echo -e "✗ FAIL: $endpoint returned $status_code, expected $expected"
        ((FAILED++))
    fi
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

print_section() {
    echo -e "\n\033[1;34m=== $1 ===\033[0m"
}

print_test_summary() {
    echo -e "\n\033[1;35m=== TEST SUMMARY ===\033[0m"
    echo -e "\033[0;32mPassed: $PASSED\033[0m"
    echo -e "\033[0;31mFailed: $FAILED\033[0m"
    
    if [ $FAILED -eq 0 ]; then
        echo -e "\033[1;32mAll tests passed! 🎉\033[0m"
        exit 0
    else
        echo -e "\033[1;31mSome tests failed ❌\033[0m"
        exit 1
    fi
}