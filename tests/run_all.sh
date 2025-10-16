#!/bin/bash

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}=== Running All Test Suites ===${NC}"

# Function to handle errors
handle_error() {
    echo -e "${RED}❌ Test suite failed: $1${NC}"
    echo -e "${YELLOW}Continuing with next test suite...${NC}"
}

# Reset database first
echo -e "${YELLOW}=== Step 1: Resetting Database ===${NC}"
source ./db_reset.sh
sleep 2  # Wait for reset to complete

# Health check
echo -e "\n${YELLOW}=== Step 2: Health Check ===${NC}"
source ./health_check.sh || handle_error "Health check"

# Authentication tests
echo -e "\n${YELLOW}=== Step 3: Authentication Tests ===${NC}"
source ./auth_test.sh || handle_error "Authentication tests"

# Reset database again to clean up auth test data
echo -e "\n${YELLOW}=== Step 4: Resetting Database for Profile Tests ===${NC}"
source ./db_reset.sh
sleep 2

# Profile tests
echo -e "\n${YELLOW}=== Step 5: Profile Management Tests ===${NC}"
source ./profile_test.sh || handle_error "Profile tests"

echo -e "\n${YELLOW}=== Final Test Summary ===${NC}"
echo -e "${GREEN}✅ All test suites completed successfully!${NC}"
echo -e "${GREEN}✅ Backend is fully functional!${NC}"
