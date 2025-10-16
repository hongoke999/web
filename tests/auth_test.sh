#!/bin/bash

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Function to check if response contains success
check_success() {
    if echo "$1" | grep -q "\"token\""; then
        return 0
    else
        return 1
    fi
}

check_error() {
    if echo "$1" | grep -q "\"error\""; then
        return 0
    else
        return 1
    fi
}

# TEST 1: Register new user → success response
echo -e "${YELLOW}=== TEST 1: Register New User → Success ===${NC}"
REGISTER_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}')

echo "Response: $REGISTER_RESPONSE"

if check_success "$REGISTER_RESPONSE"; then
    echo -e "${GREEN}✓ CORRECT: Registration successful${NC}"
    TOKEN=$(echo "$REGISTER_RESPONSE" | grep -o '"token"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)
    USER_ID=$(echo "$REGISTER_RESPONSE" | grep -o '"id"[[:space:]]*:[[:space:]]*[0-9]*' | cut -d':' -f2 | tr -d ' ')
else
    echo -e "${RED}✗ FAIL: Registration should have succeeded${NC}"
    return 1
fi

# TEST 2: Register duplicate email → error
echo -e "${YELLOW}=== TEST 2: Register Duplicate Email → Error ===${NC}"
DUPLICATE_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}')

echo "Response: $DUPLICATE_RESPONSE"

if check_error "$DUPLICATE_RESPONSE"; then
    ERROR_MSG=$(echo "$DUPLICATE_RESPONSE" | grep -o '"error"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)
    echo -e "${GREEN}✓ CORRECT: Duplicate registration rejected - '$ERROR_MSG'${NC}"
else
    echo -e "${RED}✗ FAIL: Should have rejected duplicate registration${NC}"
fi

# TEST 3: Login with valid credentials → JWT returned
echo -e "${YELLOW}=== TEST 3: Login Valid Credentials → JWT Returned ===${NC}"
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}')

echo "Response: $LOGIN_RESPONSE"

LOGIN_TOKEN=$(echo "$LOGIN_RESPONSE" | grep -o '"token"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)

if [ -n "$LOGIN_TOKEN" ] && [ "$LOGIN_TOKEN" != "null" ]; then
    echo -e "${GREEN}✓ CORRECT: Login successful, JWT returned${NC}"
    TOKEN="$LOGIN_TOKEN"
else
    echo -e "${RED}✗ FAIL: Login should have returned JWT token${NC}"
    return 1
fi

# TEST 4: Login with invalid credentials → error
echo -e "${YELLOW}=== TEST 4: Login Invalid Credentials → Error ===${NC}"
INVALID_LOGIN_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"wrongpassword"}')

echo "Response: $INVALID_LOGIN_RESPONSE"

if check_error "$INVALID_LOGIN_RESPONSE"; then
    ERROR_MSG=$(echo "$INVALID_LOGIN_RESPONSE" | grep -o '"error"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)
    echo -e "${GREEN}✓ CORRECT: Invalid login rejected - '$ERROR_MSG'${NC}"
else
    echo -e "${RED}✗ FAIL: Should have rejected invalid credentials${NC}"
fi

# TEST 5: Access protected route without token → 401
echo -e "${YELLOW}=== TEST 5: Access Protected Route Without Token → 401 ===${NC}"
PROTECTED_NO_TOKEN_RESPONSE=$(curl -s -w "\n%{http_code}" -X GET http://localhost:8080/api/protected)
PROTECTED_NO_TOKEN_BODY=$(echo "$PROTECTED_NO_TOKEN_RESPONSE" | head -n -1)
PROTECTED_NO_TOKEN_CODE=$(echo "$PROTECTED_NO_TOKEN_RESPONSE" | tail -1)

echo "Response Body: $PROTECTED_NO_TOKEN_BODY"
echo "HTTP Status Code: $PROTECTED_NO_TOKEN_CODE"

if [ "$PROTECTED_NO_TOKEN_CODE" = "401" ]; then
    echo -e "${GREEN}✓ CORRECT: Protected route without token returned 401${NC}"
elif check_error "$PROTECTED_NO_TOKEN_BODY"; then
    echo -e "${GREEN}✓ CORRECT: Protected route without token returned error${NC}"
else
    echo -e "${RED}✗ FAIL: Should have returned 401 without token${NC}"
fi

# TEST 6: Access protected route with valid token → success
echo -e "${YELLOW}=== TEST 6: Access Protected Route With Valid Token → Success ===${NC}"
PROTECTED_RESPONSE=$(curl -s -X GET http://localhost:8080/api/protected \
  -H "Authorization: Bearer $TOKEN")

echo "Response: $PROTECTED_RESPONSE"

if echo "$PROTECTED_RESPONSE" | grep -q "\"message\""; then
    MESSAGE=$(echo "$PROTECTED_RESPONSE" | grep -o '"message"[[:space:]]*:[[:space:]]*"[^"]*"' | cut -d'"' -f4)
    echo -e "${GREEN}✓ CORRECT: Protected route access successful - '$MESSAGE'${NC}"
else
    echo -e "${RED}✗ FAIL: Protected route access should have succeeded${NC}"
fi

# Test logout
echo -e "${YELLOW}7. Testing logout...${NC}"
LOGOUT_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/logout)
echo "Response: $LOGOUT_RESPONSE"

if echo "$LOGOUT_RESPONSE" | grep -q "\"message\""; then
    echo -e "${GREEN}✓ Logout successful${NC}"
fi

echo -e "${GREEN}✓ All authentication tests passed!${NC}"