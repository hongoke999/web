#!/bin/bash

echo "Running Match-Me Backend Tests..."
echo "=================================="

# Change to backend directory if needed
#cd backend

# Run all tests in the tests package
echo "Running All Backend Tests..."
go test -v ./tests/...

# Alternative: Run specific test files if needed
# echo "Running Chat Tests..."
# go test -v ./tests/chat_test.go
# 
# echo "Running WebSocket Tests..."
# go test -v ./tests/websocket_test.go

echo "All tests completed!"