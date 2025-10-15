#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}Starting Authentication Tests...${NC}\n"

# Test health endpoint
echo -e "${YELLOW}1. Testing health endpoint...${NC}"
curl -s http://localhost:8080/health | jq .
echo ""

# Test database info (development only)
echo -e "${YELLOW}2. Testing database info...${NC}"
curl -s http://localhost:8080/dev/db-info | jq .
echo ""

# Test registration
echo -e "${YELLOW}3. Testing registration...${NC}"
REGISTER_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}')

echo "$REGISTER_RESPONSE" | jq .

# Check if registration was successful
if echo "$REGISTER_RESPONSE" | jq -e '.token' > /dev/null; then
    echo -e "${GREEN}✓ Registration successful${NC}"
else
    echo -e "${RED}✗ Registration failed${NC}"
    exit 1
fi

echo ""

# Test duplicate registration
echo -e "${YELLOW}4. Testing duplicate registration...${NC}"
curl -s -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}' | jq .
echo ""

# Test login
echo -e "${YELLOW}5. Testing login...${NC}"
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}')

echo "$LOGIN_RESPONSE" | jq .

# Extract token from login response
TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.token')

if [ "$TOKEN" != "null" ]; then
    echo -e "${GREEN}✓ Login successful${NC}"
else
    echo -e "${RED}✗ Login failed${NC}"
    exit 1
fi

echo ""

# Test protected route
echo -e "${YELLOW}6. Testing protected route...${NC}"
PROTECTED_RESPONSE=$(curl -s -X GET http://localhost:8080/api/protected \
  -H "Authorization: Bearer $TOKEN")

echo "$PROTECTED_RESPONSE" | jq .

if echo "$PROTECTED_RESPONSE" | jq -e '.message' > /dev/null; then
    echo -e "${GREEN}✓ Protected route access successful${NC}"
else
    echo -e "${RED}✗ Protected route access failed${NC}"
fi

echo ""

# Test logout
echo -e "${YELLOW}7. Testing logout...${NC}"
curl -s -X POST http://localhost:8080/auth/logout | jq .
echo ""

echo -e "${GREEN}All tests completed!${NC}"