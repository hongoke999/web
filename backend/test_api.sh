#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}Testing Backend API Endpoints...${NC}\n"

# Test health endpoint
echo -e "${YELLOW}1. Testing health endpoint...${NC}"
curl -s http://localhost:8080/health | jq .
echo ""

# Test registration
echo -e "${YELLOW}2. Testing registration...${NC}"
REGISTER_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}')

echo "$REGISTER_RESPONSE" | jq .

# Check if registration was successful
if echo "$REGISTER_RESPONSE" | jq -e '.token' > /dev/null; then
    echo -e "${GREEN}✓ Backend registration successful${NC}"
    TOKEN=$(echo "$REGISTER_RESPONSE" | jq -r '.token')
    
    # Test protected route
    echo -e "\n${YELLOW}3. Testing protected route...${NC}"
    PROTECTED_RESPONSE=$(curl -s -X GET http://localhost:8080/api/protected \
      -H "Authorization: Bearer $TOKEN")
    echo "$PROTECTED_RESPONSE" | jq .
else
    echo -e "${RED}✗ Backend registration failed${NC}"
    echo -e "${YELLOW}Check if:"
    echo "- Database is running"
    echo "- Database migrations have run"
    echo "- Server started properly"
    echo -e "${NC}"
fi

echo ""
