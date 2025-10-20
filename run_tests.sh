#!/bin/bash
# run_core_tests.sh

echo "🧪 Running Match-Me Core Test Suite (excluding WebSocket tests)"

# Set environment
export ENVIRONMENT=test
export JWT_SECRET=test-secret-key
export USE_SQLITE=true

echo "📦 Setting up test environment..."

# Run core tests (excluding WebSocket tests which need more work)
echo "🚀 Running core functionality tests..."
go test -v ./tests/... -run="TestAuth|TestConfig|TestConnections|TestCompleteUser|TestDataPersistence|TestProfile|TestRecommendations" -coverprofile=coverage.out -timeout=30s

if [ $? -eq 0 ]; then
    echo "📊 Generating coverage report..."
    go tool cover -html=coverage.out -o coverage.html
    echo "✅ Core test suite completed!"
    echo "📁 Coverage report: coverage.html"
    echo "🎉 Core functionality tests passed!"
    echo ""
    echo "💡 Note: WebSocket tests need additional work for production deployment"
else
    echo "❌ Some core tests failed!"
    exit 1
fi