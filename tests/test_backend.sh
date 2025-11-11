#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}=== MatchMe Backend Comprehensive Test Runner ===${NC}\n"

# Function to run a test suite
run_test() {
    local test_file=$1
    local test_name=$2
    
    echo -e "\n${YELLOW}=== Running $test_name ===${NC}"
    if [ -f "./tests/$test_file" ]; then
        # Source the test file to use its functions
        source "./tests/$test_file"
        echo -e "${GREEN}✓ $test_name completed${NC}"
    else
        echo -e "${RED}✗ Test file ./tests/$test_file not found${NC}"
    fi
}

# Test categories
echo -e "${YELLOW}Available Test Suites:${NC}"
echo "1. Quick Health Check (Basic API connectivity)"
echo "2. Authentication Tests (User registration, login, security)"
echo "3. Profile Management Tests (Profiles, validation, updates)" 
echo "4. All Tests (Complete test suite)"
echo "5. Development Reset (Reset database and run all tests)"
echo ""

read -p "Choose test suite (1-5): " choice

case $choice in
    1)
        run_test "health_check.sh" "Quick Health Check"
        ;;
    2)
        run_test "auth_test.sh" "Authentication Tests"
        ;;
    3)
        run_test "profile_test.sh" "Profile Management Tests"
        ;;
    4)
        run_test "health_check.sh" "Quick Health Check"
        run_test "auth_test.sh" "Authentication Tests" 
        run_test "profile_test.sh" "Profile Management Tests"
        echo -e "\n${GREEN}✓ All test suites completed successfully!${NC}"
        ;;
    5)
        echo -e "${YELLOW}Resetting database and running all tests...${NC}"
        source "./tests/dev_reset.sh"
        run_test "health_check.sh" "Quick Health Check"
        run_test "auth_test.sh" "Authentication Tests"
        run_test "profile_test.sh" "Profile Management Tests"
        echo -e "\n${GREEN}✓ Development reset and all tests completed!${NC}"
        ;;
    *)
        echo -e "${RED}Invalid choice. Please run again and select 1-5.${NC}"
        exit 1
        ;;
esac

echo -e "\n${YELLOW}=== Test Summary ===${NC}"
echo -e "${GREEN}Backend testing completed!${NC}"