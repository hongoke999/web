#!/bin/bash
# finalize_dynamic_test_results.sh

echo "🧪 Match-Me Backend Dynamic Test Analysis"
echo "=========================================="

# Run tests first to get fresh results
echo ""
echo "🚀 Running test suite..."
go test -v ./tests/... -coverprofile=coverage.out

# Generate coverage report
echo ""
echo "📊 Generating coverage report..."
go tool cover -html=coverage.out -o coverage.html 2>/dev/null || echo "Coverage HTML generation skipped"

# Generate dynamic summary
echo ""
echo "🔍 Analyzing test results and generating summary..."
./generate_dynamic_test_summary.sh

# Display quick summary
echo ""
echo "📋 QUICK SUMMARY:"
echo "================="
cat test_results_summary.md | grep -E "(✅|❌|⚠️|Total Tests:|Passed:|Failed:)" | head -10

echo ""
echo -e "${GREEN}🎉 Dynamic test analysis complete!${NC}"
echo -e "📄 Full report: ${BLUE}test_results_summary.md${NC}"
echo -e "📊 Coverage report: ${BLUE}coverage.html${NC} (if generated)"