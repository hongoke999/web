#!/bin/bash
# generate_dynamic_test_summary.sh

# Set colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo "🔍 Analyzing test results..."

# Run tests and capture output
TEST_OUTPUT=$(go test -v ./tests/... -json 2>/dev/null || go test -v ./tests/...)

# Initialize counters
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0
SKIPPED_TESTS=0

# Test categories
declare -A TEST_CATEGORIES=(
    ["Authentication"]=0
    ["Profile"]=0
    ["Recommendations"]=0
    ["Connections"]=0
    ["Chat"]=0
    ["Integration"]=0
    ["WebSocket"]=0
    ["Other"]=0
)

declare -A CATEGORY_PASS=(
    ["Authentication"]=0
    ["Profile"]=0
    ["Recommendations"]=0
    ["Connections"]=0
    ["Chat"]=0
    ["Integration"]=0
    ["WebSocket"]=0
    ["Other"]=0
)

# Test results array
declare -a TEST_RESULTS=()

# Parse test output
while IFS= read -r line; do
    # Check for test start
    if [[ $line == "=== RUN"* ]]; then
        TEST_NAME=$(echo "$line" | sed 's/=== RUN //')
        TOTAL_TESTS=$((TOTAL_TESTS + 1))
        
        # Categorize test
        CATEGORY="Other"
        case "$TEST_NAME" in
            *Auth*|*auth*|*Login*|*Register*)
                CATEGORY="Authentication"
                ;;
            *Profile*|*profile*)
                CATEGORY="Profile" 
                ;;
            *Recommendation*|*recommendation*|*Matching*)
                CATEGORY="Recommendations"
                ;;
            *Connection*|*connection*)
                CATEGORY="Connections"
                ;;
            *Chat*|*chat*|*Message*)
                CATEGORY="Chat"
                ;;
            *CompleteUserJourney*|*Integration*)
                CATEGORY="Integration"
                ;;
            *WebSocket*|*websocket*|*WS*)
                CATEGORY="WebSocket"
                ;;
        esac
        
        TEST_CATEGORIES["$CATEGORY"]=$((TEST_CATEGORIES["$CATEGORY"] + 1))
        
    # Check for test pass
    elif [[ $line == "--- PASS:"* ]]; then
        PASSED_TESTS=$((PASSED_TESTS + 1))
        TEST_NAME=$(echo "$line" | sed 's/--- PASS: //' | cut -d' ' -f1)
        DURATION=$(echo "$line" | grep -o '(.*)' | tr -d '()')
        
        # Find category for this test
        CATEGORY="Other"
        for cat in "${!TEST_CATEGORIES[@]}"; do
            if [[ "$TEST_NAME" == *"$cat"* ]]; then
                CATEGORY="$cat"
                break
            fi
        done
        CATEGORY_PASS["$CATEGORY"]=$((CATEGORY_PASS["$CATEGORY"] + 1))
        
        TEST_RESULTS+=("$TEST_NAME:PASS:$DURATION:$CATEGORY")
        
    # Check for test fail
    elif [[ $line == "--- FAIL:"* ]]; then
        FAILED_TESTS=$((FAILED_TESTS + 1))
        TEST_NAME=$(echo "$line" | sed 's/--- FAIL: //' | cut -d' ' -f1)
        TEST_RESULTS+=("$TEST_NAME:FAIL:0:Unknown")
        
    # Check for test skip
    elif [[ $line == "--- SKIP:"* ]]; then
        SKIPPED_TESTS=$((SKIPPED_TESTS + 1))
        TEST_NAME=$(echo "$line" | sed 's/--- SKIP: //' | cut -d' ' -f1)
        TEST_RESULTS+=("$TEST_NAME:SKIP:0:Unknown")
    fi
done <<< "$TEST_OUTPUT"

# Calculate coverage if available
COVERAGE_PERCENT="Unknown"
if [ -f "coverage.out" ]; then
    COVERAGE_PERCENT=$(go tool cover -func=coverage.out | grep total | awk '{print $3}')
fi

# Generate the markdown file
cat > test_results_summary.md << EOF
# 🧪 Match-Me Backend Test Results Summary

**Generated on:** $(date)  
**Test Environment:** Go 1.21+, SQLite in-memory database  
**Test Framework:** Go testing with testify assertions  
**Code Coverage:** $COVERAGE_PERCENT

## 📈 EXECUTIVE SUMMARY

