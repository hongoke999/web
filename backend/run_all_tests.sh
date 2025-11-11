#!/bin/bash

# Complete Test Runner for MatchMe Backend

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}=== MatchMe Backend Complete Test Suite ===${NC}\n"

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check dependencies
echo -e "${YELLOW}Checking dependencies...${NC}"
if ! command_exists curl; then
    echo -e "${RED}curl is required but not installed. Please install curl.${NC}"
    exit 1
fi

if ! command_exists jq; then
    echo -e "${YELLOW}jq is recommended for better test output but not required.${NC}"
fi

# Make test scripts executable
chmod +x security_test.sh
chmod +x api_test_runner.sh

# Test options
echo -e "${YELLOW}Select test type:${NC}"
echo "1. Security Tests Only"
echo "2. API Functional Tests Only" 
echo "3. Complete Test Suite"
echo "4. Quick Health Check"
echo ""
read -p "Enter choice (1-4): " choice

case $choice in
    1)
        echo -e "\n${BLUE}Running Security Tests...${NC}"
        ./security_test.sh
        ;;
    2)
        echo -e "\n${BLUE}Running API Functional Tests...${NC}"
        ./api_test_runner.sh
        ;;
    3)
        echo -e "\n${BLUE}Running Complete Test Suite...${NC}"
        echo -e "${YELLOW}Phase 1: Security Tests${NC}"
        ./security_test.sh
        echo -e "\n${YELLOW}Phase 2: API Functional Tests${NC}"
        ./api_test_runner.sh
        ;;
    4)
        echo -e "\n${BLUE}Running Quick Health Check...${NC}"
        response=$(curl -s http://localhost:8080/health)
        if [ $? -eq 0 ]; then
            echo -e "${GREEN}✓ Server is healthy${NC}"
            echo "Response: $response"
        else
            echo -e "${RED}✗ Server is not responding${NC}"
        fi
        ;;
    *)
        echo -e "${RED}Invalid choice${NC}"
        exit 1
        ;;
esac

echo -e "\n${BLUE}=== Test Suite Complete ===${NC}"