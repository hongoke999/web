#!/bin/bash

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}=== Development Environment Reset ===${NC}"

# Reset database
echo -e "${YELLOW}Resetting database...${NC}"
RESET_RESPONSE=$(curl -s -X POST http://localhost:8080/dev/reset-db)
echo "Response: $RESET_RESPONSE"

if echo "$RESET_RESPONSE" | grep -q "\"message\""; then
    echo -e "${GREEN}✓ Database reset successful${NC}"
else
    echo -e "${YELLOW}⚠ Database reset may not be available in production mode${NC}"
fi

# Wait a moment for reset to complete
sleep 2

echo -e "${GREEN}✓ Development environment ready for testing${NC}"