**Total Tests:** $TOTAL_TESTS  
**✅ Passed:** $PASSED_TESTS  
**❌ Failed:** $FAILED_TESTS  
**⏭️ Skipped:** $SKIPPED_TESTS  
**Success Rate:** $((PASSED_TESTS * 100 / TOTAL_TESTS))%

## ✅ TEST RESULTS BREAKDOWN

### 🎯 DETAILED TEST RESULTS

EOF

# Add individual test results
for result in "${TEST_RESULTS[@]}"; do
    IFS=':' read -r test_name status duration category <<< "$result"
    
    case "$status" in
        "PASS")
            echo "✅ **$test_name** - $duration" >> test_results_summary.md
            ;;
        "FAIL") 
            echo "❌ **$test_name** - FAILED" >> test_results_summary.md
            ;;
        "SKIP")
            echo "⏭️ **$test_name** - SKIPPED" >> test_results_summary.md
            ;;
    esac
done

cat >> test_results_summary.md << EOF

## 📊 TEST COVERAGE BY CATEGORY

| Test Category | Total Tests | Passed | Success Rate | Status |
|---------------|-------------|--------|--------------|--------|
EOF

# Add category breakdown
for category in "${!TEST_CATEGORIES[@]}"; do
    total=${TEST_CATEGORIES["$category"]}
    passed=${CATEGORY_PASS["$category"]}
    
    if [ $total -gt 0 ]; then
        success_rate=$((passed * 100 / total))
        
        if [ $success_rate -eq 100 ]; then
            status="✅ PASS"
            status_emoji="✅"
        elif [ $success_rate -ge 80 ]; then
            status="⚠️ PARTIAL"
            status_emoji="⚠️"
        else
            status="❌ FAIL"
            status_emoji="❌"
        fi
        
        echo "| $category | $total | $passed | $success_rate% | $status |" >> test_results_summary.md
    fi
done

cat >> test_results_summary.md << EOF

## 🔧 TECHNICAL ANALYSIS

### ✅ WORKING FEATURES
EOF

# Dynamically determine working features based on test results
for category in "${!TEST_CATEGORIES[@]}"; do
    total=${TEST_CATEGORIES["$category"]}
    passed=${CATEGORY_PASS["$category"]}
    
    if [ $total -gt 0 ] && [ $passed -eq $total ]; then
        case "$category" in
            "Authentication")
                echo "- **User Authentication** - Registration, login, JWT validation" >> test_results_summary.md
                ;;
            "Profile")
                echo "- **Profile Management** - Complete lifecycle with validation" >> test_results_summary.md
                ;;
            "Recommendations")
                echo "- **Recommendation System** - Enhanced matching algorithm" >> test_results_summary.md
                ;;
            "Connections")
                echo "- **Connection Management** - Request/accept/decline flows" >> test_results_summary.md
                ;;
            "Chat")
                echo "- **Chat Functionality** - Message sending, retrieval, access control" >> test_results_summary.md
                ;;
            "Integration")
                echo "- **Integration Flows** - Complete user journey testing" >> test_results_summary.md
                ;;
        esac
    fi
done

cat >> test_results_summary.md << EOF

### ⚠️ AREAS NEEDING ATTENTION
EOF

# Dynamically determine issues
for category in "${!TEST_CATEGORIES[@]}"; do
    total=${TEST_CATEGORIES["$category"]}
    passed=${CATEGORY_PASS["$category"]}
    
    if [ $total -gt 0 ] && [ $passed -lt $total ]; then
        case "$category" in
            "WebSocket")
                echo "- **WebSocket Real-time Features** - Connection stability needs improvement" >> test_results_summary.md
                ;;
            *)
                echo "- **$category** - $((total - passed))/$total tests failing" >> test_results_summary.md
                ;;
        esac
    fi
done

# Add deployment readiness assessment
if [ $FAILED_TESTS -eq 0 ]; then
    READINESS="✅ PRODUCTION READY"
    READINESS_DESC="All critical functionality tests are passing"
elif [ $FAILED_TESTS -lt 3 ]; then
    READINESS="⚠️ NEARLY READY" 
    READINESS_DESC="Minor issues need addressing before production"
else
    READINESS="❌ NOT READY"
    READINESS_DESC="Significant test failures need resolution"
fi

cat >> test_results_summary.md << EOF

## 🚀 DEPLOYMENT READINESS

