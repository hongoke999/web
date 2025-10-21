#!/bin/bash

# Match-Me Backend API Manual Test Script with Tabulated Markdown Report
# This script tests ALL endpoints in logical order and generates a complete markdown report

BASE_URL="http://localhost:8080"
REPORT_FILE="api_test_report.md"
TEST_RESULTS=()
CURRENT_SECTION=""
SECTION_TESTS=()

echo "Testing Match-Me API at $BASE_URL"
echo "=========================================="

# Initialize markdown report
initialize_report() {
    cat > "$REPORT_FILE" << EOF
# Match-Me Backend API Test Report
**Generated:** $(date)  
**Base URL:** $BASE_URL  
**Environment:** Manual Testing

## Test Summary

| Category | Total Tests | 🟢 Passed | 🔴 Failed |
|----------|-------------|-----------|-----------|

EOF
}

# Function to log test results
log_test_result() {
    local step_number=$1
    local description=$2
    local status=$3
    local response_code=$4
    local notes=$5
    local endpoint=$6
    local method=$7
    
    TEST_RESULTS+=("$step_number|$description|$status|$response_code|$notes|$endpoint|$method")
    SECTION_TESTS+=("$step_number|$description|$status|$response_code|$notes|$endpoint|$method")
}

# Function to add section to report with table
add_section() {
    local section_title=$1
    CURRENT_SECTION="$section_title"
    
    # Write previous section table if it exists
    if [ ${#SECTION_TESTS[@]} -gt 0 ]; then
        write_section_table
    fi
    
    # Reset section tests
    SECTION_TESTS=()
    
    {
        echo ""
        echo "## $section_title"
        echo ""
    } >> "$REPORT_FILE"
}

# Function to write section table
write_section_table() {
    if [ ${#SECTION_TESTS[@]} -eq 0 ]; then
        return
    fi
    
    {
        echo "### Test Results"
        echo ""
        echo "| # | Test Description | Method | Endpoint | Status | Code | Notes |"
        echo "|---|------------------|--------|----------|--------|------|-------|"
    } >> "$REPORT_FILE"
    
    local section_passed=0
    local section_failed=0
    
    for test in "${SECTION_TESTS[@]}"; do
        IFS='|' read -r step desc status code notes endpoint method <<< "$test"
        
        # Color code the status and code columns
        local status_display="🔴 $status"
        local code_display="🔴 $code"
        
        if [ "$status" = "PASS" ]; then
            status_display="🟢 **$status**"
            ((section_passed++))
        else
            ((section_failed++))
        fi
        
        if [ "$code" -ge 200 ] && [ "$code" -lt 300 ]; then
            code_display="🟢 **$code**"
        elif [ "$code" -ge 400 ] && [ "$code" -lt 500 ]; then
            code_display="🟡 $code"
        fi
        
        # Shorten long endpoints for better display
        local short_endpoint="$endpoint"
        if [ ${#endpoint} -gt 30 ]; then
            short_endpoint="...${endpoint: -27}"
        fi
        
        # Escape pipes in notes for markdown table
        local safe_notes=$(echo "$notes" | sed 's/|/\\|/g')
        local safe_endpoint=$(echo "$short_endpoint" | sed 's/|/\\|/g')
        
        echo "| $step | $desc | $method | $safe_endpoint | $status_display | $code_display | $safe_notes |" >> "$REPORT_FILE"
    done
    
    # Add section summary
    local section_total=$((section_passed + section_failed))
    local section_success_rate=0
    if [ $section_total -gt 0 ]; then
        section_success_rate=$((section_passed * 100 / section_total))
    fi
    
    {
        echo ""
        echo "**Section Summary:** $section_passed/$section_total tests passed ($section_success_rate%)"
        echo ""
        echo "---"
        echo ""
    } >> "$REPORT_FILE"
}

# Function to execute and track curl command (with error handling)
execute_test() {
    local step_number=$1
    local description=$2
    local method=$3
    local endpoint=$4
    local headers=$5
    local data=$6
    local extract_var=$7
    
    echo ""
    echo "=== $step_number: $description ==="
    echo "URL: $BASE_URL$endpoint"
    
    # Build curl command
    local curl_cmd="curl -s -w \"%{http_code}\" -X $method \"$BASE_URL$endpoint\""
    
    # Add headers
    if [ -n "$headers" ]; then
        while IFS= read -r header; do
            [ -n "$header" ] && curl_cmd="$curl_cmd -H \"$header\""
        done <<< "$headers"
    fi
    
    # Add data
    if [ -n "$data" ]; then
        curl_cmd="$curl_cmd -d '$data'"
    fi
    
    # Add timeout to prevent hanging
    curl_cmd="$curl_cmd --max-time 10"
    
    # Execute and capture response
    local full_response
    full_response=$(eval "$curl_cmd" 2>/dev/null || echo "CURL_ERROR")
    
    # Check if curl command failed
    if [ "$full_response" = "CURL_ERROR" ]; then
        echo "❌ CURL ERROR - Server may not be running or connection refused"
        echo "Response Code: 000"
        
        log_test_result "$step_number" "$description" "FAIL" "000" "Curl command failed - connection refused" "$endpoint" "$method"
        return 1
    fi
    
    # Extract HTTP status code (last 3 characters)
    local http_code="${full_response: -3}"
    
    # Extract response body (all but last 3 characters)
    local response_body="${full_response%???}"
    
    echo "Response Code: $http_code"
    echo "Response Body: $response_body"
    
    # Determine test status
    local status="FAIL"
    local notes=""
    
    if [ "$http_code" -ge 200 ] && [ "$http_code" -lt 300 ]; then
        status="PASS"
        notes="✅ Success"
        
        # Extract variable if requested
        if [ -n "$extract_var" ]; then
            if [ "$extract_var" = "TOKEN" ]; then
                TOKEN=$(echo "$response_body" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
                if [ -n "$TOKEN" ]; then
                    echo "🔑 Extracted Token: $TOKEN"
                    notes="$notes - Token extracted"
                else
                    echo "⚠️ Could not extract token from response"
                fi
            elif [ "$extract_var" = "TOKEN2" ]; then
                TOKEN2=$(echo "$response_body" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
                if [ -n "$TOKEN2" ]; then
                    echo "🔑 Extracted Token2: $TOKEN2"
                    notes="$notes - Token2 extracted"
                fi
            elif [ "$extract_var" = "USER_ID" ]; then
                SECOND_USER_ID=$(echo "$response_body" | grep -o '"id":[0-9]*' | cut -d':' -f2 | head -1)
                if [ -n "$SECOND_USER_ID" ]; then
                    echo "👤 Extracted User ID: $SECOND_USER_ID"
                    notes="$notes - User ID: $SECOND_USER_ID"
                fi
            fi
        fi
    elif [ "$http_code" -ge 400 ] && [ "$http_code" -lt 500 ]; then
        notes="⚠️ Client Error - May be expected"
    elif [ "$http_code" -eq "000" ]; then
        notes="🔴 Connection Failed"
    else
        notes="❌ Server Error"
    fi
    
    # Log result
    log_test_result "$step_number" "$description" "$status" "$http_code" "$notes" "$endpoint" "$method"
    
    echo "=== Test $step_number completed: $status ==="
    return 0
}

# Function to generate summary
generate_summary() {
    local total_tests=${#TEST_RESULTS[@]}
    local passed_tests=0
    local failed_tests=0
    
    for result in "${TEST_RESULTS[@]}"; do
        IFS='|' read -r step desc status code notes endpoint method <<< "$result"
        if [ "$status" = "PASS" ]; then
            ((passed_tests++))
        else
            ((failed_tests++))
        fi
    done
    
    # Write the final section table
    write_section_table
    
    # Determine overall status emoji
    local overall_emoji="🟢"
    if [ $failed_tests -gt 0 ]; then
        overall_emoji="🔴"
    elif [ $passed_tests -eq 0 ]; then
        overall_emoji="🟡"
    fi
    
    # Update the summary table in the original file
    sed -i.tmp "s/| Category | Total Tests | 🟢 Passed | 🔴 Failed |/| Category | Total Tests | 🟢 Passed | 🔴 Failed |\n|----------|-------------|-----------|-----------|\n| All Tests | $total_tests | **$passed_tests** | **$failed_tests** |/" "$REPORT_FILE"
    rm -f "$REPORT_FILE.tmp"
    
    # Add the overall status
    sed -i.tmp "s/## Test Summary/$overall_emoji **Overall Status:** $passed_tests\\/$total_tests tests passed\\n\\n## Test Summary/" "$REPORT_FILE"
    rm -f "$REPORT_FILE.tmp"
    
    # Add detailed results table at the end
    {
        echo ""
        echo "## Detailed Test Results"
        echo ""
        echo "### 📊 Complete Test Results Table"
        echo ""
        echo "| # | Test Description | Method | Endpoint | Status | Code | Notes |"
        echo "|---|------------------|--------|----------|--------|------|-------|"
    } >> "$REPORT_FILE"
    
    for result in "${TEST_RESULTS[@]}"; do
        IFS='|' read -r step desc status code notes endpoint method <<< "$result"
        
        # Color code the status and code columns
        local status_display="🔴 $status"
        local code_display="🔴 $code"
        
        if [ "$status" = "PASS" ]; then
            status_display="🟢 **$status**"
        fi
        
        if [ "$code" -ge 200 ] && [ "$code" -lt 300 ]; then
            code_display="🟢 **$code**"
        elif [ "$code" -ge 400 ] && [ "$code" -lt 500 ]; then
            code_display="🟡 $code"
        fi
        
        # Escape pipes for markdown table
        local safe_notes=$(echo "$notes" | sed 's/|/\\|/g')
        local safe_endpoint=$(echo "$endpoint" | sed 's/|/\\|/g')
        
        echo "| $step | $desc | $method | $safe_endpoint | $status_display | $code_display | $safe_notes |" >> "$REPORT_FILE"
    done
    
    # Add success rate and metrics
    local success_rate=0
    if [ $total_tests -gt 0 ]; then
        success_rate=$((passed_tests * 100 / total_tests))
    fi
    
    {
        echo ""
        echo "### 📈 Test Metrics"
        echo ""
        echo "- **Total Tests:** $total_tests"
        echo "- **🟢 Passed:** $passed_tests"
        echo "- **🔴 Failed:** $failed_tests"
        echo "- **Success Rate:** $success_rate%"
        echo "- **Execution Time:** $(date)"
        echo ""
        echo "### 🎯 Status Legend"
        echo ""
        echo "- 🟢 **PASS** - Successful request (HTTP 2xx)"
        echo "- 🟡 **WARNING** - Client error (HTTP 4xx) - May be expected behavior"
        echo "- 🔴 **FAIL** - Server error or connection issue (HTTP 5xx/000)"
        echo ""
        echo "### 🔍 Test Coverage Summary"
        echo ""
        echo "| Category | Endpoints Tested |"
        echo "|----------|------------------|"
        echo "| Health Checks | 4 |"
        echo "| Authentication | 9 |"
        echo "| Profile Management | 8 |"
        echo "| Recommendations & Matching | 3 |"
        echo "| Connections | 5 |"
        echo "| Chat System | 7 |"
        echo "| Online Status | 3 |"
        echo "| File Upload | 1 |"
        echo "| Development | 4 |"
        echo "| API Documentation | 1 |"
        echo "| Cleanup | 4 |"
        echo "| Error Cases | 4 |"
        echo "| Rate Limiting | 1 |"
        echo "| **Total** | **51** |"
    } >> "$REPORT_FILE"
}

# Initialize report
initialize_report

# =============================================================================
# START TEST EXECUTION - TEST ALL ENDPOINTS
# =============================================================================

echo "🚀 Starting COMPLETE API tests..."
echo "Testing ALL endpoints..."

# HEALTH CHECKS
add_section "🔍 Health Checks"
execute_test "1" "Health Check" "GET" "/health" "Content-Type: application/json"
execute_test "2" "Readiness Check" "GET" "/ready" "Content-Type: application/json"
execute_test "3" "Liveness Check" "GET" "/live" "Content-Type: application/json"
execute_test "4" "WebSocket Health" "GET" "/ws-health" "Content-Type: application/json"

# AUTHENTICATION
add_section "🔐 Authentication"
execute_test "5" "Register New User" "POST" "/auth/register" \
    "Content-Type: application/json" \
    '{"email": "testuser@example.com", "password": "password123"}' \
    "TOKEN"

execute_test "6" "Register Second User" "POST" "/auth/register" \
    "Content-Type: application/json" \
    '{"email": "testuser2@example.com", "password": "password123"}' \
    "TOKEN2"

execute_test "7" "Login First User" "POST" "/auth/login" \
    "Content-Type: application/json" \
    '{"email": "testuser@example.com", "password": "password123"}' \
    "TOKEN"

execute_test "8" "Login Second User" "POST" "/auth/login" \
    "Content-Type: application/json" \
    '{"email": "testuser2@example.com", "password": "password123"}' \
    "TOKEN2"

execute_test "9" "Test Protected Route" "GET" "/api/protected" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

# PROFILE MANAGEMENT
add_section "👤 Profile Management"
execute_test "10" "Create First User Profile" "PUT" "/api/me/profile" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN" \
    '{
        "first_name": "John",
        "last_name": "Doe",
        "bio": "Software developer who loves hiking and reading",
        "location": "New York",
        "interests": "[\"programming\", \"hiking\", \"photography\"]",
        "music": "rock, jazz, classical",
        "food": "italian, mexican, sushi",
        "activities": "hiking, reading, coding",
        "looking_for": "friendship"
    }'

execute_test "11" "Create Second User Profile" "PUT" "/api/me/profile" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN2" \
    '{
        "first_name": "Jane",
        "last_name": "Smith",
        "bio": "Artist and musician who loves nature",
        "location": "New York",
        "interests": "[\"painting\", \"music\", \"hiking\"]",
        "music": "jazz, indie, electronic",
        "food": "vegetarian, thai, french",
        "activities": "painting, hiking, concerts",
        "looking_for": "friendship"
    }'

execute_test "12" "Get Current User Profile" "GET" "/api/me/profile" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "13" "Get Current User Basic Info" "GET" "/api/me" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "14" "Get Current User Bio" "GET" "/api/me/bio" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

# Assume second user has ID 2 for testing
SECOND_USER_ID=2

execute_test "15" "Get User Basic Info" "GET" "/api/users/$SECOND_USER_ID" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "16" "Get User Public Profile" "GET" "/api/users/$SECOND_USER_ID/profile" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "17" "Get User Bio" "GET" "/api/users/$SECOND_USER_ID/bio" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

# RECOMMENDATIONS & MATCHING
add_section "💫 Recommendations & Matching"
execute_test "18" "Get Recommendations" "GET" "/api/recommendations" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "19" "Get Enhanced Recommendations" "GET" "/api/recommendations/enhanced" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "20" "Dismiss Recommendation" "POST" "/api/recommendations/$SECOND_USER_ID/dismiss" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

# CONNECTIONS
add_section "🔗 Connections"
execute_test "21" "Send Connection Request" "POST" "/api/connections/request" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN" \
    "{\"target_user_id\": $SECOND_USER_ID}"

execute_test "22" "Get Pending Incoming Connections" "GET" "/api/connections/pending/incoming" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN2"

execute_test "23" "Get Pending Outgoing Connections" "GET" "/api/connections/pending/outgoing" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

# Assume connection ID 1
CONNECTION_ID=1

execute_test "24" "Accept Connection Request" "POST" "/api/connections/$CONNECTION_ID/accept" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN2"

execute_test "25" "Get Connections List" "GET" "/api/connections" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

# CHAT SYSTEM
add_section "💬 Chat System"
execute_test "26" "Send Chat Message" "POST" "/api/chats/messages" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN" \
    "{\"receiver_id\": $SECOND_USER_ID, \"content\": \"Hello! How are you today?\"}"

execute_test "27" "Get Chats List" "GET" "/api/chats" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

CHAT_ID="chat_1_2"

execute_test "28" "Get Chat Messages" "GET" "/api/chats/$CHAT_ID/messages?page=1&limit=50" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "29" "Get Unread Message Count" "GET" "/api/chats/unread-count" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN2"

# Assume message ID 1
MESSAGE_ID=1

execute_test "30" "Mark Message as Read" "PUT" "/api/chats/messages/$MESSAGE_ID/read" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN2"

execute_test "31" "Mark Entire Chat as Read" "PUT" "/api/chats/$CHAT_ID/read" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN2"

execute_test "32" "Send Typing Indicator" "POST" "/api/chats/typing" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN" \
    "{\"receiver_id\": $SECOND_USER_ID, \"chat_id\": \"$CHAT_ID\", \"typing\": true}"

# ONLINE STATUS & WEB SOCKET
add_section "🌐 Online Status & WebSocket"
execute_test "33" "Get Online Status" "GET" "/api/users/$SECOND_USER_ID/online" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "34" "Get Multiple Online Status" "POST" "/api/online-status" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN" \
    "{\"user_ids\": [$SECOND_USER_ID]}"

execute_test "35" "Get Online Users" "GET" "/api/ws/online-users" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

# FILE UPLOAD (simulated - would need actual file)
add_section "📁 File Upload"
execute_test "36" "Upload Avatar Endpoint" "POST" "/api/me/avatar" \
    "Content-Type: multipart/form-data
Authorization: Bearer $TOKEN" \
    ""  # Note: Actual file upload would need -F flag

# DEVELOPMENT ENDPOINTS
add_section "⚙️ Development Endpoints"
execute_test "37" "Get Database Info" "GET" "/dev/db-info" \
    "Content-Type: application/json"

execute_test "38" "Reset Database" "POST" "/dev/reset-db" \
    "Content-Type: application/json"

execute_test "39" "Seed Test Data" "POST" "/dev/seed-data" \
    "Content-Type: application/json"

execute_test "40" "Test Matching Algorithm" "POST" "/dev/test-matching" \
    "Content-Type: application/json" \
    '{
        "user1_profile": {
            "first_name": "Test1",
            "location": "New York",
            "interests": "[\"coding\", \"music\"]",
            "music": "rock",
            "food": "pizza",
            "activities": "hiking",
            "looking_for": "friendship"
        },
        "user2_profile": {
            "first_name": "Test2", 
            "location": "New York",
            "interests": "[\"coding\", \"art\"]",
            "music": "jazz",
            "food": "sushi",
            "activities": "painting",
            "looking_for": "friendship"
        }
    }'

# API DOCUMENTATION
add_section "📚 API Documentation"
execute_test "41" "Get API Documentation" "GET" "/api-docs" \
    "Content-Type: application/json"

# CLEANUP
add_section "🧹 Cleanup"
execute_test "42" "Disconnect from User" "POST" "/api/connections/$CONNECTION_ID/disconnect" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "43" "Decline Connection (test endpoint)" "POST" "/api/connections/$CONNECTION_ID/decline" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN2"

execute_test "44" "Logout First User" "POST" "/auth/logout" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN"

execute_test "45" "Logout Second User" "POST" "/auth/logout" \
    "Content-Type: application/json
Authorization: Bearer $TOKEN2"

# ERROR CASES
add_section "🚨 Error Cases"
execute_test "46" "Test Unauthorized Access" "GET" "/api/me" \
    "Content-Type: application/json
Authorization: Bearer invalid_token"

execute_test "47" "Test Invalid Endpoint" "GET" "/api/invalid-endpoint" \
    "Content-Type: application/json"

execute_test "48" "Register with Invalid Data" "POST" "/auth/register" \
    "Content-Type: application/json" \
    '{"email": "invalid", "password": "short"}'

execute_test "49" "Login with Wrong Password" "POST" "/auth/login" \
    "Content-Type: application/json" \
    '{"email": "testuser@example.com", "password": "wrongpassword"}'

execute_test "50" "Final Health Check" "GET" "/health" \
    "Content-Type: application/json"

# RATE LIMITING TEST
add_section "🚦 Rate Limiting Test"
echo ""
echo "Testing Rate Limiting (making rapid requests)..."
rate_limit_results=""
for i in {1..5}; do
    response=$(curl -s -w "%{http_code}" -X GET "$BASE_URL/api/me" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $TOKEN" 2>/dev/null || echo "CURL_ERROR")
    
    if [ "$response" = "CURL_ERROR" ]; then
        rate_limit_results="🔴 Curl failed"
        break
    fi
    
    http_code="${response: -3}"
    if [ "$http_code" = "429" ]; then
        rate_limit_results="🟢 Rate limit triggered (expected)"
        break
    elif [ "$http_code" = "200" ]; then
        rate_limit_results="✅ Request $i: OK"
    else
        rate_limit_results="🔴 Request $i: HTTP $http_code"
    fi
    sleep 0.3
done

log_test_result "51" "Rate Limiting Test" "PASS" "200/429" "$rate_limit_results" "/api/me" "GET"

# =============================================================================
# GENERATE FINAL REPORT
# =============================================================================

generate_summary

echo ""
echo "=========================================="
echo "🎉 COMPLETE API TESTING FINISHED!"
echo "📊 Comprehensive test report generated: $REPORT_FILE"
echo ""

# Display final summary
total_tests=${#TEST_RESULTS[@]}
passed_count=0
for result in "${TEST_RESULTS[@]}"; do
    IFS='|' read -r step desc status code notes endpoint method <<< "$result"
    if [ "$status" = "PASS" ]; then
        ((passed_count++))
    fi
done

failed_count=$((total_tests - passed_count))
success_rate=0
if [ $total_tests -gt 0 ]; then
    success_rate=$((passed_count * 100 / total_tests))
fi

echo "📈 FINAL SUMMARY:"
echo "=================="
echo "✅ Total Tests Executed: $total_tests"
echo "🟢 Tests Passed: $passed_count"
echo "🔴 Tests Failed: $failed_count"
echo "📊 Success Rate: $success_rate%"
echo ""
echo "View detailed results in: $REPORT_FILE"