#!/bin/bash

# MatchMe Test Runner Script

echo "🧪 Running MatchMe API Tests..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to run tests and show result
run_tests() {
    echo -e "${YELLOW}Running tests in $1...${NC}"
    if go test -v $1; then
        echo -e "${GREEN}✅ Tests passed for $1${NC}"
        return 0
    else
        echo -e "${RED}❌ Tests failed for $1${NC}"
        return 1
    fi
}

# Run specific test suites
echo -e "${YELLOW}🧹 Cleaning test cache...${NC}"
go clean -testcache

echo -e "${YELLOW}📋 Running API tests...${NC}"
run_tests "./backend/tests/..."

echo -e "${YELLOW}📊 Running all tests with coverage...${NC}"
go test -cover ./...

echo -e "${YELLOW}📈 Generating coverage report...${NC}"
go test -coverprofile=coverage.out ./...
go tool cover -html=coverage.out -o coverage.html

echo -e "${GREEN}🎉 Test run completed!${NC}"
echo -e "Coverage report: coverage.html"