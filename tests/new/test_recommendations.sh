#!/bin/bash

echo "=== MatchMe Recommendation System Test ==="
echo

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Base URL
BASE_URL="http://localhost:8080"

# Test health endpoint
echo -e "${YELLOW}1. Testing health endpoint...${NC}"
health_response=$(curl -s "$BASE_URL/health")
echo "Health response: $health_response"
echo

# Test matching algorithm directly
echo -e "${YELLOW}2. Testing matching algorithm...${NC}"

# Test case 1: Good match
echo -e "${YELLOW}Test Case 1: Good Match${NC}"
good_match_response=$(curl -s -X POST "$BASE_URL/dev/test-matching" \
  -H "Content-Type: application/json" \
  -d '{
    "user1_profile": {
      "location": "New York, NY",
      "interests": "{\"hobbies\": [\"reading\", \"hiking\"], \"music_genres\": [\"rock\", \"jazz\"], \"food_types\": [\"italian\", \"mexican\"], \"activities\": [\"yoga\", \"swimming\"]}",
      "music": "rock,jazz",
      "food": "italian,mexican",
      "activities": "hiking,yoga",
      "looking_for": "[\"friends\"]"
    },
    "user2_profile": {
      "location": "New York, NY",
      "interests": "{\"hobbies\": [\"reading\", \"hiking\"], \"music_genres\": [\"rock\", \"jazz\"], \"food_types\": [\"italian\", \"mexican\"], \"activities\": [\"yoga\", \"swimming\"]}",
      "music": "rock,jazz",
      "food": "italian,mexican", 
      "activities": "hiking,yoga",
      "looking_for": "[\"friends\"]"
    }
  }')

echo "Good match test: $good_match_response"
echo

# Test case 2: Poor match
echo -e "${YELLOW}Test Case 2: Poor Match${NC}"
poor_match_response=$(curl -s -X POST "$BASE_URL/dev/test-matching" \
  -H "Content-Type: application/json" \
  -d '{
    "user1_profile": {
      "location": "New York, NY",
      "interests": "{\"hobbies\": [\"gaming\"], \"music_genres\": [\"metal\"], \"food_types\": [\"fast-food\"], \"activities\": [\"gaming\"]}",
      "music": "metal",
      "food": "fast-food",
      "activities": "gaming",
      "looking_for": "[\"gaming-partners\"]"
    },
    "user2_profile": {
      "location": "Los Angeles, CA",
      "interests": "{\"hobbies\": [\"yoga\"], \"music_genres\": [\"classical\"], \"food_types\": [\"vegan\"], \"activities\": [\"meditation\"]}",
      "music": "classical", 
      "food": "vegan",
      "activities": "meditation",
      "looking_for": "[\"meditation-partners\"]"
    }
  }')

echo "Poor match test: $poor_match_response"
echo

echo -e "${GREEN}=== Test completed ===${NC}"