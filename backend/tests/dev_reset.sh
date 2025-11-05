#!/bin/bash

# Development reset script
reset_database() {
    echo -e "${YELLOW}Resetting database...${NC}"
    response=$(curl -s -X POST http://localhost:8080/dev/reset-db)
    if [[ $response == *"successfully"* ]]; then
        echo -e "${GREEN}✓ Database reset successfully${NC}"
        
        # Seed test data after reset
        echo -e "${YELLOW}Seeding test data...${NC}"
        seed_response=$(curl -s -X POST http://localhost:8080/dev/seed-data)
        if [[ $seed_response == *"successfully"* ]]; then
            echo -e "${GREEN}✓ Test data seeded successfully${NC}"
        else
            echo -e "${RED}✗ Failed to seed test data${NC}"
        fi
    else
        echo -e "${RED}✗ Database reset failed${NC}"
        echo "Response: $response"
    fi
}

# Run the reset function
reset_database