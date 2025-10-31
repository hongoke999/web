#!/bin/bash

# Script to start both backend and frontend servers

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}Starting Match-Me Application...${NC}\n"

# Get the directory where the script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo -e "${YELLOW}Warning: Node.js not found. Frontend will not start.${NC}"
    FRONTEND_AVAILABLE=false
else
    FRONTEND_AVAILABLE=true
fi

# Check if Go is installed
if ! command -v go &> /dev/null; then
    echo -e "${YELLOW}Warning: Go not found. Backend will not start.${NC}"
    BACKEND_AVAILABLE=false
else
    BACKEND_AVAILABLE=true
fi

# Function to cleanup background processes on exit
cleanup() {
    echo -e "\n${YELLOW}Shutting down servers...${NC}"
    if [ ! -z "$BACKEND_PID" ]; then
        kill $BACKEND_PID 2>/dev/null
    fi
    if [ ! -z "$FRONTEND_PID" ]; then
        kill $FRONTEND_PID 2>/dev/null
    fi
    exit 0
}

# Trap SIGINT and SIGTERM
trap cleanup SIGINT SIGTERM

# Start backend
if [ "$BACKEND_AVAILABLE" = true ]; then
    echo -e "${GREEN}Starting backend server...${NC}"
    cd "$SCRIPT_DIR"
    ENVIRONMENT=development DATABASE_URL=sqlite://matchme.db go run backend/main.go &
    BACKEND_PID=$!
    echo -e "${GREEN}Backend started (PID: $BACKEND_PID) on http://localhost:8080${NC}\n"
fi

# Wait a bit for backend to start
sleep 2

# Start frontend
if [ "$FRONTEND_AVAILABLE" = true ]; then
    echo -e "${GREEN}Starting frontend server...${NC}"
    cd "$SCRIPT_DIR/frontend"
    
    # Check if node_modules exists, if not, run npm install
    if [ ! -d "node_modules" ]; then
        echo -e "${YELLOW}Installing frontend dependencies...${NC}"
        npm install
    fi
    
    npm run dev &
    FRONTEND_PID=$!
    echo -e "${GREEN}Frontend started (PID: $FRONTEND_PID) on http://localhost:5173${NC}\n"
fi

echo -e "${BLUE}✓ Both servers are running!${NC}"
echo -e "${BLUE}Backend:  http://localhost:8080${NC}"
echo -e "${BLUE}Frontend: http://localhost:5173${NC}"
echo -e "\n${YELLOW}Press Ctrl+C to stop both servers${NC}\n"

# Wait for processes
wait


