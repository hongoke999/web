#!/bin/bash

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Test health endpoint
echo -e "${YELLOW}1. Testing health endpoint...${NC}"
HEALTH_RESPONSE=$(curl -s http://localhost:8080/health)
echo "Response: $HEALTH_RESPONSE"

if echo "$HEALTH_RESPONSE" | grep -q "\"status\":\"ok\""; then
    echo -e "${GREEN}✓ Health endpoint working${NC}"
else
    echo -e "${RED}✗ Health endpoint failed${NC}"
    return 1
fi

# Test database info (development only)
echo -e "${YELLOW}2. Testing database info...${NC}"
DB_INFO_RESPONSE=$(curl -s http://localhost:8080/dev/db-info)
echo "Response: $DB_INFO_RESPONSE"

if echo "$DB_INFO_RESPONSE" | grep -q "\"database_type\""; then
    echo -e "${GREEN}✓ Database info endpoint working${NC}"
else
    echo -e "${YELLOW}⚠ Database info not available (may be production mode)${NC}"
fi

echo -e "${GREEN}✓ Health check passed - API is responsive${NC}"