**Status:** $READINESS  
**Assessment:** $READINESS_DESC

### 📋 CRITICAL SUCCESS FACTORS

- **Core Authentication:** $(if [ ${CATEGORY_PASS["Authentication"]} -eq ${TEST_CATEGORIES["Authentication"]} ] && [ ${TEST_CATEGORIES["Authentication"]} -gt 0 ]; then echo "✅ PASS"; else echo "❌ FAIL"; fi)
- **Profile Management:** $(if [ ${CATEGORY_PASS["Profile"]} -eq ${TEST_CATEGORIES["Profile"]} ] && [ ${TEST_CATEGORIES["Profile"]} -gt 0 ]; then echo "✅ PASS"; else echo "❌ FAIL"; fi)
- **Recommendation System:** $(if [ ${CATEGORY_PASS["Recommendations"]} -eq ${TEST_CATEGORIES["Recommendations"]} ] && [ ${TEST_CATEGORIES["Recommendations"]} -gt 0 ]; then echo "✅ PASS"; else echo "❌ FAIL"; fi)
- **Connection Management:** $(if [ ${CATEGORY_PASS["Connections"]} -eq ${TEST_CATEGORIES["Connections"]} ] && [ ${TEST_CATEGORIES["Connections"]} -gt 0 ]; then echo "✅ PASS"; else echo "❌ FAIL"; fi)
- **Chat Functionality:** $(if [ ${CATEGORY_PASS["Chat"]} -eq ${TEST_CATEGORIES["Chat"]} ] && [ ${TEST_CATEGORIES["Chat"]} -gt 0 ]; then echo "✅ PASS"; else echo "❌ FAIL"; fi)

## 📈 RECOMMENDATIONS

EOF

# Generate dynamic recommendations
if [ $FAILED_TESTS -gt 0 ]; then
    echo "1. **Address Test Failures** - Fix the $FAILED_TESTS failing test(s) before deployment" >> test_results_summary.md
fi

if [ ${TEST_CATEGORIES["WebSocket"]} -gt 0 ] && [ ${CATEGORY_PASS["WebSocket"]} -lt ${TEST_CATEGORIES["WebSocket"]} ]; then
    echo "2. **WebSocket Optimization** - Improve real-time connection stability" >> test_results_summary.md
fi

if [ "$COVERAGE_PERCENT" != "Unknown" ] && [ "${COVERAGE_PERCENT%%.*}" -lt 80 ]; then
    echo "3. **Increase Test Coverage** - Current coverage is $COVERAGE_PERCENT, target 80%" >> test_results_summary.md
fi

echo "4. **Performance Testing** - Conduct load testing for production readiness" >> test_results_summary.md
echo "5. **Security Audit** - Review authentication and authorization flows" >> test_results_summary.md

cat >> test_results_summary.md << EOF

## 🎉 CONCLUSION

Based on the automated test analysis:

$(if [ $FAILED_TESTS -eq 0 ]; then
    echo "🎯 **EXCELLENT** - All tests are passing! The backend is ready for production deployment."
elif [ $FAILED_TESTS -lt 3 ]; then
    echo "⚠️ **GOOD** - Minor issues detected. Address the failing tests before production deployment."
else
    echo "❌ **NEEDS WORK** - Significant test failures detected. Review and fix before considering deployment."
fi)

**Test Suite Quality:** $(if [ $TOTAL_TESTS -ge 20 ]; then echo "Comprehensive"; elif [ $TOTAL_TESTS -ge 10 ]; then echo "Good"; else echo "Basic"; fi) ($TOTAL_TESTS total tests)  
**Code Quality:** $(if [ "$COVERAGE_PERCENT" != "Unknown" ] && [ "${COVERAGE_PERCENT%%.*}" -ge 80 ]; then echo "High"; else echo "Moderate"; fi) ($COVERAGE_PERCENT coverage)

---

*This report was automatically generated by the test analysis script on $(date)*  
*Based on actual test execution results*
EOF

echo -e "${GREEN}✅ Dynamic test_results_summary.md generated successfully!${NC}"
echo -e "${BLUE}📊 Test Summary:${NC}"
echo -e "  Total Tests: $TOTAL_TESTS"
echo -e "  ✅ Passed: $PASSED_TESTS"
echo -e "  ❌ Failed: $FAILED_TESTS"
echo -e "  📈 Coverage: $COVERAGE_PERCENT"